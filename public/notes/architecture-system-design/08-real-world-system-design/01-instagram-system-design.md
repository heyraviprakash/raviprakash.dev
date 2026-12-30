---
title: "Instagram System Design"
summary: "Designing a photo-sharing app: requirements, high-level design, and how the news feed is built for millions of users."
date: "2026-12-19"
tags: ["system-design", "case-study", "feed", "scaling"]
---

## Simple idea

- Instagram = **store photos**, **follow people**, and **show a feed** of their posts.
- Storing photos is the easy part: **object storage + CDN**.
- The hard part is the **feed**: building it fast for millions of users, even when a celebrity posts.

## 1. Requirements

**Functional**
- Upload photos/videos with caption.
- Follow / unfollow users.
- **News feed** (posts from people you follow).
- Like, comment. Search users/hashtags. Notifications.

**Non-functional**
- Very **read-heavy** (reads ≫ writes, ~100:1).
- Feed load fast (< 200–300 ms), high availability (AP is fine: a slightly late like count is OK).
- Media must never be lost (durable storage).

## 2. Rough estimates (back-of-the-envelope)

- 500M daily active users; 100M new posts/day → ~1,200 posts/sec avg (peaks higher).
- 2 MB avg media → 100M × 2 MB = **~200 TB/day** of new media → object storage + CDN is a must.

## 3. High-level design

```mermaid
flowchart TB
    App[Mobile / Web client] --> CDN[CDN - images and videos]
    App --> LB[Load Balancer / API Gateway]
    LB --> UP[Upload Service]
    LB --> FS[Feed Service]
    LB --> PS[Post Service]
    LB --> US[User / Follow Service]
    LB --> SS[Search Service]
    UP -->|"1 pre-signed URL"| App
    App -->|"2 upload media directly"| OBJ[("Object Storage<br/>S3 / Blob")]
    OBJ --> MP["Media processing<br/>resize, transcode, thumbnails"]
    MP --> CDN
    PS --> PDB[("Posts DB<br/>Cassandra / sharded SQL")]
    US --> GDB[("Follow graph DB")]
    PS -->|PostCreated| MQ[[Kafka]]
    MQ --> FO[Fan-out workers]
    FO --> FC[("Feed cache<br/>Redis: feed:userId list")]
    MQ --> NS[Notification Service]
    MQ --> IDX[(Search index - Elasticsearch)]
    FS --> FC
    SS --> IDX
```

## 4. The key problem: building the feed

### Fan-out on write (push model)

When a user posts, write the post ID into **each follower's feed list** in Redis. Reading the feed is then **instant**.
- Problem: a celebrity with 300M followers → 300M writes per post (**celebrity / hot user problem**).

### Fan-out on read (pull model)

At read time, fetch recent posts from everyone you follow and merge. No write cost, but **slow reads**.

### Hybrid (what big systems do)

- Normal users → **push** into followers' feeds.
- Celebrities → **pull** at read time and merge into the pushed feed.

```mermaid
flowchart LR
    subgraph Push["Normal user posts - fan-out on WRITE"]
        N[Ravi posts] --> W[Fan-out worker]
        W --> F1["feed:follower1"]
        W --> F2["feed:follower2"]
        W --> F3["feed:follower3"]
    end
    subgraph Pull["Celebrity posts - fan-out on READ"]
        CEL[Celebrity posts] --> CP[(Celebrity posts store)]
        R[User opens feed] --> M{Merge}
        F1 --> M
        CP --> M
        M --> OUT[Ranked feed]
    end
```

## 5. Data model (simplified)

- `users(user_id, name, bio, ...)` – SQL.
- `follows(follower_id, followee_id, created_at)` – sharded by follower_id (and a reverse table by followee).
- `posts(post_id, user_id, media_url, caption, created_at)` – Cassandra partitioned by user_id.
- `likes` counters – Redis counters (write-back) + async persistence.
- Post IDs: **Snowflake-style** time-sortable IDs.

## 6. Other points

- **Media upload** via **pre-signed URLs** directly to object storage (API servers don't carry big files).
- **Ranking** – feed is not purely chronological; an ML ranking service scores posts.
- **Pagination** with cursors (last seen post ID), not page numbers.

## ✏️ Correction / Be careful

- Fan-out-on-write alone is a common interview mistake – always mention the **celebrity problem** and the hybrid approach.
- Don't store images in the database. Store in **object storage**, keep the URL in DB, serve via **CDN**.

## ❓ Scenario questions (practice)

**Q1. A celebrity with 200M followers posts and the system lags for an hour. Why and fix?**
<details><summary>Show answer</summary>

Fan-out-on-write tried to push 200M feed entries. Use hybrid: don't fan out celebrity posts; merge them at read time.
</details>

**Q2. Upload API servers run out of memory during peak photo uploads. Fix?**
<details><summary>Show answer</summary>

Use pre-signed URLs so clients upload directly to S3/Blob storage; process media asynchronously via events.
</details>
