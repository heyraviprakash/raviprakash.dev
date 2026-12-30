---
title: "Document Database"
summary: "Storing data as nested JSON documents: when to embed, when to reference, and when a document database is a good choice."
date: "2026-12-19"
tags: ["system-design", "databases", "nosql", "mongodb"]
---

## Simple idea

Stores data as **documents** (JSON / BSON), grouped into **collections**. Each document can have its own fields and **nested** objects/arrays. No fixed table schema.

Examples: **MongoDB, Azure Cosmos DB (NoSQL API), Couchbase, Firestore, Amazon DocumentDB**.

## Diagram – SQL rows vs one document

```mermaid
flowchart LR
    subgraph SQL["SQL - 3 tables + JOIN"]
        U["users<br/>id=1, name=Ravi"]
        A["addresses<br/>user_id=1, city=Patna"]
        O["orders<br/>user_id=1, total=500"]
        U --- A
        U --- O
    end
    subgraph DOC["Document - one JSON"]
        D["{ _id: 1,<br/>name: 'Ravi',<br/>address: { city: 'Patna' },<br/>orders: [ { total: 500 } ] }"]
    end
    SQL -. same data .-> DOC
```

## Example document

```json
{
  "_id": "u_1",
  "name": "Ravi",
  "email": "ravi@example.com",
  "address": { "city": "Patna", "pin": "800001" },
  "skills": ["C#", "SQL", "Azure"]
}
```

## Features

- Flexible schema – add a field without migration.
- **One read gets everything** related (no joins) when data is embedded.
- Indexes on any field, including nested ones.
- Horizontal scaling via sharding (MongoDB) / partition key (Cosmos DB).

## Embed vs Reference (key design decision)

- **Embed** when data is read together and is small/bounded (address inside user).
- **Reference** (store id) when the list can grow without limit (all orders of a user – could be 100,000) or is shared.

## .NET example – MongoDB driver

```csharp
var users = new MongoClient("mongodb://localhost").GetDatabase("shop").GetCollection<User>("users");
await users.InsertOneAsync(new User { Name = "Ravi", Address = new("Patna", "800001") });
var ravi = await users.Find(u => u.Address.City == "Patna").FirstOrDefaultAsync();

public class User { public ObjectId Id { get; set; } public string Name { get; set; } = ""; public Address Address { get; set; } = default!; }
public record Address(string City, string Pin);
```

## When to use / not use

✅ Catalogs, CMS, user profiles, mobile app backends, event data with changing shape.
❌ Lots of many-to-many relations and complex joins/reports across entities; strict multi-entity transactions everywhere.

## ✏️ Correction / Be careful

- MongoDB documents have a **16 MB size limit** – don't embed unbounded arrays.
- Flexible schema can become **messy schema**. Use schema validation and versioned documents.

## ❓ Scenario questions (practice)

**Q1. A blog post has comments. Some posts get 200,000 comments. Embed or reference?**
<details><summary>Show answer</summary>

Reference (comments in their own collection with `postId`), maybe embed only the latest 3 comments for quick display. Embedding all would hit the 16 MB limit and make every post read heavy.
</details>
