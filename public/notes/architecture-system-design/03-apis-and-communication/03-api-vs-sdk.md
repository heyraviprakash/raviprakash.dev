---
title: "API vs SDK"
summary: "An API is the door to a service; an SDK is the toolbox that makes the door easy to use. The difference, with .NET examples."
date: "2026-12-19"
tags: ["system-design", "api", "sdk", "dotnet"]
---

## Simple idea

- **API** = the **contract / door** to talk to a service (endpoints, request, response).
- **SDK (Software Development Kit)** = a **toolbox** for a language or platform: ready-made libraries (that usually call the API for you), docs, samples, tools, sometimes emulators/debuggers.

An SDK usually **contains** API wrappers. API is the "what"; SDK is "tools to use it easily".

## Diagram

```mermaid
flowchart LR
    subgraph SDK["SDK (e.g. Stripe .NET SDK)"]
        L[Client library classes]
        A[Auth + retries + serialization]
        D[Docs, samples, tools]
    end
    App[Your .NET app] --> L
    L --> A
    A -->|HTTPS calls| API[(Stripe REST API)]
    App2[Your app without SDK] -->|raw HttpClient + JSON| API
```

## Comparison

| Point | API | SDK |
|------|-----|-----|
| What | Interface / contract | Kit of tools + libraries |
| Language | Language-neutral (HTTP+JSON) | Built for one language/platform (.NET, Java, Android, iOS) |
| Size | Just endpoints | Libraries, docs, samples, tools |
| Effort for dev | More (build requests, handle errors, retries) | Less (call methods) |
| Example | `POST https://api.stripe.com/v1/charges` | `new ChargeService().CreateAsync(options)` |

## .NET example – same thing, API vs SDK

```csharp
// Using the raw API
var http = new HttpClient();
http.DefaultRequestHeaders.Authorization = new("Bearer", secretKey);
var res = await http.PostAsync("https://api.stripe.com/v1/customers",
    new FormUrlEncodedContent(new Dictionary<string,string>{ ["email"]="a@b.com" }));

// Using the SDK (Stripe.net)
StripeConfiguration.ApiKey = secretKey;
var customer = await new CustomerService().CreateAsync(new CustomerCreateOptions { Email = "a@b.com" });
```

Other SDK examples: .NET SDK (compiler + runtime + CLI), Android SDK, AWS SDK, Firebase SDK, Azure SDK.

## ✏️ Correction / Be careful

- Saying "SDK vs API – choose one" is a little misleading. They work **together**; an SDK almost always uses an API inside.
- Some SDKs are **not** for remote APIs at all – e.g. the **.NET SDK** is the toolchain to build .NET apps.
- SDK adds a **dependency** – version updates, package size. For one or two simple calls, raw API may be fine.

## ❓ Scenario questions (practice)

**Q1. You need to upload files to AWS S3 with multipart upload, retries and signing. API or SDK?**
<details><summary>Show answer</summary>

SDK (AWSSDK.S3). Request signing (SigV4), multipart and retries are complex to write by hand.
</details>

**Q2. You build a public payment API. What do you give to developers?**
<details><summary>Show answer</summary>

Good API docs (OpenAPI/Swagger) **and** SDKs for popular languages, plus sandbox keys and samples. This makes adoption much easier.
</details>
