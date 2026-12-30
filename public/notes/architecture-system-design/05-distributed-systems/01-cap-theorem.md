---
title: "CAP Theorem"
summary: "Consistency, availability, partition tolerance: what you really choose between when the network between nodes breaks."
date: "2026-12-19"
tags: ["system-design", "distributed-systems", "cap", "consistency"]
---

## Simple idea

In a **distributed** data system (data on many nodes), you want three things:

- **C – Consistency:** every read gets the **latest write** (all nodes show the same data).
- **A – Availability:** every request to a working node gets a **response** (not an error), even if not the latest.
- **P – Partition tolerance:** the system keeps working even if the **network between nodes breaks**.

**CAP theorem (Eric Brewer):** when a **network partition happens**, you must choose **C or A**. You can't have both at that moment.

## Diagram – CAP triangle

```mermaid
flowchart TB
    C((Consistency)) --- A((Availability))
    A --- P((Partition<br/>tolerance))
    P --- C
    C -. "CP: MongoDB (default), HBase, etcd, ZooKeeper, Spanner" .- P
    A -. "AP: Cassandra, DynamoDB (default), CouchDB, DNS" .- P
    C -. "CA: only possible with NO network partition = single node RDBMS" .- A
```

## Diagram – what happens during a partition

```mermaid
sequenceDiagram
    participant U as User
    participant N1 as Node 1 (has new value x=5)
    participant N2 as Node 2 (still x=3)
    Note over N1,N2: Network link broken (partition)
    U->>N2: read x
    alt Choose Consistency (CP)
        N2-->>U: ERROR / timeout - cannot confirm latest
    else Choose Availability (AP)
        N2-->>U: x = 3 (may be stale)
    end
```

## Real examples

- **Bank balance / stock count / ticket seat** → prefer **CP** (better to fail than show wrong data).
- **Social media likes, view counts, product reviews, DNS** → prefer **AP** (show something, fix later = eventual consistency).

## PACELC (better version)

**If Partition → choose A or C; Else (normal time) → choose Latency or Consistency.**
Even with no network failure, strong consistency costs latency (waiting for replicas). E.g. DynamoDB/Cassandra = PA/EL; Spanner = PC/EC.

## ✏️ Correction / Be careful

- **"Pick any 2 of 3" is a common mistake.** In a real distributed system network partitions **will** happen, so **P is not optional**. The real choice is **C vs A during a partition**. "CA" only describes a single-node system.
- "Consistency" in CAP = **linearizability**, which is **different** from the "C" in **ACID** (which means data obeys rules/constraints).
- Many databases are **tunable** (Cassandra QUORUM, Cosmos DB 5 consistency levels, MongoDB read/write concerns) – it's not a fixed label.

## ❓ Scenario questions (practice)

**Q1. IRCTC seat booking across 2 data centers; the link between them breaks. CP or AP?**
<details><summary>Show answer</summary>

CP – reject or delay bookings rather than sell the same seat twice.
</details>

**Q2. Instagram like count during a partition?**
<details><summary>Show answer</summary>

AP – show a slightly old like count; it will catch up later.
</details>
