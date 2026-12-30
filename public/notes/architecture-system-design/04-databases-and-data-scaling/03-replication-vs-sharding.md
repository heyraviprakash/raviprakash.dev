---
title: "Replication vs Sharding"
summary: "Replication copies the same data for reads and availability; sharding splits data for writes and storage. How they work together."
date: "2026-12-19"
tags: ["system-design", "databases", "replication", "sharding"]
---

## Simple idea

- **Replication** = keep **copies of the same data** on many servers. → More **read** capacity + **high availability**.
- **Sharding** = **split** data so each server has **different** data. → More **write** capacity + **storage**.

## Diagram – replication

```mermaid
flowchart LR
    APP[App] -->|writes| P[("Primary / Leader")]
    APP -->|reads| R1[("Replica 1")]
    APP -->|reads| R2[("Replica 2")]
    P -->|replicate changes| R1
    P -->|replicate changes| R2
```

## Diagram – sharding + replication together (real world)

```mermaid
flowchart TB
    APP[App / Router]
    APP --> S1P[("Shard 1 Primary<br/>users A-H")]
    APP --> S2P[("Shard 2 Primary<br/>users I-P")]
    APP --> S3P[("Shard 3 Primary<br/>users Q-Z")]
    S1P --> S1R[("Shard 1 Replica")]
    S2P --> S2R[("Shard 2 Replica")]
    S3P --> S3R[("Shard 3 Replica")]
```

## Replication types

| Type | How | + / − |
|------|-----|-------|
| **Primary–replica (master–slave)** | One node takes writes, replicas copy | Simple; write limit = one node |
| **Multi-primary (master–master)** | Many nodes accept writes | Write conflicts must be solved |
| **Leaderless** | Write to many nodes, quorum (W + R > N) | Cassandra, DynamoDB; tunable consistency |
| **Synchronous** | Primary waits for replica to confirm | No data loss, slower writes |
| **Asynchronous** | Primary doesn't wait | Fast, but **replication lag** and possible loss on crash |

## Comparison

| Point | Replication | Sharding |
|------|-------------|----------|
| Data on each node | Same (copy) | Different (subset) |
| Helps | Reads, availability, backups, failover | Writes, storage size |
| Problem | Replication lag, stale reads | Cross-shard queries, resharding |
| Use together? | **Yes** – each shard is usually replicated |

## .NET example – read/write split

```csharp
// two connection strings: Primary for writes, Replica for reads
builder.Services.AddDbContext<WriteDb>(o => o.UseSqlServer(cfg["ConnectionStrings:Primary"]));
builder.Services.AddDbContext<ReadDb>(o  => o.UseSqlServer(cfg["ConnectionStrings:Replica"])
                                            .UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking));
```
(Azure SQL: `ApplicationIntent=ReadOnly` in the connection string sends reads to a readable secondary.)

## ✏️ Correction / Be careful

- **Replication is not a backup.** If someone runs `DELETE FROM users`, it is replicated to every copy. Keep real backups / point-in-time restore.
- Use **"primary/replica"** or **"leader/follower"** words; "master/slave" is the old term.
- With async replication, a user may update the profile and then not see the change (read from a lagging replica). Fix: **read-your-writes** – read from primary for a few seconds after a write, or for that user's own data.

## ❓ Scenario questions (practice)

**Q1. 95% of your traffic is reads, DB CPU is high. Replication or sharding?**
<details><summary>Show answer</summary>

Replication (add read replicas) + caching. Writes are small, so sharding is not needed yet.
</details>

**Q2. Your write traffic is too much for one primary and the data is 20 TB. What now?**
<details><summary>Show answer</summary>

Sharding (split writes and storage), with each shard replicated for availability.
</details>
