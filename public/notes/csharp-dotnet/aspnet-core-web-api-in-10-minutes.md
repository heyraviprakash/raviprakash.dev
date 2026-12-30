---
title: "ASP.NET Core Web API in 10 Minutes"
summary: "Build a clean, typed REST API with minimal endpoints, dependency injection, and proper validation — without drowning in boilerplate."
date: "2026-12-14"
readTime: 7
topic: "csharp-dotnet"
tags: ["csharp", "dotnet", "aspnet-core", "web-api"]
---

## Simple idea

- **Web API** = a program that **receives HTTP requests and returns JSON**.
- **Minimal API** = one line connects a **URL** to a **C# method**, with no controller class.
- **Dependency injection** = the framework **hands your method the services it needs**.

Modern ASP.NET Core removes almost all of the ceremony developers remember from older versions of .NET. You can go from an empty folder to a fast, well-structured JSON API in a single file — and still keep a clean path for growing into controllers or vertical slices later.

## 1. Scaffold the project

Start with the built-in CLI template. Minimal APIs are enabled by default in current .NET releases.

```bash
dotnet new webapi -n TaskBoard.Api
cd TaskBoard.Api
dotnet run
```

## 2. Register your services clearly

Dependency injection is built right into ASP.NET Core. Rather than instantiating repositories or database clients inside endpoints, register them on the builder so the framework manages lifetimes and makes testing straightforward.

```csharp
using Microsoft.AspNetCore.Http.HttpResults;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton<ITaskStore, InMemoryTaskStore>();
builder.Services.AddProblemDetails();

var app = builder.Build();
app.UseExceptionHandler();

var tasks = app.MapGroup("/api/tasks");

tasks.MapGet("/", (ITaskStore store) =>
    TypedResults.Ok(store.GetAll()));

tasks.MapGet("/{id:int}", Results<Ok<TaskItem>, NotFound> (int id, ITaskStore store) =>
    store.Find(id) is { } task
        ? TypedResults.Ok(task)
        : TypedResults.NotFound());

tasks.MapPost("/", Results<Created<TaskItem>, ValidationProblem> (
    CreateTaskRequest request,
    ITaskStore store) =>
{
    if (string.IsNullOrWhiteSpace(request.Title))
    {
        return TypedResults.ValidationProblem(new Dictionary<string, string[]>
        {
            ["title"] = ["Title is required."]
        });
    }

    var created = store.Add(request.Title.Trim());
    return TypedResults.Created($"/api/tasks/{created.Id}", created);
});

app.Run();

public record TaskItem(int Id, string Title, bool IsDone);
public record CreateTaskRequest(string Title);
```

## Why TypedResults matters

Using `Results<Ok<TaskItem>, NotFound>` instead of an untyped `IResult` gives you two practical wins:

- **Compile-time safety** — you cannot accidentally return an unexpected response shape without the compiler noticing.
- **Accurate OpenAPI specs** — documentation tools automatically know both the 200 and 404 contracts.

## Choosing the right service lifetime

One small habit prevents subtle bugs in production:

| Lifetime | Created | Common use |
| --- | --- | --- |
| Singleton | Once per app | Stateless caches, config wrappers |
| Scoped | Once per HTTP request | EF Core `DbContext`, request handlers |
| Transient | Every time requested | Lightweight stateless helpers |

> Never inject a **Scoped** service (like a database context) directly into a **Singleton**. ASP.NET Core checks this in Development mode and throws early so you catch it before deployment.

## Next practical step

Once your endpoints feel solid, swap `InMemoryTaskStore` for Entity Framework Core backed by PostgreSQL or SQL Server. Because your endpoints already depend on the `ITaskStore` interface, the HTTP layer barely needs to change.
