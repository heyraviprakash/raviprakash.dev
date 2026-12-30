---
title: "Load Balancer"
summary: "How a load balancer spreads traffic across servers, checks their health, and picks one, with the common algorithms compared."
date: "2026-12-19"
tags: ["system-design", "load-balancer", "scaling", "availability"]
---

## Simple idea

A **load balancer (LB)** sits in front of many servers and **spreads incoming requests** among them, so no single server is overloaded and if one dies, traffic goes to the others.

## Why we need it

- **Scalability** – add more servers behind it (horizontal scaling).
- **High availability** – health checks remove dead servers.
- **One entry point** – clients only know the LB address.
- Extra jobs: **SSL termination**, compression, rate limiting, routing by URL.

## Diagram – LB with health checks

```mermaid
flowchart LR
    U1[User] --> LB{{Load Balancer}}
    U2[User] --> LB
    U3[User] --> LB
    LB -->|request| S1[Server 1 - healthy]
    LB -->|request| S2[Server 2 - healthy]
    LB -. no traffic .-> S3[Server 3 - DOWN]
    LB -. "health check GET /health every 10s" .-> S1
    LB -. health check .-> S2
    LB -. "health check fails" .-> S3
    style S3 fill:#fdd,stroke:#c00
```

## Algorithms

| Algorithm | How it works | Good for |
|-----------|--------------|----------|
| **Round Robin** | 1 → 2 → 3 → 1 … | Servers of same size, similar requests |
| **Weighted Round Robin** | Bigger server gets more turns (e.g. 3:1) | Servers of different sizes |
| **Least Connections** | Send to server with fewest open connections | Long requests, WebSockets |
| **Least Response Time** | Fastest + fewest connections | Mixed latency |
| **IP Hash** | `hash(client IP) % N` → same user, same server | Sticky behaviour without cookies |
| **Consistent Hashing** | Servers on a ring; adding/removing one moves few keys | Caches, sharded data |
| **Random** | Random pick | Simple, large fleets |

## Diagram – Round robin vs Least connections

```mermaid
flowchart TB
    subgraph RR["Round Robin"]
        R0[Requests 1,2,3,4,5,6] --> RA["S1: req 1, 4"]
        R0 --> RB["S2: req 2, 5"]
        R0 --> RC["S3: req 3, 6"]
    end
    subgraph LC["Least Connections"]
        L0[New request] --> LA["S1: 12 open"]
        L0 ==>|chosen| LB2["S2: 3 open"]
        L0 --> LCc["S3: 9 open"]
    end
```

## Types

- **Layer 4 (Transport) LB** – looks only at IP + port (TCP/UDP). Very fast. Example: AWS NLB.
- **Layer 7 (Application) LB** – reads HTTP: URL, headers, cookies. Can route `/api/*` to API servers and `/images/*` to image servers. Example: AWS ALB, Nginx, Azure Application Gateway, YARP (.NET).
- **Hardware vs software** – F5 boxes vs Nginx/HAProxy/Envoy/cloud LBs.
- **Global (GSLB / DNS-based)** – sends users to the nearest region (AWS Route 53, Azure Front Door, Cloudflare).

## The LB itself must not be a single point of failure

Run **two LBs** (active-passive with a floating/virtual IP, or active-active). Cloud LBs are already managed and redundant.

## .NET example – YARP reverse proxy as a load balancer

```jsonc
// appsettings.json
"ReverseProxy": {
  "Routes":   { "api": { "ClusterId": "apiCluster", "Match": { "Path": "/api/{**rest}" } } },
  "Clusters": { "apiCluster": {
      "LoadBalancingPolicy": "LeastRequests",
      "HealthCheck": { "Active": { "Enabled": true, "Interval": "00:00:10", "Path": "/health" } },
      "Destinations": { "s1": { "Address": "http://10.0.0.11:5000" },
                        "s2": { "Address": "http://10.0.0.12:5000" } } } }
}
```
```csharp
builder.Services.AddReverseProxy().LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));
app.MapReverseProxy();
```

## ✏️ Correction / Be careful

- A **load balancer is a type of reverse proxy**, but not every reverse proxy balances load.
- **Sticky sessions** are a workaround, not a best practice. Prefer stateless servers.
- **IP hash** breaks when many users share one IP (office NAT, mobile carriers) → uneven load.
- Health check should test real dependencies lightly (e.g. DB ping), but not so heavy that the check itself causes load.

## ❓ Scenario questions (practice)

**Q1. Your chat app uses WebSockets. Which algorithm?**
<details><summary>Show answer</summary>

**Least connections**. WebSocket connections stay open a long time, so counting open connections balances better than round robin.
</details>

**Q2. One server is twice as powerful as the others. What do you change?**
<details><summary>Show answer</summary>

Use **weighted** round robin / weighted least connections, give it weight 2.
</details>

**Q3. You need `/video/*` to go to a GPU cluster and everything else to normal servers. L4 or L7?**
<details><summary>Show answer</summary>

**L7**, because routing depends on the URL path, which only an HTTP-aware LB can read.
</details>
