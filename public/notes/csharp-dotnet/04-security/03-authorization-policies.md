---
title: "Authorization: Roles, Claims & Policies"
summary: "Roles, claims and policies compared, resource-based checks that prevent IDOR, and when to return 401 or 403."
date: "2026-12-21"
tags: ["dotnet", "security", "authorization", "interview"]
---

## Simple idea

- **Role** = a **label** on the user, such as Admin.
- **Claim** = a **fact** about the user, such as a permission or a department.
- **Policy** = a **named rule** that checks roles, claims or your own logic.

So: name the rule once (`CanRefund`), and use that name everywhere.

## Three styles

```csharp
[Authorize]                                   // any authenticated user
[Authorize(Roles = "Admin,Manager")]          // role-based
[Authorize(Policy = "CanRefund")]             // policy-based (recommended)
[AllowAnonymous]                              // opt out
```

## Policy-based authorization

A **policy** = one or more **requirements**; each requirement has **handlers** that decide.

```mermaid
flowchart LR
    R[Request with ClaimsPrincipal] --> P{Policy: CanRefund}
    P --> RQ1[Requirement 1: permission claim]
    P --> RQ2[Requirement 2: custom rule]
    RQ1 --> H1[Handler A]
    RQ2 --> H2[Handler B]
    RQ2 --> H3[Handler C]
    H1 --> D{All requirements succeeded?}
    H2 --> D
    H3 --> D
    D -- yes --> OK[Endpoint runs]
    D -- no --> F[403 Forbidden]
```

```csharp
builder.Services.AddAuthorizationBuilder()
    .AddPolicy("CanRefund", p => p.RequireClaim("permission", "orders.refund"))
    .AddPolicy("Over18",    p => p.AddRequirements(new MinimumAgeRequirement(18)))
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());   // secure by default

public record MinimumAgeRequirement(int Age) : IAuthorizationRequirement;

public class MinimumAgeHandler : AuthorizationHandler<MinimumAgeRequirement>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext ctx, MinimumAgeRequirement req)
    {
        var dob = ctx.User.FindFirst("birthdate")?.Value;
        if (dob is not null && DateTime.Parse(dob).AddYears(req.Age) <= DateTime.Today)
            ctx.Succeed(req);
        return Task.CompletedTask;             // not calling Succeed = not satisfied
    }
}
builder.Services.AddSingleton<IAuthorizationHandler, MinimumAgeHandler>();
```

Minimal APIs: `app.MapPost("/refunds", ...).RequireAuthorization("CanRefund");`

## Resource-based authorization

"Can **this user** edit **this document**?" – you need the resource, so you check inside the action.

```csharp
public class DocumentOwnerHandler : AuthorizationHandler<OperationAuthorizationRequirement, Document>
{
    protected override Task HandleRequirementAsync(AuthorizationHandlerContext ctx,
        OperationAuthorizationRequirement req, Document doc)
    {
        if (doc.OwnerId == ctx.User.FindFirstValue(ClaimTypes.NameIdentifier)) ctx.Succeed(req);
        return Task.CompletedTask;
    }
}

// in the action
var doc = await db.Documents.FindAsync(id);
var result = await authz.AuthorizeAsync(User, doc, new OperationAuthorizationRequirement { Name = "Edit" });
if (!result.Succeeded) return Forbid();
```

This prevents **IDOR** (Insecure Direct Object Reference): user changes `/orders/123` to `/orders/124` and sees someone else's order.

## 401 vs 403

- **401 Unauthorized** = not authenticated (no/invalid token). Triggered by `Challenge`.
- **403 Forbidden** = authenticated but not allowed. Triggered by `Forbid`.

## Frequently asked interview questions

**Q1. Role-based vs claims-based vs policy-based?**
<details><summary>Show answer</summary>

Roles: simple group membership. Claims: facts about the user. Policies: named rules combining requirements (roles, claims, custom logic), central and testable. Policies are the recommended approach; roles are just one kind of requirement.
</details>

**Q2. How do you implement "user can only edit their own orders"?**
<details><summary>Show answer</summary>

Resource-based authorization with `IAuthorizationService.AuthorizeAsync(User, order, requirement)` and a handler that compares owner id, or filter queries by user id.
</details>

**Q3. What is a fallback policy?**
<details><summary>Show answer</summary>

The policy applied to endpoints without any `[Authorize]`/`[AllowAnonymous]`. Setting it to "require authenticated user" makes the app secure by default.
</details>

**Q4. Multiple handlers for one requirement – how is it evaluated?**
<details><summary>Show answer</summary>

The requirement succeeds if **any** handler calls `Succeed` (OR) and **no** handler calls `Fail`. All requirements in a policy must succeed (AND).
</details>

## ✏️ Common mistakes / corrections

- ❌ Hard-coding role checks everywhere (`if (User.IsInRole("Admin"))`). ✔️ Use named policies; change rules in one place.
- ❌ Only checking authorization in the UI. ✔️ Always enforce on the server.
- ❌ Returning 404 vs 403 inconsistently. ✔️ For private resources, 404 can hide existence; be consistent.

## ❓ Scenario questions

**S1. A tester changes the order id in the URL and sees other customers' orders. What's the bug and fix?**
<details><summary>Show answer</summary>

IDOR: missing resource-level authorization. Check ownership (resource-based authorization) or query with `WHERE CustomerId = currentUserId`.
</details>

**S2. A new endpoint was deployed without `[Authorize]` and became public. How do you prevent this class of bug?**
<details><summary>Show answer</summary>

Set a fallback policy requiring authentication, so only endpoints explicitly marked `[AllowAnonymous]` are public. Add tests that scan endpoints for auth metadata.
</details>
