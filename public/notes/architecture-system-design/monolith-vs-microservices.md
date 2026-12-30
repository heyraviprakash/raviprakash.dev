---
title: "Monolith vs Microservices: When to Choose What"
summary: "A calm, honest look at the real trade-offs between a modular monolith and microservices — without hype or architecture theatre."
author: "Ravi Prakash"
date: 2026-12-08
updated: 2026-12-30
topic: "Software Architecture & System Design"
tags: ["architecture", "system-design", "monolith", "microservices"]
---

## Simple idea

- **Monolith** = one application, **deployed as one unit**.
- **Modular monolith** = still one deployment, but with **clear boundaries inside** the code.
- **Microservices** = many small applications, each **deployed on its own**, talking over the network.

So: start with clear modules, and split one out only when the business needs it.

Few debates in backend engineering generate more unnecessary complexity than monoliths versus microservices. In practice, the decision rarely comes down to which style is "better." It comes down to what the business needs: which parts must scale, change, or stay available independently, and whether that is worth the cost of a network hop.

Team size alone does not decide the structure. Five people may need a separate service for a compliance rule, and fifty people can work well in one modular codebase. Teams still matter, but as a constraint: someone has to build, deploy, and support every service you create.

## Start with the real cost of a split

Inside a single process, calling another module is a function call. The call itself costs nanoseconds, both modules can share one database transaction, and a failure shows up in one stack trace.

Once you split that call across two microservices, you immediately take on:

- **Network latency and partial failures** — timeouts, retries, and idempotency become mandatory.
- **Eventual consistency** — you can no longer wrap two updates in one simple SQL transaction.
- **Operational overhead** — separate CI/CD pipelines, distributed tracing, secrets, and versioned API contracts.

## The underrated middle ground: a modular monolith

When the business does not yet need independent deployment or scaling, a **modular monolith** is usually a better choice than a hasty cluster of ten tiny services. You deploy one application, yet keep domain boundaries explicit inside the codebase.

### Project structure

In .NET, separate projects make those boundaries real, because the compiler enforces them:

```text
MyApp.sln
└─ src/
   ├─ MyApp.Api/                      The only app you deploy
   │  ├─ Program.cs                   Registers every module
   │  ├─ appsettings.json
   │  ├─ Endpoints/
   │  │  └─ OrderEndpoints.cs
   │  └─ Infrastructure/
   │     └─ EfTransactionRunner.cs    Knows every DbContext
   │
   ├─ MyApp.Contracts/                Interfaces and DTOs only
   │  ├─ ITransactionRunner.cs
   │  ├─ IBillingGateway.cs
   │  └─ InvoiceResult.cs
   │
   ├─ MyApp.Orders/
   │  ├─ Order.cs
   │  ├─ OrdersService.cs
   │  ├─ IOrderRepository.cs
   │  └─ Data/
   │     ├─ OrdersDbContext.cs
   │     ├─ OrderRepository.cs
   │     └─ Migrations/
   │
   └─ MyApp.Billing/
      ├─ Invoice.cs
      ├─ BillingGateway.cs            Implements IBillingGateway
      └─ Data/
         ├─ BillingDbContext.cs
         └─ Migrations/
```

The project references matter more than the folders:

| Project | References |
| --- | --- |
| `MyApp.Contracts` | Nothing |
| `MyApp.Orders` | `MyApp.Contracts` |
| `MyApp.Billing` | `MyApp.Contracts` |
| `MyApp.Api` | `MyApp.Contracts`, `MyApp.Orders`, `MyApp.Billing` |

Orders and Billing never reference each other. If someone tries to use `BillingDbContext` inside Orders, the code does not compile.

Each module also owns its tables. In one shared database, give each module its own schema, such as `orders` and `billing`, by calling `modelBuilder.HasDefaultSchema("orders")` in its `DbContext`.

### Modules talk through contracts

The contracts are small and contain no EF Core types:

```csharp
// MyApp.Contracts
public sealed record InvoiceResult(Guid InvoiceId);

public interface IBillingGateway
{
    Task<InvoiceResult> CreateInvoiceAsync(Guid orderId, CancellationToken ct);
}

// Runs work from several modules in one database transaction.
public interface ITransactionRunner
{
    Task ExecuteAsync(Func<CancellationToken, Task> work, CancellationToken ct);
}
```

Orders talks to Billing through the contract, never by querying Billing's tables:

```csharp
// MyApp.Orders
public sealed class OrdersService(
    IOrderRepository orders,
    IBillingGateway billing,
    ITransactionRunner transaction)
{
    public async Task<Order> CompleteAsync(Guid orderId, CancellationToken ct)
    {
        var order = await orders.GetRequiredAsync(orderId, ct);

        await transaction.ExecuteAsync(async token =>
        {
            order.MarkCompleted();
            await orders.SaveChangesAsync(token);
            await billing.CreateInvoiceAsync(order.Id, token);
        }, ct);

        return order;
    }
}
```

The reverse direction works the same way. If another module needs order data, put an `IOrdersApi` interface and a small DTO in Contracts, and implement it in Orders. **The module that owns the data owns the implementation.**

