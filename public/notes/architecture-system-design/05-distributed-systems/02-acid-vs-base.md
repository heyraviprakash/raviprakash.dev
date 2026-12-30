---
title: "ACID vs BASE"
summary: "Strict transactions or eventual consistency: what each letter means and which one your data needs."
date: "2026-12-19"
tags: ["system-design", "distributed-systems", "transactions", "consistency"]
---

## Simple idea

- **ACID** = the data is **correct right now**. All steps of a transaction happen, or none do.
- **BASE** = the system **always answers**, and the data becomes correct a little later.

So: use ACID for money and orders, and BASE for likes, feeds and logs.

## ACID (relational transactions)

| Letter | Meaning | Simple example (transfer ₹100 from A to B) |
|-------|---------|----------------------------|
| **A – Atomicity** | All steps happen or **none** | Debit A and credit B both happen, or both roll back |
| **C – Consistency** | DB moves from one **valid state** to another (constraints, FK, checks) | Balance can't go negative if a CHECK says so |
| **I – Isolation** | Parallel transactions don't see each other's half-done work | Two transfers at once don't mix up balances |
| **D – Durability** | Once committed, it survives crashes | Written to log on disk before "success" |

## BASE (many NoSQL / distributed systems)

| Letter | Meaning |
|-------|---------|
| **BA – Basically Available** | System answers almost always (maybe partial/stale data) |
| **S – Soft state** | Data may change over time even without new input (replicas syncing) |
| **E – Eventual consistency** | If no new writes, all replicas become the same **eventually** |

## Diagram

```mermaid
flowchart LR
    subgraph ACID["ACID - strict, correct now"]
        T1[BEGIN] --> T2[Debit A 100] --> T3[Credit B 100] --> T4{All OK?}
        T4 -->|yes| T5[COMMIT]
        T4 -->|no| T6[ROLLBACK all]
    end
    subgraph BASE["BASE - available, correct later"]
        W[Write like on Node 1] --> R1[Node 1: 101 likes]
        W -. async sync .-> R2[Node 2: 100 likes for a moment]
        R2 -. soon .-> R3[Node 2: 101 likes]
    end
```

## Comparison

| Point | ACID | BASE |
|------|------|------|
| Priority | Correctness | Availability + scale |
| Consistency | Strong, immediate | Eventual |
| Typical DB | SQL Server, PostgreSQL, MySQL (InnoDB), Oracle | Cassandra, DynamoDB (default), CouchDB |
| Use | Payments, orders, inventory | Feeds, likes, analytics, carts, logs |

## .NET example – ACID transaction with EF Core

```csharp
await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
var a = await db.Accounts.SingleAsync(x => x.Id == fromId);
var b = await db.Accounts.SingleAsync(x => x.Id == toId);
if (a.Balance < amount) throw new InvalidOperationException("Insufficient funds");
a.Balance -= amount; b.Balance += amount;
await db.SaveChangesAsync();
await tx.CommitAsync();            // if anything throws before this -> automatic rollback
```

## Isolation levels (quick)

Read Uncommitted < Read Committed (SQL Server default) < Repeatable Read < Serializable. Higher = safer but slower (more locking). Problems they prevent: dirty reads, non-repeatable reads, phantom reads.

## ✏️ Correction / Be careful

- **C in ACID ≠ C in CAP.** ACID-C = valid data according to rules. CAP-C = all nodes return the latest value.
- Across **microservices** you can't use one ACID transaction – use the **Saga pattern** (local transactions + compensating actions) or the **Outbox pattern**.
- Many NoSQL DBs now offer ACID within a partition/document or even across documents, so "NoSQL = BASE only" is outdated.

## ❓ Scenario questions (practice)

**Q1. Order service and Payment service have separate DBs. Payment succeeds but order save fails. How to keep things correct?**
<details><summary>Show answer</summary>

Saga: each step is a local transaction; if a later step fails, run compensating actions (refund the payment). Use an outbox + message queue so events are not lost.
</details>
