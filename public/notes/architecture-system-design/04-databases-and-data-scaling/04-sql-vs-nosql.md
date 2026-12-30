---
title: "SQL vs NoSQL"
summary: "Relational tables or flexible NoSQL models: the main database types and how to pick the right one for your data."
date: "2026-12-19"
tags: ["system-design", "databases", "sql", "nosql"]
---

## Simple idea

- **SQL (relational)** – data in **tables** with fixed columns, relations via **foreign keys**, query with **SQL**, strong **ACID** transactions. E.g. SQL Server, PostgreSQL, MySQL, Oracle.
- **NoSQL ("Not only SQL")** – flexible models built for scale and specific access patterns. Four main types: **Document, Key-Value, Column-family (wide-column), Graph**.

## Diagram – types of databases

```mermaid
flowchart TB
    DB[Databases] --> SQL["SQL / Relational<br/>SQL Server, PostgreSQL, MySQL"]
    DB --> NoSQL[NoSQL]
    NoSQL --> DOC["Document<br/>MongoDB, Cosmos DB, Couchbase"]
    NoSQL --> KV["Key-Value<br/>Redis, DynamoDB, etcd"]
    NoSQL --> COL["Column-family / Wide-column<br/>Cassandra, HBase, ScyllaDB"]
    NoSQL --> GR["Graph<br/>Neo4j, Neptune"]
```

## Comparison

| Point | SQL | NoSQL |
|------|-----|-------|
| Data model | Tables, rows, columns | Documents, key-value, wide-column, graph |
| Schema | Fixed (schema-on-write) | Flexible (schema-on-read) |
| Relations / joins | Strong, JOINs | Usually avoided; data **denormalized** |
| Transactions | ACID | Often BASE; many now support ACID per document/partition |
| Scaling | Mostly vertical + read replicas; sharding is harder | Built for horizontal scaling |
| Query | Powerful SQL | API/query language per DB |
| Good for | Banking, orders, inventory, anything with relations + strict correctness | Huge scale, flexible data, caching, feeds, logs, IoT, social graphs |

## How to choose (quick rules)

1. Need **transactions across many rows/tables** (money, stock)? → **SQL**.
2. Data shape changes often / nested JSON? → **Document**.
3. Simple lookups by ID at very high speed (sessions, cache)? → **Key-Value**.
4. Massive writes, time-series, known query patterns? → **Column-family**.
5. Relationships are the main thing (friends-of-friends, fraud rings)? → **Graph**.

Real systems use **many** DBs together (polyglot persistence): e.g. SQL for orders, Redis for cache, Elasticsearch for search.

## ✏️ Correction / Be careful

- "NoSQL has no schema" is **misleading** – the schema is in your **code**. You still must design it, around your queries.
- "SQL can't scale" is **wrong**. Read replicas, partitioning, and distributed SQL (CockroachDB, YugabyteDB, Azure SQL Hyperscale, Google Spanner, Citus) scale very far.
- "NoSQL has no transactions" is **outdated**. MongoDB has multi-document ACID transactions (since 4.0); DynamoDB and Cosmos DB have transactional batches.
- Modern SQL DBs also store JSON (`jsonb` in PostgreSQL, `JSON` in SQL Server).

## ❓ Scenario questions (practice)

**Q1. Bank account transfers. SQL or NoSQL?**
<details><summary>Show answer</summary>

SQL – ACID transactions so money is never lost or double-counted.
</details>

**Q2. Product catalog where a phone has 40 attributes and a T-shirt has 6. Which?**
<details><summary>Show answer</summary>

Document DB (or SQL with a JSON column). Each product is a document with its own fields.
</details>
