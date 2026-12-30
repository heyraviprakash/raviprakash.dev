---
title: "Session vs JWT"
summary: "Two ways to remember that a user is logged in, how they compare, and which one to use when."
date: "2026-12-19"
tags: ["system-design", "security", "jwt", "sessions", "authentication"]
---

## Simple idea

Two ways to remember "this user is logged in":

- **Session-based (stateful)** – server creates a **session** in its store (memory/Redis/DB) and gives the browser a random **session ID** in a cookie. Each request → server looks up the session.
- **JWT / token-based (stateless)** – server gives a **signed token** holding the user info. Each request → server **verifies the signature**; no lookup.

## Diagram

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    participant St as Session Store (Redis)
    Note over B,St: SESSION-BASED
    B->>S: login
    S->>St: save session abc123 = {userId 7}
    S-->>B: Set-Cookie: sid=abc123 (HttpOnly)
    B->>S: GET /profile (cookie sid=abc123)
    S->>St: lookup abc123
    St-->>S: userId 7
    S-->>B: profile
    Note over B,St: JWT-BASED
    B->>S: login
    S-->>B: JWT {sub 7, exp} signed
    B->>S: GET /profile (Authorization: Bearer JWT)
    S->>S: verify signature, no store lookup
    S-->>B: profile
```

## Comparison

| Point | Session | JWT |
|------|---------|-----|
| State | Stored on **server** | Stored in **token (client)** |
| Each request | Lookup in session store | Verify signature only |
| Scaling | Needs shared store (Redis) or sticky sessions | Easy – any server can verify |
| Logout / revoke | **Easy** – delete session | **Hard** – token valid until `exp` |
| Size | Small cookie (ID only) | Bigger (claims) on every request |
| Cross-domain / mobile / microservices | Harder | **Easy** – good for APIs, mobile, SSO |
| Data freshness | Always current (role changes apply now) | Claims stale until token refresh |
| Typical use | Classic server-rendered web apps, banking portals | SPAs, mobile apps, microservices, third-party APIs |

## Which to choose?

- Web app on **one domain**, need instant logout/revoke → **session** (cookie + Redis).
- **Mobile apps, many services, third-party clients** → **JWT** (short-lived access token + refresh token).
- Common hybrid: **BFF pattern** – browser keeps an HttpOnly session cookie with the BFF; BFF holds tokens and calls APIs with JWT.

## ✏️ Correction / Be careful

- "JWT is more secure than sessions" – **false**. Both are secure if done right; both are insecure if done wrong. Each has different risks (JWT: revocation, leaking in localStorage; sessions: CSRF, session fixation).
- **Cookie vs header** is a separate question from **session vs JWT** – you can store a JWT in a cookie, and you can send a session ID in a header.
- Sessions scale fine with Redis; "sessions don't scale" is an old myth.

## ❓ Scenario questions (practice)

**Q1. Banking web portal must log a user out everywhere immediately when they click "Logout from all devices". Session or JWT?**
<details><summary>Show answer</summary>

Session (delete all their sessions in Redis). With JWT you would need a deny-list or very short tokens.
</details>

**Q2. Your API is used by an Android app, an iOS app and 3 partner companies. Session or JWT?**
<details><summary>Show answer</summary>

JWT (OAuth 2.0 access tokens) – works across clients and domains without cookies, verified by every service.
</details>
