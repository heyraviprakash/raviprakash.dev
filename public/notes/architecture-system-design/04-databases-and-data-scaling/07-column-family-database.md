---
title: "Column-Family (Wide-Column) Database"
summary: "How wide-column stores like Cassandra lay out data for huge write volume, and why you design tables around queries."
date: "2026-12-19"
tags: ["system-design", "databases", "nosql", "cassandra"]
---

## Simple idea

Data is stored in **rows identified by a row key (partition key)**, and each row can have **many dynamic columns**, grouped into **column families**. Rows don't need the same columns. Built for **huge write volume** across many servers.

Examples: **Apache Cassandra, HBase, ScyllaDB, Google Bigtable, Azure Cosmos DB (Cassandra API)**.

## Diagram – wide-column layout

```mermaid
flowchart LR
    subgraph T["Table: sensor_readings (partition key = sensor_id, clustering = time)"]
        R1["sensor_1 | 10:00 = 21.5 | 10:01 = 21.6 | 10:02 = 21.8 | ... millions of columns"]
        R2["sensor_2 | 10:00 = 30.1 | 10:05 = 30.4"]
        R3["sensor_3 | 09:59 = 18.0"]
    end
    N1[(Node A)] --- R1
    N2[(Node B)] --- R2
    N3[(Node C)] --- R3
```

## Cassandra data model (CQL)

```sql
CREATE TABLE sensor_readings (
    sensor_id  text,
    ts         timestamp,
    value      double,
    PRIMARY KEY ((sensor_id), ts)        -- partition key, clustering key
) WITH CLUSTERING ORDER BY (ts DESC);

SELECT * FROM sensor_readings WHERE sensor_id = 's1' AND ts > '2026-12-01' LIMIT 100;
```

## Features

- **Very high write throughput** (append-only log-structured storage: commit log → memtable → SSTables).
- **Masterless** (Cassandra): any node accepts writes, no single point of failure.
- **Tunable consistency** (ONE, QUORUM, ALL).
- Linear horizontal scaling.

## Use cases

Time-series and IoT, logs/events, messaging history (Discord used Cassandra, later ScyllaDB), activity feeds, analytics counters.

## Rule: design tables for queries

You model **one table per query pattern**. Data is duplicated (denormalized) on purpose. No joins, limited ad-hoc queries.

## ✏️ Correction / Be careful

- **Column-family DB ≠ columnar (column-oriented) analytics DB.** Cassandra/HBase are wide-column OLTP stores. **Columnar** DBs like ClickHouse, Amazon Redshift, BigQuery, Snowflake store each **column on disk together** for fast analytics (OLAP). The names are similar but they are different things – many tutorials mix them up.
- Cassandra is **AP** by default (see CAP) – eventual consistency unless you use QUORUM reads + writes.

## ❓ Scenario questions (practice)

**Q1. 1 million IoT devices send a reading every second; you query "last 1 hour for device X". Which DB and key?**
<details><summary>Show answer</summary>

Cassandra/ScyllaDB/Bigtable. Partition key = `(device_id, day)` (bucket by day so partitions don't grow forever), clustering key = timestamp DESC.
</details>
