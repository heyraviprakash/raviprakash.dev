---
title: "Complete Request Flow (DNS, CDN, API, Cache & Database)"
summary: "DNS, CDN, load balancer, API, cache and database joined into one picture, following a single request from start to end."
date: "2026-12-19"
tags: ["system-design", "request-flow", "cdn", "caching", "load-balancer"]
---

## Simple idea

This topic **joins everything** from Module 01 and 02 into one picture. Example: you open a shopping app and see the home page with products.

## Diagram – full architecture

```mermaid
flowchart TB
    U[User browser / app] -->|1 resolve name| DNS[(DNS)]
    U -->|2 static files| CDN[CDN edge]
    CDN -. miss .-> OBJ[(Object storage S3 / Blob)]
    U -->|3 HTTPS API call| WAF[WAF / DDoS protection]
    WAF --> LB{{"Load Balancer<br/>TLS termination"}}
    LB --> GW[API Gateway<br/>auth, rate limit]
    GW --> S1[App Server 1]
    GW --> S2[App Server 2]
    S1 --> R[(Redis cache)]
    S2 --> R
    S1 --> P[(Primary DB)]
    S2 --> RR[(Read Replica)]
    P -. replication .-> RR
    S1 --> MQ[[Message Queue]] --> W[Worker: emails, analytics]
```

## Steps in words

1. **DNS** gives the IP of `shop.com` and `cdn.shop.com`.
2. **CDN** returns logo, JS, CSS, product images from the nearest edge.
3. The app calls `GET https://api.shop.com/products?page=1`.
4. **WAF / DDoS protection** blocks bad traffic.
5. **Load balancer** terminates TLS and picks a healthy server.
6. **API gateway** checks the JWT, applies rate limits, routes to the product service.
7. **App server** checks **Redis**. Hit → return. Miss → query **DB** (reads from **read replica**), save to Redis.
8. Slow side work (emails, analytics events) is pushed to a **message queue** and done by workers later.
9. JSON response goes back the same way; the browser renders.

## Where each part is explained

| Part | Topic |
|------|-------|
| DNS | [1.1 Open a website](/notes/what-happens-when-you-open-a-website) |
| CDN | [2.2 CDN](/notes/cdn) |
| TLS | [2.4 SSL](/notes/ssl-certificates) |
| LB | [2.1 Load Balancer](/notes/load-balancer) |
| Cache | [2.5 Caching](/notes/caching) |
| Replica | [4.3 Replication vs Sharding](/notes/replication-vs-sharding) |
| Queue | [5.3 Message Queues](/notes/message-queues) |
| Rate limit | [5.5 Rate Limiting](/notes/rate-limiting) |

## ✏️ Correction / Be careful

- Not every system needs **all** these boxes. A small app = one server + one DB. Add parts when a real problem appears (traffic, latency, availability).
- Reading from a **replica** can return slightly **old** data (replication lag). For "read your own write" (e.g. just updated profile) read from the primary.

## ❓ Scenario questions (practice)

**Q1. The page is slow. How do you find which step is slow?**
<details><summary>Show answer</summary>

Use browser DevTools network timing (DNS, connect, TLS, TTFB), plus server-side **distributed tracing** (OpenTelemetry → Jaeger / App Insights) to see time in gateway, service, Redis and DB.
</details>

**Q2. Where would you put the "send order confirmation email" step and why?**
<details><summary>Show answer</summary>

In a message queue processed by a worker. The user should not wait for the email server; if email fails it can be retried.
</details>
