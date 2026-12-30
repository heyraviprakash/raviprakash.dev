---
title: "Security Layers in System Design"
summary: "Security is many layers, not one wall. What each layer of a system protects against, from the network edge to the data."
date: "2026-12-19"
tags: ["system-design", "security", "defense-in-depth", "authentication"]
---

## Simple idea

Security is not one wall; it is **many layers** (**Defense in Depth**). If one layer fails, the next one still protects you.

## Diagram – defense in depth

```mermaid
flowchart TB
    U[User / Attacker] --> L1["1 Network edge<br/>DDoS protection, firewall, WAF"]
    L1 --> L2["2 Transport<br/>HTTPS / TLS, HSTS"]
    L2 --> L3["3 API Gateway<br/>AuthN, rate limiting, input size limits"]
    L3 --> L4["4 Application<br/>AuthZ, input validation, output encoding,<br/>CSRF/XSS/SQLi protection"]
    L4 --> L5["5 Data<br/>encryption at rest, least privilege DB users,<br/>secrets in Key Vault, backups"]
    L5 --> L6["6 Monitoring<br/>logs, alerts, audit trail, SIEM"]
```

## Layers explained

1. **Network layer** – Firewalls, security groups/NSGs, private subnets (DB never public), **WAF** (blocks SQLi/XSS patterns), **DDoS protection**, VPN/bastion for admin access.
2. **Transport layer** – **TLS everywhere** (also service-to-service; mTLS in service mesh), HSTS.
3. **Authentication (AuthN – who are you?)** – passwords (hashed with bcrypt/Argon2/PBKDF2), **MFA**, OAuth 2.0 / OpenID Connect, SSO, JWT or sessions.
4. **Authorization (AuthZ – what can you do?)** – roles (RBAC), policies/claims (ABAC), **least privilege**, check ownership on every resource (`order.UserId == currentUser`).
5. **Application layer** – validate all input, parameterized queries (no SQLi), encode output (no XSS), CSRF tokens for cookie auth, secure headers (CSP), dependency scanning.
6. **Data layer** – encryption **at rest** (TDE, disk encryption) and **in transit**; mask/encrypt sensitive fields (PII, card data → use tokenization); secrets in **Key Vault**, not in code.
7. **Monitoring & response** – audit logs, anomaly alerts, incident response plan.

## .NET example – common protections

```csharp
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
builder.Services.AddAuthorization(o => o.AddPolicy("AdminOnly", p => p.RequireRole("Admin")));
builder.Configuration.AddAzureKeyVault(new Uri(vaultUrl), new DefaultAzureCredential()); // secrets

app.UseHsts(); app.UseHttpsRedirection();
app.UseAuthentication(); app.UseAuthorization();
app.MapDelete("/admin/users/{id}", (int id) => Results.NoContent()).RequireAuthorization("AdminOnly");

// SQL injection safe: EF Core / parameters
var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email);
```

## OWASP Top 10 (know these names)

Broken Access Control, Cryptographic Failures, Injection, Insecure Design, Security Misconfiguration, Vulnerable Components, Identification & Authentication Failures, Software & Data Integrity Failures, Logging & Monitoring Failures, SSRF.

## ✏️ Correction / Be careful

- **Authentication ≠ Authorization.** AuthN = identity. AuthZ = permission. A logged-in user can still be forbidden (403).
- **HTTPS does not make an API secure** by itself – it only protects data in transit. You still need AuthN/AuthZ and input validation.
- **Never encrypt passwords** – **hash** them with a slow, salted algorithm (ASP.NET Core Identity uses PBKDF2). Encryption can be reversed; hashing should not.
- Most real breaches come from **broken access control** (e.g. changing `/orders/101` to `/orders/102` and seeing someone else's order – IDOR), not from fancy crypto attacks.

## ❓ Scenario questions (practice)

**Q1. User changes the URL from `/api/invoices/501` to `/api/invoices/502` and sees another customer's invoice. Which layer failed? Fix?**
<details><summary>Show answer</summary>

Authorization (IDOR / broken access control). Check that the invoice belongs to the current user (or user has permission) on every request.
</details>

**Q2. A developer pushed the DB connection string with password to GitHub. Fix now and prevent later?**
<details><summary>Show answer</summary>

Now: rotate the password immediately, check logs for misuse. Prevent: store secrets in Key Vault / user-secrets, use Managed Identity, add secret scanning in CI.
</details>