## Keep the transaction honest

A shared database does not give you a shared transaction automatically. In EF Core, each `SaveChangesAsync()` call is its own transaction by default, and it covers only one `DbContext`. If Orders and Billing each have their own context and you simply save one after the other, the first can commit and the second can fail. You are left with a completed order that has no invoice, or an invoice for an order that was never completed.

While both modules live in one process and one database, they can share a transaction. A transaction belongs to a connection, so both contexts must use the same one.

### Register one shared connection

```csharp
// MyApp.Api/Program.cs
using System.Data.Common;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

// Once: one connection object per request.
builder.Services.AddScoped<DbConnection>(_ => new SqlConnection(connectionString));

// Once per module that joins the transaction.
builder.Services.AddDbContext<OrdersDbContext>((sp, options) =>
    options.UseSqlServer(sp.GetRequiredService<DbConnection>()));

builder.Services.AddDbContext<BillingDbContext>((sp, options) =>
    options.UseSqlServer(sp.GetRequiredService<DbConnection>()));

builder.Services.AddScoped<ITransactionRunner, EfTransactionRunner>();
```

Keep the connection scoped, not singleton. Because it is shared, await your queries one after another instead of running them in parallel with `Task.WhenAll`.

### Implement the runner in the API project

```csharp
// MyApp.Api/Infrastructure/EfTransactionRunner.cs
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage; // GetDbTransaction()

public sealed class EfTransactionRunner(
    OrdersDbContext ordersDb,
    BillingDbContext billingDb) : ITransactionRunner
{
    public async Task ExecuteAsync(
        Func<CancellationToken, Task> work, CancellationToken ct)
    {
        await using var tx = await ordersDb.Database.BeginTransactionAsync(ct);
        await billingDb.Database.UseTransactionAsync(tx.GetDbTransaction(), ct);

        await work(ct);

        // If anything above throws, disposing the transaction rolls back both.
        await tx.CommitAsync(ct);
    }
}
```

The interface lives in Contracts because any module may use it. The implementation lives in `MyApp.Api` because it needs every `DbContext`, and only the API project knows them all.

If a third module joins the transaction, register its context on the same connection and add one more `UseTransactionAsync` line. If the list keeps growing, treat it as a warning: your modules may be more coupled than they look.

One more detail: if you turn on `EnableRetryOnFailure`, EF Core requires you to run the whole block through `Database.CreateExecutionStrategy()`.

### Keep external calls out of the transaction

A database rollback cannot undo a call to a payment provider. If the card is charged and your commit then fails, the order disappears but the charge remains. Split the work instead:

1. In the transaction, save the order, the invoice, and a payment row marked `Pending`.
2. After the commit, call the provider with an idempotency key.
3. When the result or webhook arrives, mark the payment `Paid` or `Failed`. Complete the order only once it is paid.

## What changes when you extract a module

If the business eventually needs Billing to scale, release, or meet compliance rules on its own, the `IBillingGateway` contract gives you a clean place to cut. You can put an HTTP client behind it, and `OrdersService` will still compile.

**Its guarantees will not stay the same, though.** A database rollback cannot undo an HTTP call. A message queue changes the contract itself, because a publisher cannot return an `InvoiceResult` immediately. And once each service has its own database, the shared transaction is gone.

The usual answer is the **outbox pattern**: save the order and a message in the same local transaction, then let a background worker deliver the message to Billing.

```csharp
public sealed class OrdersService(OrdersDbContext db)
{
    public async Task<Order> CompleteAsync(Guid orderId, CancellationToken ct)
    {
        var order = await db.Orders.SingleAsync(o => o.Id == orderId, ct);
        order.MarkCompleted();

        db.OutboxMessages.Add(
            OutboxMessage.From(new OrderCompleted(order.Id)));

        // One SaveChanges, one transaction: both rows are saved, or neither.
        await db.SaveChangesAsync(ct);
        return order;
    }
}
```

This comes with two consequences:

- **The invoice arrives slightly later.** The order can be complete before its invoice exists, so your UI and reports must allow for that.
- **A message can be delivered more than once.** Make the Billing consumer idempotent, for example with a unique index on `Invoices.OrderId`.

When a later step can fail for business reasons, such as a declined payment, you also need a compensating step, such as cancelling the invoice. A chain of steps like this is called a **saga**.

If you already expect to extract a module, you can use the outbox inside the monolith from the start. The later split is then much smaller.

## When microservices genuinely earn their keep

Extracting a separate service starts to make clear sense when a real business need sits behind at least one of these:

- **Independent scaling profile** — for example, a video transcoding or PDF generation worker needs heavy CPU while your core API stays lightweight.
- **Independent release cycles** — one part of the product must ship daily while another changes rarely, and sharing a release delays both.
- **Strict isolation or runtime needs** — a Python ML inference service alongside an ASP.NET Core API, or isolated compliance boundaries.

Good architecture is about **delaying irreversible decisions** until you have real evidence from production traffic and team workflow.

If you are building a new product and its needs are still changing, start with a clean modular monolith, keep module interfaces crisp, be deliberate about transactions, and let actual business needs and bottlenecks guide your first extraction.
