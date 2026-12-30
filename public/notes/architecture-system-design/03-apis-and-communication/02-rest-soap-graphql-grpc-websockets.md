---
title: "REST, SOAP, GraphQL, gRPC & WebSockets"
summary: "Five ways for clients and services to talk, how each one works, and how to choose between them."
date: "2026-12-19"
tags: ["system-design", "api", "rest", "graphql", "grpc", "websockets"]
---

## Simple idea

- **REST, SOAP, GraphQL, gRPC** = four ways to **ask another program for data or actions**.
- **WebSocket** = an **always-open connection** where both sides can send at any time.

So: there is no single best one. Choose by **who is calling** (browser, mobile app, another service) and **what they need** (simple, exact fields, very fast, real-time).

## Quick picture

```mermaid
flowchart LR
    C[Client app] --> REST["REST<br/>many endpoints: GET /users/1, GET /users/1/posts<br/>JSON over HTTP"]
    C --> GQL["GraphQL<br/>one endpoint: POST /graphql<br/>client asks for exact fields"]
    C --> GRPC["gRPC<br/>call UserService.GetUser(id=1)<br/>binary Protobuf over HTTP/2"]
    C --> SOAP["SOAP<br/>XML envelope + WSDL contract<br/>strict, enterprise / legacy"]
    C <--> WS["WebSocket<br/>always-open two-way connection<br/>server can push anytime"]
```

## 1. REST (Representational State Transfer)

- An **architectural style**, not a protocol. Uses HTTP verbs on **resources** (`/users/1`).
- **Stateless**: each request carries everything needed (token etc.).
- Usually JSON. Easy, cacheable (HTTP caching), most popular for public APIs.
- Problems: **over-fetching** (get more fields than needed) and **under-fetching** (need many calls, e.g. user + posts + comments).

## 2. SOAP (Simple Object Access Protocol)

- A strict **protocol** using **XML** messages in an envelope. Contract in **WSDL**.
- Built-in standards: WS-Security, WS-ReliableMessaging, transactions.
- Heavy and verbose. Still used in **banking, telecom, government, legacy enterprise** systems.

## 3. GraphQL

- **One endpoint** (`/graphql`). Client sends a **query** describing exactly what fields it wants.
- Solves over/under-fetching. Great for mobile and complex UIs.
- Has **queries** (read), **mutations** (write), **subscriptions** (real-time).
- Problems: harder HTTP caching, N+1 query problem on server (use DataLoader), need query depth/cost limits.

## 4. gRPC

- Made by Google. **Remote Procedure Call**: you call `GetUser()` as if it were a local function.
- Uses **Protocol Buffers** (binary, small, fast) and **HTTP/2** (multiplexing, streaming).
- Supports **4 types**: unary, server streaming, client streaming, bidirectional streaming.
- Best for **service-to-service** (microservices). Limited direct browser support (needs gRPC-Web).

```proto
service UserService { rpc GetUser (UserRequest) returns (UserReply); }
message UserRequest { int32 id = 1; }
message UserReply  { int32 id = 1; string name = 2; }
```
```csharp
// ASP.NET Core gRPC service
public class UserSvc : UserService.UserServiceBase {
    public override Task<UserReply> GetUser(UserRequest r, ServerCallContext ctx)
        => Task.FromResult(new UserReply { Id = r.Id, Name = "Ravi" });
}
```

## 5. WebSockets

- Starts as HTTP, then **upgrades** to a **persistent, full-duplex** TCP connection.
- Server can **push** data any time. Low overhead per message.
- Use for chat, live scores, multiplayer games, trading dashboards, collaborative editing.
- In .NET, **SignalR** uses WebSockets (falls back to SSE/long-polling).

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Server
    Note over C,S: Short polling - wasteful
    C->>S: Any new message?
    S-->>C: No
    C->>S: Any new message?
    S-->>C: Yes, here it is
    Note over C,S: WebSocket - one connection, push
    C->>S: HTTP GET Upgrade: websocket
    S-->>C: 101 Switching Protocols
    S--)C: new message
    C--)S: reply
    S--)C: new message
```

## Comparison table

| | REST | SOAP | GraphQL | gRPC | WebSocket |
|-|------|------|---------|------|-----------|
| Data format | JSON (any) | XML only | JSON | Protobuf (binary) | Any (text/binary) |
| Transport | HTTP/1.1+ | HTTP, SMTP… | HTTP | HTTP/2 | TCP (after HTTP upgrade) |
| Style | Resources | Operations | Query language | Function calls | Messages / events |
| Speed | Good | Slow | Good | **Fastest** | Very low latency |
| Real-time | No | No | Subscriptions | Streaming | **Yes** |
| Best for | Public APIs, CRUD | Legacy enterprise | Flexible UIs, mobile | Internal microservices | Chat, live updates |

## ✏️ Correction / Be careful

- **WebSocket is not an "API style" like REST**; it is a **communication protocol**. You still design your own message format on top of it.
- REST is **not** "JSON over HTTP" by definition; it is a set of constraints (stateless, resources, uniform interface, cacheable…). Most "REST APIs" are really "HTTP JSON APIs".
- **SSE (Server-Sent Events)** is a simpler choice when only the server needs to push (notifications, live feed). WebSocket is needed when both sides send often.
- gRPC **can** be used from browsers via gRPC-Web + proxy, but it is not natural there.

## ❓ Scenario questions (practice)

**Q1. Mobile app home screen needs user, 5 latest orders and recommendations – 3 REST calls on slow 3G. Better option?**
<details><summary>Show answer</summary>

GraphQL (one query with exactly the needed fields) or a BFF (Backend-for-Frontend) endpoint that combines the calls server-side.
</details>

**Q2. 40 internal microservices call each other thousands of times per second. Which style?**
<details><summary>Show answer</summary>

gRPC: binary Protobuf, HTTP/2 multiplexing, strong contracts with code generation.
</details>

**Q3. Cricket live score page for 10 million viewers, only server sends updates. WebSocket or SSE?**
<details><summary>Show answer</summary>

SSE is enough (one-way, simple, works over normal HTTP, auto-reconnect). WebSocket also works but is more than needed.
</details>
