---
title: "Monolith vs Microservices: When to Choose What"
summary: "A calm, honest look at the real trade-offs between a modular monolith and microservices — without hype or architecture theatre."
date: "2026-12-08"
readTime: 8
topic: "architecture-system-design"
tags: ["architecture", "system-design", "monolith", "microservices"]
---

Few debates in backend engineering generate more unnecessary complexity than monoliths versus microservices. In practice, the decision rarely comes down to which style is "better." It comes down to team size, deployment boundaries, and how costly a network hop actually is for your problem.

## Start with the real cost of a split

Inside a single process, calling another module is a function call. It finishes in nanoseconds, shares a single database transaction, and shows up in one stack trace when something fails.

Once you split that call across two microservices, you immediately take on:

- **Network latency and partial failures** — timeouts, retries, and idempotency become mandatory.
- **Eventual consistency** — you can no longer wrap two updates in one simple SQL transaction.
- **Operational overhead** — separate CI/CD pipelines, distributed tracing, secrets, and versioned API contracts.

## The underrated middle ground: a modular monolith

Most growing teams do far better with a **modular monolith** than a hasty cluster of ten tiny services. You deploy one application, yet keep domain boundaries explicit inside the codebase.

```csharp
// Inside a single solution, modules talk through explicit contracts —
// never by querying another module's internal database tables.
public interface IBillingGateway
{
    Task<InvoiceResult> CreateInvoiceAsync(Guid orderId, CancellationToken ct);
}

public sealed class OrdersService(
    IOrderRepository orders,
    IBillingGateway billing)
{
    public async Task<Order> CompleteAsync(Guid orderId, CancellationToken ct)
    {
        var order = await orders.GetRequiredAsync(orderId, ct);
        order.MarkCompleted();

        await billing.CreateInvoiceAsync(order.Id, ct);
        await orders.SaveChangesAsync(ct);
        return order;
    }
}
```

Notice how easy that boundary is to extract later. If the Billing team eventually grows large enough to need its own deployment cadence, you replace the in-process `IBillingGateway` implementation with an HTTP client or message queue publisher — without rewriting `OrdersService`.

## When microservices genuinely earn their keep

Extracting a separate service starts to make clear sense when at least one of these is true:

1. **Independent scaling profile** — for example, a video transcoding or PDF generation worker needs heavy CPU while your core API stays lightweight.
2. **Independent team ownership** — multiple teams constantly collide on the same release cycle.
3. **Strict isolation or runtime needs** — a Python ML inference service alongside a .NET core API, or isolated compliance boundaries.

> Good architecture is about **delaying irreversible decisions** until you have real evidence from production traffic and team workflow.

If you are building a new product with a small team, start with a clean modular monolith, keep module interfaces crisp, and let actual bottlenecks guide your first extraction.
