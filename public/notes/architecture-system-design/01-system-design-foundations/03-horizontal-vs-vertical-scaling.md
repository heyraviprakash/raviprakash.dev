---
title: "Horizontal vs Vertical Scaling"
summary: "Make one machine bigger or add more machines: how the two ways to scale compare, and what your app needs before it can scale out."
date: "2026-12-19"
tags: ["system-design", "scaling", "availability", "load-balancer"]
---

## Simple idea

When users grow, one server is not enough. Two ways to grow:

- **Vertical scaling (scale up):** make the **same machine bigger** – more CPU, RAM, faster disk.
- **Horizontal scaling (scale out):** add **more machines** and share the work (needs a load balancer).

## Diagram

```mermaid
flowchart LR
    subgraph V["Vertical - scale UP"]
        direction TB
        S1["Server<br/>4 CPU / 8 GB"] ==> S2["Same server<br/>32 CPU / 128 GB"]
    end
    subgraph H["Horizontal - scale OUT"]
        direction TB
        LB[Load Balancer] --> A[Server 1]
        LB --> B[Server 2]
        LB --> C[Server 3]
        LB --> D[Server N ...]
    end
```

## Comparison

| Point | Vertical | Horizontal |
|-------|----------|------------|
| How | Bigger machine | More machines |
| Limit | Hardware limit (max size) | Almost no limit |
| Cost | Cheap at first, very costly at top end | Grows step by step, commodity machines |
| Single point of failure | **Yes** – one machine | No – others keep working |
| Downtime to upgrade | Often needs restart | Add nodes with no downtime |
| Code changes | None | App should be **stateless**; needs LB, shared session/cache |
| Data consistency | Easy (one place) | Harder (network, replicas) |
| Good for | Databases (early stage), small apps | Web/API servers, big scale |

## Key rule: make servers stateless

To scale horizontally, a server must not keep user data in its own memory (like sessions). Put state in a **shared store** (Redis, DB) or in a **token (JWT)**. Then any server can handle any request.

```csharp
// ASP.NET Core: keep session/cache in Redis, not in server memory
builder.Services.AddStackExchangeRedisCache(o => o.Configuration = "redis:6379");
builder.Services.AddSession();
```

## Real life

- Start **vertical** (simple). When you hit limits or need high availability, go **horizontal**.
- Cloud auto-scaling (AWS Auto Scaling Group, Azure VM Scale Sets, Kubernetes HPA) = automatic horizontal scaling based on CPU / requests.
- Databases are harder to scale horizontally → read replicas, then sharding (see [Module 04](/topics/architecture-system-design#databases-and-data-scaling)).

## ✏️ Correction / Be careful

- "Horizontal scaling is always better" is **wrong**. It adds complexity (network failures, consistency, deployment). Use it when you need it.
- Vertical scaling does **not** improve availability; it is still one machine.
- Scaling horizontally also needs the **database** to keep up; adding web servers alone may just move the bottleneck to the DB.

## ❓ Scenario questions (practice)

**Q1. Your app keeps login sessions in server memory. You add a second server and users get logged out randomly. Why and fix?**
<details><summary>Show answer</summary>

The LB sends the next request to the other server, which does not have the session. Fix: shared session store (Redis) or stateless JWT. Sticky sessions also work but reduce balance and fail if that server dies.
</details>

**Q2. Your DB server is at 90% CPU. Quick fix today, and long-term fix?**
<details><summary>Show answer</summary>

Today: vertical scale (bigger instance), add indexes, add cache. Long term: read replicas for reads, then sharding/partitioning for writes.
</details>
