---
title: "IRCTC Tatkal Booking System Design"
summary: "Lakhs of users, very few seats, the same few seconds: a design that survives the spike and never sells one seat twice."
date: "2026-12-19"
tags: ["system-design", "case-study", "concurrency", "queues"]
---

## Simple idea

- Tatkal booking = **a huge crowd**, **very few seats**, **the same few seconds**.
- **Control the crowd** with a waiting room, so the servers don't crash.
- **Protect the seat** with a strongly consistent count, so it is never sold twice.

## The problem

Tatkal booking opens at **10:00 AM (AC)** and **11:00 AM (non-AC)**. Lakhs of users hit "Book" in the **same few seconds**, for a **very small number of seats**. We must:

- Handle a **huge spike** without crashing.
- **Never sell one seat twice** (strong consistency – **CP**).
- Be **fair** and stop bots/agents.
- Handle payments that succeed/fail/timeout.

## Requirements

**Functional:** search trains, check availability, book Tatkal ticket, pay, get PNR, cancel.
**Non-functional:** consistency for seat inventory, high availability for search, fairness, security (anti-bot), auditability.

## High-level design

```mermaid
flowchart TB
    U[Users / Apps] --> CDN[CDN + WAF + Bot protection / CAPTCHA]
    CDN --> LB[Load Balancer]
    LB --> WR["Virtual Waiting Room<br/>(queue + token)"]
    WR -->|admits N users / sec| GW[API Gateway<br/>rate limit per user/IP]
    GW --> SR[Search Service] --> SC[("Search cache<br/>Redis - train, availability snapshot")]
    GW --> BK[Booking Service]
    BK --> INV[("Seat Inventory<br/>Redis atomic counters / locks")]
    BK --> DB[("Bookings DB<br/>SQL - ACID")]
    BK --> PAY[Payment Service] --> PG[Payment Gateway / UPI]
    PAY -->|PaymentResult event| MQ[[Message Queue]]
    MQ --> BK
    MQ --> NT[SMS / Email PNR]
    TO[Hold-expiry worker] --> INV
```

## Booking flow (seat hold → pay → confirm)

```mermaid
sequenceDiagram
    participant U as User
    participant B as Booking Service
    participant R as Redis Inventory
    participant D as Bookings DB
    participant P as Payment
    U->>B: Book 2 seats, train 12301, 3A
    B->>R: Atomic DECRBY seats 2 (Lua: only if >= 2)
    alt Seats available
        R-->>B: OK, hold for 10 min
        B->>D: Insert booking status=PENDING_PAYMENT
        B-->>U: Pay within 10 min
        U->>P: Pay (idempotency key = bookingId)
        P-->>B: SUCCESS
        B->>D: status=CONFIRMED, PNR generated
        B-->>U: PNR + ticket
    else Not available
        R-->>B: FAIL
        B-->>U: Waitlist / RAC offer
    end
    Note over B,R: If payment fails or times out, worker releases the hold (INCRBY 2)
```

## Key techniques

1. **Virtual waiting room / queue** – users get a position; system admits only as many as it can handle. Smooths the spike (load leveling).
2. **Atomic inventory** – seat count in **Redis** with atomic ops (Lua script / `DECR`) or DB row lock (`SELECT ... FOR UPDATE`) / **optimistic concurrency** (version column). Final truth in SQL with ACID.
3. **Temporary hold with expiry** – seat reserved for N minutes during payment; released automatically if not paid.
4. **Idempotent payment** – booking ID as idempotency key so retries don't double charge; reconcile with gateway for "money debited but ticket not booked" cases (auto refund).
5. **Pre-scaling** – the spike time is known, so scale out servers **before** 10:00 (scheduled autoscaling), warm caches.
6. **Anti-bot** – CAPTCHA, rate limit per user/IP, device fingerprinting, OTP, limit bookings per user.
7. **Read/write separation** – search/availability from cache (slightly stale OK); booking path strongly consistent.

## .NET sketch – optimistic concurrency on seat row

```csharp
public class TrainClassInventory { public int Id { get; set; } public int SeatsLeft { get; set; }
                                   [Timestamp] public byte[] RowVersion { get; set; } = []; }
try {
    var inv = await db.Inventory.SingleAsync(i => i.Id == classId);
    if (inv.SeatsLeft < n) return Results.Conflict("Sold out");
    inv.SeatsLeft -= n;
    await db.SaveChangesAsync();               // fails if someone else changed RowVersion
} catch (DbUpdateConcurrencyException) { /* retry or tell user to try again */ }
```

## ✏️ Correction / Be careful

- This is a **CP** problem for inventory. Don't use eventual consistency for seat counts.
- Real IRCTC internals are not public; this is a **reasonable design**, not the exact production system.

## ❓ Scenario questions (practice)

**Q1. Two users click "Book" on the last seat at the same millisecond. How do you guarantee only one gets it?**
<details><summary>Show answer</summary>

Atomic decrement in Redis (single-threaded, Lua check-and-decrement) or DB row lock / optimistic concurrency. Only one operation succeeds; the other sees 0 seats.
</details>

**Q2. Money was debited, but the app showed an error and no ticket. What should the system do?**
<details><summary>Show answer</summary>

Reconciliation job checks payment gateway status. If seat still held → confirm booking. If not → auto-refund. Payments must be idempotent and status-checked, never assumed.
</details>
