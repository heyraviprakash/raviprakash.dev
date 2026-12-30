---
title: "Graph Database"
summary: "Nodes and relationships for questions about how things are connected, such as friends of friends and recommendations."
date: "2026-12-19"
tags: ["system-design", "databases", "nosql", "neo4j"]
---

## Simple idea

Stores data as **nodes** (things: people, products) and **edges / relationships** (FOLLOWS, BOUGHT, FRIEND_OF), both with **properties**. Built to answer "how are these things connected?" very fast.

Examples: **Neo4j, Amazon Neptune, Azure Cosmos DB (Gremlin API), ArangoDB, TigerGraph**.

## Diagram – social graph

```mermaid
flowchart LR
    Ravi((Ravi)) -->|FRIEND_OF| Amit((Amit))
    Amit -->|FRIEND_OF| Neha((Neha))
    Ravi -->|FOLLOWS| GS((Tech Channel))
    Neha -->|FOLLOWS| GS
    Neha -->|BOUGHT| P1[[iPhone 16]]
    Amit -->|LIKES| P1
    Ravi -. "suggest: friend-of-friend" .-> Neha
```

## Why not SQL?

In SQL, "friends of friends of friends" = many self-JOINs on a big table – gets very slow with depth. A graph DB stores direct pointers between nodes (**index-free adjacency**), so following a relationship is cheap regardless of total data size.

## Query example (Cypher – Neo4j)

```cypher
// Friends-of-friends of Ravi who are not already his friends
MATCH (me:Person {name:'Ravi'})-[:FRIEND_OF]->(f)-[:FRIEND_OF]->(fof)
WHERE NOT (me)-[:FRIEND_OF]->(fof) AND fof <> me
RETURN fof.name, count(*) AS mutualFriends
ORDER BY mutualFriends DESC LIMIT 10;
```

## Use cases

- Social networks (friend suggestions, "people you may know").
- **Recommendation engines** ("people who bought X also bought Y").
- **Fraud detection** (rings of accounts sharing phone/card/device).
- Knowledge graphs, network/IT topology, route finding.

## Limits

- Not great for simple bulk aggregations or huge write-heavy logs.
- Sharding a graph is hard (edges cross shards).

## ✏️ Correction / Be careful

- Graph DB does not mean "only for social media". The main question is: **are relationships the core of your queries?**
- For small relationship needs, SQL with recursive CTEs is often enough – don't add a new DB too early.

## ❓ Scenario questions (practice)

**Q1. A bank wants to find groups of accounts that share the same device, phone and address to detect fraud rings. Which DB?**
<details><summary>Show answer</summary>

Graph DB – accounts, devices, phones, addresses as nodes; shared links as edges; run community/connected-component queries.
</details>
