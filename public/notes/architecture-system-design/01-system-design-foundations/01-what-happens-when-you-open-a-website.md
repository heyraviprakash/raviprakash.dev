---
title: "What Happens When You Open a Website / Mobile App?"
summary: "Every step between typing a URL and seeing the page: DNS, TCP, TLS, CDN, load balancer, app server, cache and database."
date: "2026-12-19"
tags: ["system-design", "dns", "http", "tls", "cdn"]
---

## Simple idea

When you type `www.example.com` or open an app, many small steps happen in less than a second. Knowing these steps is the base of system design, because every later topic (DNS, CDN, load balancer, cache, database) is one of these steps.

## Step by step

1. **You type the URL / tap the app.** The app already knows the API address (like `api.example.com`).
2. **DNS lookup.** The browser must turn the name into an **IP address**.
   - It checks: browser cache → OS cache → router → **ISP's DNS resolver**.
   - If not found, the resolver asks **Root server → TLD server (.com) → Authoritative server** of the domain.
   - The answer (IP) is cached for some time (**TTL**).
3. **TCP connection.** The client opens a connection with the server (3-way handshake: SYN → SYN-ACK → ACK).
4. **TLS handshake (HTTPS).** Client and server agree on encryption keys. The server shows its **SSL/TLS certificate**.
5. **HTTP request.** The client sends `GET /` (or `GET /api/feed` for an app).
6. **CDN / Load balancer.** Static files (images, JS, CSS) often come from a **CDN**. Dynamic requests go to a **load balancer**, which picks one healthy server.
7. **App server** runs the business logic. It checks the **cache** first (e.g. Redis), then the **database** if needed.
8. **Response.** Server sends back HTML / JSON with a status code (200, 404, 500…).
9. **Rendering.** The browser builds the page (HTML → DOM, CSS → styles, JS runs). The mobile app shows the data in its screens.

## Diagram – the full journey

```mermaid
sequenceDiagram
    autonumber
    participant U as User / Browser
    participant D as DNS Resolver
    participant C as CDN
    participant L as Load Balancer
    participant S as App Server
    participant R as Cache (Redis)
    participant DB as Database
    U->>D: What is the IP of example.com?
    D-->>U: 93.184.216.34 (cached for TTL)
    U->>C: GET /logo.png, /app.js (static)
    C-->>U: Files from nearest edge
    U->>L: TCP + TLS handshake, then GET /api/feed
    L->>S: Forward to a healthy server
    S->>R: Is feed in cache?
    alt Cache hit
        R-->>S: Data
    else Cache miss
        S->>DB: SELECT ...
        DB-->>S: Rows
        S->>R: Save in cache
    end
    S-->>L: 200 OK + JSON
    L-->>U: Response
    U->>U: Render page
```

## Diagram – DNS resolution

```mermaid
flowchart LR
    B[Browser] -->|1 example.com?| RES[ISP DNS Resolver]
    RES -->|2| ROOT[Root Server]
    ROOT -->|3 ask .com TLD| RES
    RES -->|4| TLD[.com TLD Server]
    TLD -->|5 ask authoritative NS| RES
    RES -->|6| AUTH[Authoritative Name Server]
    AUTH -->|7 IP = 93.184.216.34| RES
    RES -->|8 IP + TTL| B
```

## ✏️ Correction / Be careful

- DNS normally uses **UDP port 53** (TCP for large answers and zone transfers). Many tutorials say "DNS uses TCP" – that is only partly true.
- With **HTTP/3**, the transport is **QUIC over UDP**, not TCP. So "always TCP 3-way handshake" is no longer 100% true.
- A **mobile app** does not download HTML pages; it usually calls JSON APIs. The steps from DNS to response are the same.
- The CDN is not always "before" the load balancer for every request. Only cacheable content is served by the CDN; many setups also put the API behind the CDN for security (WAF) but do not cache it.

## .NET example – making the request yourself

```csharp
using var http = new HttpClient();             // reuse HttpClient in real apps (IHttpClientFactory)
var res = await http.GetAsync("https://api.example.com/feed");
Console.WriteLine((int)res.StatusCode);         // 200
string json = await res.Content.ReadAsStringAsync();
```
`HttpClient` does DNS, TCP, TLS and HTTP for you. Do **not** create a new `HttpClient` per request – it can exhaust sockets.

## ❓ Scenario questions (practice)

**Q1. Users in one city say the site is "not found", others are fine. You changed the server IP 10 minutes ago. Why?**
<details><summary>Show answer</summary>

Old DNS answers are still **cached** until the TTL ends. Some resolvers have the old IP. Fix: lower the TTL a day before an IP change, and keep the old server running until old TTLs expire.
</details>

**Q2. The page HTML loads fast but images are slow for users in another country. What do you add?**
<details><summary>Show answer</summary>

A **CDN**. Images are copied to edge servers near users, so they travel a shorter distance.
</details>

**Q3. Where can you save time in this whole flow?**
<details><summary>Show answer</summary>

DNS caching, keep-alive connections (skip new TCP/TLS handshakes), HTTP/2 or HTTP/3, CDN for static files, cache (Redis) before DB, compression (gzip/brotli), and smaller responses.
</details>
