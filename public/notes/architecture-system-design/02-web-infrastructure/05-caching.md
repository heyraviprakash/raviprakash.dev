---
title: "Caching"
summary: "Where caches live, how cache-aside works, and how to handle expiry, eviction and the usual caching problems."
date: "2026-12-19"
tags: ["system-design", "caching", "redis", "performance"]
---

## Simple idea

A **cache** stores a copy of data in a **faster place** so next time we don't do the slow work again (DB query, API call, calculation). Memory (RAM) is ~100x faster than disk/DB round trips.

- **Cache hit** – data found in cache. 
- **Cache miss** – not found → get from DB → (usually) store in cache.
- **Hit ratio** = hits / total requests. Higher is better.

## Where can we cache? (layers)

```mermaid
flowchart TB
    B["Browser cache<br/>(HTTP headers)"] --> CDN["CDN cache<br/>(edge)"] --> LB["Reverse proxy cache<br/>(Nginx)"] --> APP["App cache<br/>in-memory / Redis"] --> DB[("Database<br/>buffer pool / query cache")]
```

## Caching strategies (read)

### Cache-aside (lazy loading) – most common

App checks cache → on miss reads DB → writes into cache.

```mermaid
sequenceDiagram
    participant A as App
    participant C as Redis
    participant D as Database
    A->>C: GET product:42
    alt HIT
        C-->>A: product data
    else MISS
        C-->>A: null
        A->>D: SELECT * FROM products WHERE id=42
        D-->>A: row
        A->>C: SET product:42 (TTL 10 min)
    end
```

- **Read-through** – the cache library itself loads from DB on miss (app only talks to cache).
- Write strategies (write-through, write-back, write-around) are in [Module 05 – Write Through vs Write Back](/notes/write-through-vs-write-back).

## Eviction policies (cache is full – what to remove?)

| Policy | Removes | Note |
|-------|---------|------|
| **LRU** – Least Recently Used | Item not used for the longest time | Most common default |
| **LFU** – Least Frequently Used | Item used the fewest times | Good for stable "popular" data |
| **FIFO** | Oldest inserted item | Simple, often worse |
| **TTL** (expiry) | Item whose time is up | Not exactly eviction, but keeps data fresh |

## .NET example – cache-aside with IDistributedCache (Redis)

```csharp
public class ProductService(IDistributedCache cache, AppDb db)
{
    public async Task<Product?> GetAsync(int id)
    {
        string key = $"product:{id}";
        var cached = await cache.GetStringAsync(key);
        if (cached is not null) return JsonSerializer.Deserialize<Product>(cached);     // HIT

        var p = await db.Products.FindAsync(id);                                        // MISS
        if (p is not null)
            await cache.SetStringAsync(key, JsonSerializer.Serialize(p),
                new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10) });
        return p;
    }

    public async Task UpdateAsync(Product p)
    {
        db.Update(p); await db.SaveChangesAsync();
        await cache.RemoveAsync($"product:{p.Id}");   // invalidate, don't leave stale data
    }
}
```
(.NET 9+ also has `HybridCache`, which adds in-memory L1 + Redis L2 and stampede protection.)

## Common problems

- **Stale data** – DB changed but cache has old value → use TTL + delete key on update.
- **Cache stampede / thundering herd** – a hot key expires, 10,000 requests all hit the DB at once → use a lock/single-flight, early refresh, or random TTL jitter.
- **Cache penetration** – requests for keys that don't exist always miss → cache "null" for a short time, or use a Bloom filter.
- **Cache avalanche** – many keys expire at the same time → add random jitter to TTLs.

## ✏️ Correction / Be careful

- "Cache everything" is wrong. Cache data that is **read often and changes rarely**. Caching fast-changing data gives bugs (stale reads).
- **"There are only two hard things in computer science: cache invalidation and naming things."** Always plan **how and when** cache entries become invalid.
- In-memory cache (`IMemoryCache`) is per server; with many servers each has its own copy → use **distributed cache (Redis)** when consistency across servers matters.

## ❓ Scenario questions (practice)

**Q1. A product price was updated but users see the old price for 10 minutes. Why? Fix?**
<details><summary>Show answer</summary>

Cache-aside with 10-min TTL and no invalidation on update. Fix: delete (or update) the cache key when the price changes; keep a TTL as safety.
</details>

**Q2. Homepage key expires and the DB crashes every hour at the same minute. What is happening?**
<details><summary>Show answer</summary>

Cache stampede. Use a lock so only one request rebuilds the key, refresh before expiry, or add TTL jitter.
</details>
