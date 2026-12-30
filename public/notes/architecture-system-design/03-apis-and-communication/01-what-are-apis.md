---
title: "What are APIs?"
summary: "An API is a contract between two pieces of software. The basic idea, the parts of a request and response, and good design habits."
date: "2026-12-19"
tags: ["system-design", "api", "rest", "http"]
---

## Simple idea

**API = Application Programming Interface.** A **contract** that says how one piece of software can ask another for data or actions, without knowing its inside code.

Restaurant example: You (client) → **waiter (API)** → kitchen (server). You don't enter the kitchen; you order from the menu (the API documentation).

## Diagram

```mermaid
flowchart LR
    C["Client<br/>(mobile app, web, other service)"] -->|"Request: GET /orders/42<br/>+ headers + auth token"| API["API<br/>(contract / endpoints)"]
    API --> S[Server logic]
    S --> DB[(Database)]
    S --> API
    API -->|"Response: 200 OK + JSON"| C
```

## Parts of an HTTP API request

| Part | Example |
|------|---------|
| **Method (verb)** | `GET` read, `POST` create, `PUT` replace, `PATCH` partial update, `DELETE` remove |
| **URL / endpoint** | `https://api.shop.com/v1/orders/42` |
| **Headers** | `Authorization: Bearer <token>`, `Content-Type: application/json` |
| **Query params** | `?page=2&limit=20` |
| **Body** | JSON for POST/PUT/PATCH |
| **Status code** (response) | 2xx success, 3xx redirect, 4xx client error, 5xx server error |

Common codes: `200 OK`, `201 Created`, `204 No Content`, `400 Bad Request`, `401 Unauthorized` (not logged in), `403 Forbidden` (logged in but no permission), `404 Not Found`, `409 Conflict`, `429 Too Many Requests`, `500 Internal Server Error`, `503 Service Unavailable`.

## Types of APIs (by who can use them)

- **Public / open** – anyone (with API key), e.g. Google Maps.
- **Partner** – only business partners.
- **Private / internal** – between your own services.
- **Composite** – one call that combines many (e.g. BFF / gateway).

## .NET example – minimal API

```csharp
var app = WebApplication.Create(args);

app.MapGet("/v1/orders/{id:int}", async (int id, AppDb db) =>
    await db.Orders.FindAsync(id) is { } o ? Results.Ok(o) : Results.NotFound());

app.MapPost("/v1/orders", async (CreateOrder dto, AppDb db) =>
{
    var o = new Order { UserId = dto.UserId, Amount = dto.Amount };
    db.Orders.Add(o); await db.SaveChangesAsync();
    return Results.Created($"/v1/orders/{o.Id}", o);   // 201 + Location header
});
app.Run();
record CreateOrder(int UserId, decimal Amount);
```

## Good API design rules

- Nouns in URLs, verbs from HTTP: `POST /orders`, not `/createOrder`.
- **Versioning**: `/v1/...` or header.
- **Pagination** for lists (`?cursor=` or `?page=`).
- **Idempotency**: GET, PUT, DELETE should give the same result if repeated. For POST payments, use an `Idempotency-Key` header.
- Consistent error format (ASP.NET Core: `ProblemDetails`).
- Auth + rate limiting + HTTPS always.

## ✏️ Correction / Be careful

- **API ≠ only web/HTTP.** A library's public methods, OS system calls, and browser APIs are also APIs. In system design we usually mean web APIs.
- **401 vs 403** are often mixed up: 401 = "who are you?" (no/invalid auth), 403 = "I know you, but you can't do this".
- `PUT` replaces the whole resource; `PATCH` changes some fields.

## ❓ Scenario questions (practice)

**Q1. A mobile app retries `POST /payments` after a timeout and the customer is charged twice. Fix?**
<details><summary>Show answer</summary>

Make the endpoint idempotent with an **Idempotency-Key** (unique id per payment attempt). Server stores the key and returns the first result for repeats.
</details>

**Q2. You must change the response shape of `/orders`, but old app versions are still in use. What do you do?**
<details><summary>Show answer</summary>

Release `/v2/orders`, keep `/v1` running until old clients upgrade, then deprecate with notice.
</details>
