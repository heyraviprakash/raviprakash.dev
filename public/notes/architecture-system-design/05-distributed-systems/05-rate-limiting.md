---
title: "Rate Limiting"
summary: "Controlling how many requests a client can make: where to put the limit, and how the main algorithms compare."
date: "2026-12-19"
tags: ["system-design", "distributed-systems", "rate-limiting", "api"]
---

## Simple idea

**Rate limiting** = control **how many requests** a client (user, IP, API key) can make in a time window. Extra requests get **HTTP 429 Too Many Requests**.

Why: stop abuse / brute-force login / scraping, protect servers from overload, DDoS defence, fair use between customers, control cost (paid API tiers).

## Where to put it

Client → **API Gateway / reverse proxy** (best: Nginx, Azure API Management, AWS API Gateway, Cloudflare) → app middleware → per-service.

## Algorithms

### 1. Token bucket (most popular)

Bucket holds up to **N tokens**, refilled at **r tokens/sec**. Each request takes 1 token; empty bucket → reject. Allows **short bursts**.

```mermaid
flowchart TB
    R["Refill: +10 tokens / second"] --> B[("Bucket<br/>capacity 100 tokens")]
    Req[Incoming request] --> Chk{Token available?}
    B --- Chk
    Chk -->|yes: take 1 token| OK[Process request 200]
    Chk -->|no| NO[Reject 429 Too Many Requests]
```

### 2. Leaky bucket

Requests enter a queue (bucket) and **leak out at a fixed rate**. Smooth output, no bursts. Full bucket → drop.

### 3. Fixed window counter

Count requests per fixed window (e.g. 12:00:00–12:00:59). Simple, but **burst at the edge**: 100 at 12:00:59 + 100 at 12:01:00 = 200 in 2 seconds.

### 4. Sliding window log

Store timestamp of each request; count those in the last 60 s. Accurate, but uses more memory.

### 5. Sliding window counter

Mix of fixed windows weighted by overlap. Good accuracy, low memory. Used widely.

```mermaid
flowchart LR
    subgraph FW["Fixed window - limit 100/min"]
        W1["12:00-12:01<br/>100 requests at 12:00:59"] --> W2["12:01-12:02<br/>100 requests at 12:01:00"]
        W2 --> X["= 200 requests in 2 seconds - edge burst problem"]
    end
    subgraph SW["Sliding window - limit 100/min"]
        S1["Always counts the LAST 60 seconds<br/>from now"] --> S2["Edge burst is blocked"]
    end
```

## Comparison

| Algorithm | Bursts | Memory | Accuracy |
|-----------|--------|--------|----------|
| Token bucket | Allows (up to capacity) | Low | Good |
| Leaky bucket | Smooths them out | Low | Good |
| Fixed window | Edge bursts (2x) | Lowest | Weak |
| Sliding log | No | High | Best |
| Sliding counter | Small | Low | Very good |

## Distributed rate limiting

With many servers, counters must be **shared** → **Redis** (`INCR` + `EXPIRE`, or a Lua script for atomic token bucket).

## .NET example – built-in rate limiter (ASP.NET Core 7+)

```csharp
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("per-user", ctx => RateLimitPartition.GetTokenBucketLimiter(
        partitionKey: ctx.User.Identity?.Name ?? ctx.Connection.RemoteIpAddress!.ToString(),
        factory: _ => new TokenBucketRateLimiterOptions {
            TokenLimit = 100, TokensPerPeriod = 10, ReplenishmentPeriod = TimeSpan.FromSeconds(1),
            QueueLimit = 0, AutoReplenishment = true }));
});
app.UseRateLimiter();
app.MapGet("/api/search", () => "ok").RequireRateLimiting("per-user");
```
Note: this built-in limiter is **per server instance**. For a cluster use the gateway or a Redis-backed limiter.

## Response headers

`429` + `Retry-After: 30`, and often `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` (IETF draft: `RateLimit-*`).

## ✏️ Correction / Be careful

- Rate limiting by **IP only** is weak: many users share one IP (NAT/office/mobile), and attackers rotate IPs. Prefer user ID / API key, with IP as a fallback.
- **Rate limiting ≠ throttling** exactly: rate limiting rejects; throttling may slow down/queue requests. People use the words loosely.
- Rate limiting alone does not stop a big DDoS – you also need network-level protection (Cloudflare, Azure DDoS Protection, AWS Shield).

## ❓ Scenario questions (practice)

**Q1. Login endpoint gets 10,000 password tries per minute for one account. What do you do?**
<details><summary>Show answer</summary>

Rate limit per account + per IP on `/login` (e.g. 5 per minute), add progressive delays / CAPTCHA / temporary lock, and alert.
</details>

**Q2. Free plan: 1000 calls/day, Pro: 100,000/day, short bursts allowed. Algorithm?**
<details><summary>Show answer</summary>

Token bucket per API key with plan-based capacity and refill rate, counters in Redis, enforced at the API gateway.
</details>
