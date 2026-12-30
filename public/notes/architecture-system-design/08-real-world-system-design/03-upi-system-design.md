---
title: "UPI System Design"
summary: "How a UPI payment moves from bank to bank in seconds, and how the design handles timeouts, retries and reversals."
date: "2026-12-19"
tags: ["system-design", "case-study", "payments", "idempotency"]
---

## Simple idea

- UPI = send money from **bank account to bank account** in seconds, using only a UPI ID.
- The app (PhonePe, GPay) is the **front end**, NPCI is the **router in the middle**, and the banks **move the money**.

So: the hard part is not sending money. It is making sure that money is **never lost or debited twice** when something fails midway.

## What is UPI?

**Unified Payments Interface** – India's real-time payment system run by **NPCI** (National Payments Corporation of India). You send money with a **VPA / UPI ID** (`ravi@okbank`) from apps like PhonePe, Google Pay, Paytm, BHIM. Money moves **bank account to bank account**, 24×7, in seconds.

## Main actors

- **Payer** & **Payee** (users / merchants).
- **PSP app (Payment Service Provider)** – PhonePe, GPay… (the app is the front end; it is not a bank account).
- **PSP bank / Payer bank / Payee bank** (remitter & beneficiary banks).
- **NPCI UPI switch** – central router: resolves VPAs, routes requests, does settlement.

## High-level flow (pay / push payment)

```mermaid
sequenceDiagram
    autonumber
    participant A as Payer app (PSP)
    participant PB as Payer's PSP bank
    participant N as NPCI UPI Switch
    participant RB as Payer's bank (Remitter)
    participant BB as Payee's bank (Beneficiary)
    A->>PB: Pay Rs 500 to shop@okbank, UPI PIN (encrypted on device)
    PB->>N: Payment request
    N->>N: Resolve VPA shop@okbank -> account at payee bank
    N->>RB: Debit request (with encrypted PIN)
    RB->>RB: Verify PIN, balance, limits, fraud checks
    RB-->>N: Debit SUCCESS
    N->>BB: Credit request
    BB-->>N: Credit SUCCESS
    N-->>PB: Transaction SUCCESS (UTR / RRN)
    PB-->>A: Paid Rs 500
    Note over RB,BB: Actual money between banks is settled later<br/>in net settlement cycles via RBI accounts
```

## Architecture view

```mermaid
flowchart LR
    subgraph Users
        P[Payer app] 
        Q[Payee app / QR]
    end
    P --> PSP1[PSP Bank Switch]
    Q --> PSP2[PSP Bank Switch]
    PSP1 <--> NPCI{{"NPCI UPI Switch<br/>VPA mapper, routing,<br/>txn ledger, settlement"}}
    PSP2 <--> NPCI
    NPCI <--> RB[(Remitter Bank CBS)]
    NPCI <--> BB[(Beneficiary Bank CBS)]
    NPCI --> SET[Settlement with RBI]
    NPCI --> FRM[Fraud / risk engine]
```

## Design challenges and solutions

| Challenge | Solution idea |
|-----------|---------------|
| **Huge scale** (well over 10 billion transactions per month, festival peaks) | Horizontally scaled stateless switches, partitioning by transaction ID, multi-data-center active-active |
| **Exactly-once money movement** | Unique transaction ID (idempotency), state machine per txn (INITIATED → DEBITED → CREDITED → SUCCESS / REVERSED), never duplicate a debit |
| **Debit success, credit fails / timeout** | **Auto-reversal** of the debit; status-check APIs; reconciliation with UTR (Saga-like compensation) |
| **Security** | UPI PIN encrypted on device (never seen by app), device binding to SIM/mobile number, 2FA (device + PIN), TLS + message signing, fraud scoring |
| **Bank downtime** | Timeouts, retries with same txn ID, "pending" state, later status check, health-based routing |
| **Audit & compliance** | Append-only ledger, full audit trails, data localization in India |

## Transaction state machine

```mermaid
stateDiagram-v2
    [*] --> INITIATED
    INITIATED --> DEBIT_PENDING
    DEBIT_PENDING --> DEBITED: debit ok
    DEBIT_PENDING --> FAILED: debit fail
    DEBITED --> CREDIT_PENDING
    CREDIT_PENDING --> SUCCESS: credit ok
    CREDIT_PENDING --> REVERSAL: credit fail / timeout
    REVERSAL --> REVERSED: money back to payer
    SUCCESS --> [*]
    FAILED --> [*]
    REVERSED --> [*]
```

## ✏️ Correction / Be careful

- **PhonePe / GPay are not banks** and don't hold your UPI money (except wallet features). They are third-party app providers working through partner PSP banks.
- **Instant for the user ≠ instant settlement between banks.** The debit/credit to customer accounts is real-time; **interbank settlement** happens in batches (net settlement) through RBI.
- Exact NPCI internals are not public; this is a conceptual design based on public UPI specs.

## ❓ Scenario questions (practice)

**Q1. User's money got debited but the merchant didn't receive it. What should happen?**
<details><summary>Show answer</summary>

Transaction is in a pending/deemed state. The switch does status checks; if credit is confirmed failed, the remitter bank **auto-reverses** the debit (within the TAT set by NPCI/RBI). Idempotent txn IDs ensure no double credit/debit.
</details>

**Q2. The app retries the payment request after a network timeout. How do you avoid charging twice?**
<details><summary>Show answer</summary>

Use the same transaction ID; the switch/bank treats it as idempotent and returns the original result instead of debiting again.
</details>
