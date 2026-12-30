---
title: "CORS, CSRF & Rate Limiting"
summary: "What CORS really protects, how to stop CSRF, and how to limit requests with the built-in rate limiter."
date: "2026-12-21"
tags: ["dotnet", "security", "cors", "csrf", "rate-limiting", "interview"]
---

## Simple idea

- **CORS** = the server tells the browser **which other websites** may read its responses.
- **CSRF** = an attack where another website **uses your login cookie** without you knowing.
- **Rate limiting** = a cap on **how many requests** one client can send.

## CORS (Cross-Origin Resource Sharing)

Browsers block JavaScript from reading responses from a **different origin** (scheme + host + port) – the **Same-Origin Policy**. CORS lets the **server** say which other origins are allowed.

```mermaid
sequenceDiagram
    participant B as Browser (app.example.com)
    participant API as API (api.example.com)
    B->>API: OPTIONS /orders (Origin, Access-Control-Request-Method: PUT)
    API-->>B: 204 + Access-Control-Allow-Origin / Methods / Headers
    alt allowed
        B->>API: PUT /orders/5 (Authorization header)
        API-->>B: 200 + Access-Control-Allow-Origin
        Note over B: JavaScript can read the response
    else not allowed
        Note over B: browser blocks the call (CORS error in console)
    end
```

- **Preflight** (`OPTIONS`) happens for "non-simple" requests: methods like PUT/DELETE, custom headers (`Authorization`), `Content-Type: application/json`.
- CORS is enforced **by the browser only**. Postman, curl and servers ignore it. **CORS is not a security control for your API** – it protects users' browsers.

```csharp
builder.Services.AddCors(o => o.AddPolicy("spa", p => p
    .WithOrigins("https://app.example.com")
    .WithMethods("GET", "POST", "PUT", "DELETE")
    .WithHeaders("Authorization", "Content-Type")
    .AllowCredentials()
    .SetPreflightMaxAge(TimeSpan.FromHours(1))));

app.UseRouting();
app.UseCors("spa");          // after routing, before auth
app.UseAuthentication();
app.UseAuthorization();
```

`AllowAnyOrigin()` + `AllowCredentials()` is **not allowed** (the framework throws). Never reflect any origin with credentials.

## CSRF (Cross-Site Request Forgery)

An evil site makes the user's browser send a request to your site; the browser **automatically attaches cookies**, so it's authenticated.

- Affects **cookie-based** auth. Pure bearer-token APIs (token in `Authorization` header, not cookie) are not vulnerable in the classic way.
- Defenses:
  - **Antiforgery tokens** (`[ValidateAntiForgeryToken]`, automatic in Razor Pages/MVC forms; `app.UseAntiforgery()` for minimal API forms in .NET 8+).
  - **SameSite cookies** (`Lax` default in modern browsers, `Strict` for sensitive cookies).
  - Check `Origin`/`Referer`, and never change state on GET.

**CORS vs CSRF**: CORS controls who can **read** cross-origin responses; CSRF is about forged **writes** using cookies. CORS doesn't stop CSRF form posts.

## Rate limiting (built-in since .NET 7)

Protects against abuse, brute force and noisy neighbours; returns **429 Too Many Requests**.

| Algorithm | Idea |
|---|---|
| Fixed window | N requests per window (burst at window edges) |
| Sliding window | Window split into segments; smoother |
| Token bucket | Tokens refill at a rate; allows bursts up to bucket size |
| Concurrency | Max N requests in progress at once |

```csharp
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    o.AddPolicy("per-user", ctx =>
        RateLimitPartition.GetTokenBucketLimiter(
            partitionKey: ctx.User.Identity?.Name ?? ctx.Connection.RemoteIpAddress?.ToString() ?? "anon",
            factory: _ => new TokenBucketRateLimiterOptions
            {
                TokenLimit = 20, TokensPerPeriod = 10,
                ReplenishmentPeriod = TimeSpan.FromSeconds(1), QueueLimit = 0
            }));
});

app.UseRateLimiter();
app.MapPost("/api/login", Login).RequireRateLimiting("per-user");
```

⚠️ The built-in limiter is **in-memory per instance**. With 5 instances behind a load balancer, each has its own counter. For a global limit use the API gateway (Azure API Management, YARP, Nginx) or a Redis-based limiter. Behind a proxy, configure `ForwardedHeaders` so the client IP is correct.

## Other security headers / basics

HTTPS + HSTS, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, no detailed errors in production, input validation, parameterized SQL, output encoding (Razor encodes by default), dependency scanning, secrets in Key Vault.

## Frequently asked interview questions

**Q1. What is CORS and what is a preflight request?**
<details><summary>Show answer</summary>

A browser mechanism letting servers allow cross-origin reads. Preflight is an `OPTIONS` request the browser sends before non-simple requests to check allowed origin/method/headers.
</details>

**Q2. Does CORS protect my API from other servers?**
<details><summary>Show answer</summary>

No. Only browsers enforce it. Use authentication, authorization and rate limiting for API protection.
</details>

**Q3. Is a JWT bearer-token API vulnerable to CSRF?**
<details><summary>Show answer</summary>

Not classically, because the browser doesn't attach the `Authorization` header automatically. If you store the JWT in a cookie, you are back to needing CSRF protection.
</details>

**Q4. Which rate limiting algorithm would you choose for a login endpoint and why?**
<details><summary>Show answer</summary>

Fixed or sliding window per user/IP (e.g., 5 attempts per minute) plus account lockout/backoff. Token bucket for general APIs that should allow small bursts.
</details>

## ✏️ Common mistakes / corrections

- ❌ `AllowAnyOrigin()` in production "to fix the error". ✔️ List exact origins.
- ❌ `UseCors()` after `UseAuthorization()` / after endpoints. ✔️ Preflight then fails with 401 or no CORS headers.
- ❌ Thinking in-process rate limiting is global across instances. ✔️ It's per instance.

## ❓ Scenario questions

**S1. The SPA gets "blocked by CORS policy" only for PUT requests; GET works. Why?**
<details><summary>Show answer</summary>

PUT triggers a preflight. The policy doesn't allow the PUT method or the `Authorization`/`Content-Type` header, or the preflight `OPTIONS` hits auth before CORS. Fix policy and middleware order.
</details>

**S2. Bots hit your password reset endpoint 10,000 times/minute from many IPs. What do you do?**
<details><summary>Show answer</summary>

Rate limit at gateway/WAF level (global, per IP and per account), add CAPTCHA, generic responses (don't reveal if email exists), monitor and alert.
</details>
