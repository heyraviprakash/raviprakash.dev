---
title: "Senior ASP.NET Core Interview Checklist"
summary: "The ten questions to be ready for in a senior ASP.NET Core interview, with a link to the note that answers each one."
date: "2026-12-21"
tags: ["dotnet", "aspnet-core", "interview"]
---

## Simple idea

- **Know these 10 answers** well enough to say them out loud.
- **Give a reason and an example** from your own project with each one.

## Top 10 "must be ready" questions

If you have only one evening, make sure you can answer these out loud:

1. Explain the middleware pipeline and the correct order of auth middleware. Read: [Middleware Pipeline](/notes/middleware-pipeline).
2. Singleton vs Scoped vs Transient, and what a captive dependency is. Read: [Dependency Injection](/notes/dependency-injection).
3. Why `.Result` is bad in ASP.NET Core even without deadlocks. Read: [async/await](/notes/async-await).
4. `IEnumerable` vs `IQueryable` and the N+1 problem in EF Core. Read: [LINQ](/notes/linq-ienumerable-iqueryable), [EF Core N+1](/notes/ef-core-tracking-n-plus-1).
5. Optimistic concurrency with a `RowVersion`. Read: [EF Core Concurrency](/notes/ef-core-transactions-concurrency-migrations).
6. JWT validation, refresh token rotation and logout. Read: [JWT & Refresh Tokens](/notes/jwt-and-refresh-tokens).
7. How you would cache data across multiple instances and invalidate it. Read: [Caching](/notes/aspnet-core-caching).
8. Outbox pattern and idempotent consumers. Read: [Microservices & Messaging](/notes/microservices-gateway-messaging).
9. Circuit breaker + retries with jitter, and why POST needs an idempotency key. Read: [Resilience & Idempotency](/notes/resilience-idempotency).
10. How you'd find the cause of a production slowdown (logs, metrics, traces, dumps). Read: [Logging & Observability](/notes/logging-observability-health-checks).

## Tips for the interview

- Answer with **"what, why, trade-off, example from my project"**.
- Seniors are expected to say **"it depends"** and then explain **on what**.
- Mention version-specific details only when sure (e.g., "from .NET 8 we have `IExceptionHandler`").
