---
title: "SOLID Principles"
summary: "Five object-oriented design rules that keep code easy to change, test and extend, each explained with C#."
date: "2026-12-19"
tags: ["system-design", "solid", "csharp", "clean-code"]
---

## Simple idea

Five object-oriented design rules (by Robert C. Martin, "Uncle Bob") that make code **easy to change, test and extend**. This is **LLD** level.

```mermaid
flowchart TB
    S["S - Single Responsibility<br/>one reason to change"]
    O["O - Open/Closed<br/>extend, don't modify"]
    L["L - Liskov Substitution<br/>child can replace parent"]
    I["I - Interface Segregation<br/>small focused interfaces"]
    D["D - Dependency Inversion<br/>depend on abstractions"]
    S --> O --> L --> I --> D
```

## S – Single Responsibility Principle

A class should have **one reason to change** (one job).

```csharp
// ❌ Bad: does business logic + saving + emailing
class InvoiceService { void Create() {} void SaveToDb() {} void SendEmail() {} }

// ✅ Good
class InvoiceCalculator { decimal Total(Invoice i) => i.Lines.Sum(l => l.Price * l.Qty); }
class InvoiceRepository { Task SaveAsync(Invoice i) => Task.CompletedTask; }
class InvoiceEmailer   { Task SendAsync(Invoice i) => Task.CompletedTask; }
```

## O – Open/Closed Principle

Open for **extension**, closed for **modification**. Add new behaviour by adding new classes, not editing old tested code.

```csharp
// ❌ switch grows every time a new payment type comes
// ✅
public interface IPaymentMethod { Task PayAsync(decimal amount); }
public class UpiPayment  : IPaymentMethod { public Task PayAsync(decimal a) => Task.CompletedTask; }
public class CardPayment : IPaymentMethod { public Task PayAsync(decimal a) => Task.CompletedTask; }
// New "WalletPayment" = new class, no change to existing code
```

## L – Liskov Substitution Principle

Objects of a **child class must work anywhere the parent works**, without breaking behaviour.

```csharp
// ❌ Classic violation: Square : Rectangle – setting Width also changes Height, breaks callers' expectations.
// ❌ Penguin : Bird where Bird has Fly() -> Penguin.Fly() throws.
// ✅ Split abstractions:
public abstract class Bird { }
public interface IFlyingBird { void Fly(); }
public class Sparrow : Bird, IFlyingBird { public void Fly() { } }
public class Penguin : Bird { }
```

## I – Interface Segregation Principle

Clients should not be forced to depend on methods they don't use. Prefer **many small interfaces** over one fat one.

```csharp
// ❌ interface IMachine { void Print(); void Scan(); void Fax(); }  -> SimplePrinter must fake Scan/Fax
// ✅
public interface IPrinter { void Print(); }
public interface IScanner { void Scan(); }
public class SimplePrinter : IPrinter { public void Print() { } }
public class OfficeMachine : IPrinter, IScanner { public void Print() { } public void Scan() { } }
```

## D – Dependency Inversion Principle

High-level modules should depend on **abstractions (interfaces)**, not concrete classes. In .NET we do this with **Dependency Injection**.

```mermaid
flowchart TB
    subgraph Bad["Without DIP"]
        OS1[OrderService] --> SQL1[SqlOrderRepository]
    end
    subgraph Good["With DIP"]
        OS2[OrderService] --> IR[[IOrderRepository]]
        SQL2[SqlOrderRepository] -.implements.-> IR
        MONGO[MongoOrderRepository] -.implements.-> IR
        FAKE[FakeRepo for tests] -.implements.-> IR
    end
```

```csharp
public class OrderService(IOrderRepository repo) { /* uses repo, doesn't know SQL or Mongo */ }
builder.Services.AddScoped<IOrderRepository, SqlOrderRepository>();   // swap in one line
```

## ✏️ Correction / Be careful

- **Dependency Inversion ≠ Dependency Injection.** DIP is the **principle** (depend on abstractions); DI is a **technique** to supply those dependencies. IoC containers are a tool for DI.
- Don't over-apply SOLID – an interface for every single class with one implementation can add noise. Use it where change is likely.
- SOLID is about **code design (LLD)**; it is often mentioned with system design, but it is not about servers and databases. (Similar ideas at architecture level: single responsibility per microservice, depending on contracts.)

## ❓ Scenario questions (practice)

**Q1. Every time marketing adds a new discount type, you edit a 500-line `switch` in `PriceCalculator`. Which principle is broken and fix?**
<details><summary>Show answer</summary>

Open/Closed (and SRP). Use a strategy pattern: `IDiscountRule` implementations, registered in DI, applied in a loop.
</details>

**Q2. Unit tests for `OrderService` need a real SQL Server. Which principle helps?**
<details><summary>Show answer</summary>

Dependency Inversion: depend on `IOrderRepository`, inject a fake/mock in tests.
</details>
