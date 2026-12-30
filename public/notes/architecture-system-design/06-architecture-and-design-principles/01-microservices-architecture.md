---
title: "Microservices Architecture"
summary: "What microservices are, the building blocks around them, and the problems you take on when you split a monolith."
date: "2026-12-19"
tags: ["system-design", "architecture", "microservices", "monolith"]
---

## Simple idea

- **Monolith** – the whole app (users, orders, payments, notifications) is **one codebase, one deployable unit**, usually one DB.
- **Microservices** – the app is split into **small independent services**, each owning **one business capability** and **its own data**, deployed separately, talking over the network (HTTP/gRPC/messages).

## Diagram – monolith vs microservices

```mermaid
flowchart LR
    subgraph M["Monolith"]
        direction TB
        UI1[UI + API] --> MOD["Users | Orders | Payments | Notifications<br/>(one process)"] --> DB1[(One shared DB)]
    end
    subgraph MS["Microservices"]
        direction TB
        C[Clients] --> GW[API Gateway]
        GW --> US[User Service] --> UDB[(Users DB)]
        GW --> OS[Order Service] --> ODB[(Orders DB)]
        GW --> PS[Payment Service] --> PDB[(Payments DB)]
        OS -- OrderPlaced event --> MQ[[Message Broker]]
        MQ --> NS[Notification Service]
        MQ --> PS
    end
```

## Key parts of a microservices system

- **API Gateway** – single entry, routing, auth, rate limiting (Azure APIM, YARP, Ocelot, Kong).
- **Service discovery** – find where services run (Kubernetes DNS, Consul).
- **Database per service** – no sharing tables between services.
- **Sync communication** – REST/gRPC. **Async** – message broker (events).
- **Observability** – centralized logs, metrics, **distributed tracing** (OpenTelemetry).
- **Resilience** – timeouts, retries, **circuit breaker** (Polly in .NET), bulkheads.
- **Containers + orchestration** – Docker, Kubernetes/AKS.
- **CI/CD per service**.

## Pros and cons

| Pros | Cons |
|------|------|
| Deploy and scale each service **independently** | **Distributed system complexity** (network failures, latency) |
| Teams work in parallel, own their service | Data consistency across services is hard (Sagas) |
| Fault isolation – one service crash ≠ whole app down | Many moving parts: monitoring, tracing, DevOps cost |
| Use different tech per service if needed | Harder testing and debugging |
| | Can be overkill for small teams |

## .NET example – resilient HTTP call (Polly v8 via Microsoft.Extensions.Http.Resilience)

```csharp
builder.Services.AddHttpClient<PaymentClient>(c => c.BaseAddress = new("http://payment-service"))
       .AddStandardResilienceHandler();   // retry + circuit breaker + timeout with sane defaults
```

## ✏️ Correction / Be careful

- **Microservices are not automatically better.** Start with a **well-structured (modular) monolith**, split when team size, deploy speed or scaling needs demand it. ("Monolith first" – Martin Fowler.)
- If services share one database or must be deployed together, you built a **distributed monolith** – the worst of both worlds.
- "Micro" is about **business boundaries** (Domain-Driven Design bounded contexts), not lines of code.

## ❓ Scenario questions (practice)

**Q1. A startup with 4 developers wants 15 microservices from day one. Your advice?**
<details><summary>Show answer</summary>

Start with a modular monolith (clear modules, separate schemas). Extract services later when a module needs independent scaling/deploys or the team grows.
</details>

**Q2. Payment service is slow and now all order requests hang and the whole site goes down. What pattern was missing?**
<details><summary>Show answer</summary>

Timeouts + **circuit breaker** (fail fast and fallback), bulkhead isolation, and possibly async payment processing via a queue.
</details>
