---
title: "Resilience (Polly) & Idempotency"
summary: "Timeouts, retries and circuit breakers with Polly, and idempotency keys that make a retry safe."
date: "2026-12-21"
tags: ["dotnet", "resilience", "polly", "idempotency", "interview"]
---

## Simple idea

- **Resilience** = your app **keeps working** when something it depends on is slow or down.
- **Idempotency** = doing the same request **twice has the same effect as once**.

So: the two go together. A retry is only safe when repeating the call does no harm.

## Why

Networks fail: timeouts, 503s, DNS glitches, a slow dependency. Without protection, one slow service makes all callers hang (threads/connections pile up) → **cascading failure**.

## Core resilience strategies

| Strategy | What it does | Watch out |
|---|---|---|
| **Timeout** | Stop waiting after X seconds | Always set one; default `HttpClient` timeout is 100 s |
| **Retry** | Try again on transient errors (5xx, 408, 429, network) | Exponential backoff + **jitter**; only for **idempotent** operations |
| **Circuit breaker** | After many failures, fail fast for a while, then test again | States: Closed → Open → Half-open |
| **Bulkhead / concurrency limiter** | Limit parallel calls to a dependency | Isolates failures |
| **Fallback** | Return a default/cached value | Must be acceptable for the business |
| **Hedging** | Send a second request if the first is slow | Extra load |

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Open: failure ratio over threshold
    Open --> HalfOpen: break duration passed
    HalfOpen --> Closed: test call succeeds
    HalfOpen --> Open: test call fails
    note right of Open: calls fail fast, no load on dependency
```

## Polly v8 / Microsoft.Extensions.Http.Resilience

```csharp
// One line, good defaults: rate limiter → total timeout → retry → circuit breaker → attempt timeout
builder.Services.AddHttpClient<PaymentClient>(c => c.BaseAddress = new("https://payments"))
    .AddStandardResilienceHandler();

// Custom pipeline
builder.Services.AddHttpClient<InventoryClient>()
    .AddResilienceHandler("inventory", b =>
    {
        b.AddTimeout(TimeSpan.FromSeconds(10));                       // total
        b.AddRetry(new HttpRetryStrategyOptions
        {
            MaxRetryAttempts = 3, BackoffType = DelayBackoffType.Exponential, UseJitter = true
        });
        b.AddCircuitBreaker(new HttpCircuitBreakerStrategyOptions
        {
            FailureRatio = 0.5, SamplingDuration = TimeSpan.FromSeconds(30),
            MinimumThroughput = 10, BreakDuration = TimeSpan.FromSeconds(15)
        });
        b.AddTimeout(TimeSpan.FromSeconds(2));                        // per attempt
    });
```

Polly v8 uses **resilience pipelines** (`ResiliencePipelineBuilder`) instead of the old `Policy.Handle<>().WaitAndRetryAsync()` API. Old `AddPolicyHandler` (Microsoft.Extensions.Http.Polly) is legacy.

Also: EF Core `EnableRetryOnFailure()` for transient DB errors.

## Idempotency

An operation is **idempotent** if doing it many times has the same effect as once.

| HTTP method | Idempotent? |
|---|---|
| GET, HEAD, PUT, DELETE | ✅ (by definition) |
| POST | ❌ (unless you make it) |
| PATCH | ❌ not guaranteed |

Retries + POST = **duplicate orders/payments**. Fix with an **Idempotency-Key**:

```mermaid
sequenceDiagram
    participant C as Client
    participant API as Payments API
    participant DB as Database
    C->>API: POST /payments (Idempotency-Key: abc-123)
    API->>DB: key abc-123 exists?
    DB-->>API: no
    API->>API: charge card
    API->>DB: save key + response
    API-->>C: 201 Created
    Note over C: network timeout, client retries
    C->>API: POST /payments (Idempotency-Key: abc-123)
    API->>DB: key abc-123 exists?
    DB-->>API: yes, stored response
    API-->>C: same 201 response (no second charge)
```

```csharp
app.MapPost("/api/payments", async ([FromHeader(Name = "Idempotency-Key")] string key,
                                    PaymentRequest req, AppDbContext db, IPaymentGateway gw) =>
{
    var existing = await db.IdempotencyRecords.FindAsync(key);
    if (existing is not null) return Results.Json(existing.Response, statusCode: existing.StatusCode);

    var result = await gw.ChargeAsync(req);
    db.IdempotencyRecords.Add(new(key, 201, result));        // unique index on key
    await db.SaveChangesAsync();                             // a concurrent duplicate fails on unique key → return stored result
    return Results.Created($"/api/payments/{result.Id}", result);
});
```

Message consumers: store processed **message IDs** (Inbox) and skip duplicates, or make the operation naturally idempotent (`UPSERT`, "set status = Paid" instead of "add 100").

## Frequently asked interview questions

**Q1. Explain the circuit breaker pattern.**
<details><summary>Show answer</summary>

Tracks failures; when failure rate passes a threshold it opens and fails fast for a break duration, protecting the dependency and the caller. Then half-open lets a few test calls through; success closes it, failure re-opens.
</details>

**Q2. Why add jitter to retries?**
<details><summary>Show answer</summary>

Without jitter, all clients retry at the same moments (thundering herd) and overload the recovering service. Random delay spreads them out.
</details>

**Q3. What is idempotency and how do you implement it for a POST payment API?**
<details><summary>Show answer</summary>

Same request repeated → same result, no duplicate side effects. Client sends an Idempotency-Key; server stores key + response (unique constraint) and returns the stored response for repeats.
</details>

**Q4. Should every call have retries?**
<details><summary>Show answer</summary>

No. Only transient errors and idempotent operations; limit attempts; don't retry 400/401/404; avoid retries at every layer (retry storms multiply: 3×3×3 = 27 calls).
</details>

**Q5. Order of strategies in a pipeline?**
<details><summary>Show answer</summary>

Outer to inner: total timeout → retry → circuit breaker → per-attempt timeout. The standard resilience handler follows this.
</details>

## ✏️ Common mistakes / corrections

- ❌ Retrying POST without idempotency. ✔️ Duplicate charges.
- ❌ No timeout ("default is fine"). ✔️ 100 s default ties up resources; set explicit timeouts.
- ❌ `new HttpClient()` per call. ✔️ `IHttpClientFactory` / typed clients.

## ❓ Scenario questions

**S1. The recommendations service is down and the product page takes 30 s and then errors. Fix?**
<details><summary>Show answer</summary>

Short timeout + circuit breaker on the recommendations client, fallback to empty/cached recommendations, so the product page still loads fast.
</details>

**S2. The mobile app retried a "Place order" request on a flaky network and the customer got 2 orders. Fix?**
<details><summary>Show answer</summary>

Idempotency key generated per checkout on the client, stored server-side with a unique constraint; repeats return the first result.
</details>
