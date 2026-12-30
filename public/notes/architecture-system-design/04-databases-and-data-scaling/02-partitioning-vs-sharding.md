---
title: "Partitioning vs Sharding"
summary: "Partitioning splits data inside one server, sharding splits it across many. When each one fits and what sharding costs you."
date: "2026-12-19"
tags: ["system-design", "databases", "partitioning", "sharding"]
---

## Simple idea

- **Partitioning** = split data into parts, usually **inside one database server**.
- **Sharding** = horizontal partitioning **across many database servers** (each server = a **shard**, holds a subset of rows).

So: **sharding is a kind of partitioning**, but distributed.

## Diagram

```mermaid
flowchart LR
    subgraph P["Partitioning - one server"]
        DB1[("DB Server")]
        DB1 --- PA[Partition A]
        DB1 --- PB[Partition B]
        DB1 --- PC[Partition C]
    end
    subgraph S["Sharding - many servers"]
        APP[App / Shard router] -->|user_id 1-1M| SH1[("Shard 1 server")]
        APP -->|user_id 1M-2M| SH2[("Shard 2 server")]
        APP -->|user_id 2M-3M| SH3[("Shard 3 server")]
    end
```

## Comparison

| Point | Partitioning | Sharding |
|------|--------------|----------|
| Where | Same server | Different servers |
| Goal | Query speed, easier maintenance | **Scale writes + storage** beyond one machine |
| Who handles routing | DB engine automatically | App, proxy (Vitess, Citus) or DB (MongoDB, Cassandra) |
| Joins / transactions | Normal | Cross-shard joins & transactions are **hard** |
| Complexity | Low | High |

## Shard key strategies

- **Range-based** – user_id 1–1M → shard 1. Simple, but hotspots.
- **Hash-based** – `hash(user_id) % N`. Even spread, but adding a shard moves most data → use **consistent hashing**.
- **Directory / lookup-based** – a table maps key → shard. Flexible, but the lookup service is extra.
- **Geo-based** – India users → India shard. Good for latency and data laws.

```mermaid
flowchart LR
    K1([key: user 17]) -->|hash on ring, go clockwise| N1
    K2([key: user 42]) -->|go clockwise| N2
    K3([key: user 99]) -->|go clockwise| N3
    subgraph Ring["Hash ring 0 ... 2^32"]
        N1[Shard A at 1000] --> N2[Shard B at 2000] --> N3[Shard C at 3000] --> N1
    end
```
With consistent hashing, adding Shard D between B and C moves only the keys between B and D, not everything.

## Problems with sharding

- **Hotspot / celebrity problem** – one key (a celebrity's posts) gets huge traffic.
- **Resharding** when a shard is full.
- **Cross-shard queries** ("top 10 orders globally") need scatter-gather.
- **Unique IDs** across shards – use UUID/ULID or Snowflake-style IDs, not auto-increment.

## ✏️ Correction / Be careful

- Some people use "partitioning" and "sharding" as the same word. Strictly: **sharding = horizontal partitioning on multiple nodes**. Vertical partitioning is never called sharding.
- Shard **only when you must**. Try indexes, caching, read replicas, vertical scaling first. Sharding is hard to undo.

## ❓ Scenario questions (practice)

**Q1. You shard by `country`. 70% of users are in India. Problem?**
<details><summary>Show answer</summary>

India shard is a hotspot (uneven load). Use a higher-cardinality key like user_id (hash), maybe with geo as a first level.
</details>

**Q2. You use `hash(user_id) % 4` and need a 5th shard. What happens and how to avoid it?**
<details><summary>Show answer</summary>

Almost every key maps to a new shard → huge data move. Use consistent hashing (or many virtual shards mapped to physical servers) so only a small part moves.
</details>
