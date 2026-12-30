---
title: "JWT (JSON Web Token)"
summary: "What is inside a JSON Web Token, how the server verifies it, and how to use one safely."
date: "2026-12-19"
tags: ["system-design", "security", "jwt", "authentication"]
---

## Simple idea

A **JWT** is a compact, **signed** token that carries **claims** (facts) about a user, like `userId`, `role`, expiry. The server can **verify** it using the signature, **without a DB lookup**. Sent in the header: `Authorization: Bearer <token>`.

## Structure: `header.payload.signature`

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9 . eyJzdWIiOiI3Iiwicm9sZSI6ImFkbWluIiwiZXhwIjoxNzY2MTUwMDAwfQ . SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c
           header (base64url)                         payload (base64url)                                  signature
```

| Part | Contains |
|------|----------|
| **Header** | `{"alg":"HS256","typ":"JWT"}` – algorithm |
| **Payload** | Claims: `sub` (user id), `iss` (issuer), `aud` (audience), `exp` (expiry), `iat` (issued at), custom (`role`) |
| **Signature** | `HMACSHA256(base64url(header) + "." + base64url(payload), secret)` – or RSA/ECDSA private key |

```mermaid
flowchart TB
    H["HEADER<br/>alg: HS256<br/>typ: JWT"] --> DOT1(( . ))
    DOT1 --> P["PAYLOAD<br/>sub: 7<br/>role: admin<br/>exp: 1766150000"]
    P --> DOT2(( . ))
    DOT2 --> S["SIGNATURE<br/>HMAC-SHA256(header.payload, secret)"]
    S -.->|"If anyone changes payload,<br/>signature no longer matches"| V{Server verifies}
```

## Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Auth Server / API
    participant R as Resource API
    C->>A: POST /login (email, password)
    A->>A: Check password hash
    A-->>C: access token (JWT, 15 min) + refresh token (long, stored safely)
    C->>R: GET /orders  Authorization: Bearer JWT
    R->>R: Verify signature + exp + iss + aud (no DB call)
    R-->>C: 200 OK orders
    Note over C,A: When access token expires
    C->>A: POST /refresh (refresh token)
    A-->>C: new access token (rotate refresh token)
```

## .NET example – issue and validate

```csharp
// issue
var key   = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(cfg["Jwt:Key"]!));   // >= 32 bytes, from Key Vault
var token = new JwtSecurityToken(
    issuer: "https://auth.myapp.com", audience: "myapp-api",
    claims: [ new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()), new Claim(ClaimTypes.Role, "admin") ],
    expires: DateTime.UtcNow.AddMinutes(15),
    signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
string jwt = new JwtSecurityTokenHandler().WriteToken(token);

// validate (Program.cs)
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
  .AddJwtBearer(o => o.TokenValidationParameters = new() {
      ValidIssuer = "https://auth.myapp.com", ValidAudience = "myapp-api",
      IssuerSigningKey = key, ValidateLifetime = true, ClockSkew = TimeSpan.FromSeconds(30) });
```

## ✏️ Correction / Be careful

- **JWT is signed, not encrypted** (JWS). Anyone can **base64-decode and read** the payload. **Never put passwords or secrets in it.** (Encrypted JWT = JWE, rarely needed.)
- **base64url is encoding, not encryption.**
- You **can't easily revoke** a JWT before it expires → keep access tokens **short (5–15 min)**, use refresh tokens, and a deny-list for emergencies.
- Always validate `alg` (reject `none`), `exp`, `iss`, `aud`. Use a strong key; for many services prefer **RS256/ES256** (private key signs, public key verifies – services don't need the secret).
- Storing JWT in **localStorage** exposes it to XSS; **HttpOnly Secure cookies** are safer for browsers (then protect against CSRF).

## ❓ Scenario questions (practice)

**Q1. An employee is fired at 10:00 but can still call the API until 18:00. Why and fix?**
<details><summary>Show answer</summary>

Their JWT had an 8-hour lifetime and JWTs are not checked against a DB. Use short access tokens + refresh tokens (revoke the refresh token), and/or a token deny-list / user "security stamp" check for sensitive actions.
</details>

**Q2. A developer put the user's PAN number in the JWT payload "because it's encrypted". Problem?**
<details><summary>Show answer</summary>

It is not encrypted – anyone with the token can decode it (jwt.io). Remove sensitive data from claims.
</details>
