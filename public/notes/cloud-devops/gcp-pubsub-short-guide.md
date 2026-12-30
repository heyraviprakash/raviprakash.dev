---
title: "Google Cloud Pub/Sub: How It Works, Common Challenges and Fixes"
summary: "A short, practical guide to Pub/Sub: the core flow, seven common problems, and how to fix each one."
date: "2026-12-20"
readTime: 7
topic: "cloud-devops"
tags: ["gcp", "pubsub", "messaging", "architecture", "dotnet"]
---

## Simple idea

- **Pub/Sub** = a **message box between services**. One app sends a message, and others pick it up when they are ready.
- **Topic** = where messages are sent. **Subscription** = where one service reads its own copy.

So: the sender doesn't wait, and it doesn't need to know who is listening.

Sending a message with Pub/Sub is easy. Handling duplicates, failures and ordering is where most teams struggle. This guide covers how Pub/Sub works, then the seven common challenges and their fixes.

## How Pub/Sub works

```mermaid
flowchart LR
    P["Orders API (publisher)"] --> T["Topic: orders"]
    T --> S1["billing-sub"] --> B["Billing service"]
    T --> S2["email-sub"] --> E["Email service"]
```

- **Topic:** where the publisher sends messages.
- **Subscription:** a mailbox attached to a topic. Each one gets its own copy of every message.
- **Subscriber:** the app that reads from a subscription.

Different services need **different subscriptions**. Pods of the same service share **one subscription**, and Pub/Sub divides the messages between them.

### What happens to one message

1. The publisher sends a message, and Pub/Sub stores it.
2. Pub/Sub delivers it to the subscriber and starts a timer, the **ack deadline**.
3. The subscriber does its work, then replies:
   - **Ack:** "Done, don't send it again."
   - **Nack:** "Failed, send it again."
   - **No reply before the deadline:** Pub/Sub assumes that it failed and sends it again.

### Delivery types

You choose one type for each subscription, so one topic can use several at once.

| Type | How it works | Use it for |
| --- | --- | --- |
| **StreamingPull** | Your app keeps a connection open, and Pub/Sub streams messages to it. The .NET `SubscriberClient` uses this | Always-running workers on GKE or VMs, high volume, low latency |
| **Unary Pull** | Your app asks for a batch, gets it, and the request ends | Scheduled jobs, admin tools, strict control over batch size |
| **Push** | Pub/Sub sends an HTTPS request to your URL. A success status such as 204 is the ack | Cloud Run, webhooks, light or bursty traffic |
| **Export to BigQuery** | Pub/Sub writes messages directly to a table | Analytics |
| **Export to Cloud Storage** | Pub/Sub writes messages to files in a bucket, in batches | Archiving, data lakes |
| **Export to Bigtable** (Preview) | Pub/Sub writes messages directly to a table | Fast lookups by key, time-series data |

**How to choose:**

1. Do you only need to store the messages, with no business logic? Use **Export**. There's no consumer to write or run.
2. Do you want to run on Cloud Run and scale to zero? Use **Push**.
3. Do you have a worker that's always running? Use **StreamingPull**. This is the usual choice on GKE.
4. Do you have a job that runs now and then? Use **Unary Pull**.

### Delivery guarantees

The delivery type is *how* a message reaches you. The guarantee is *what Pub/Sub promises* about it.

| Guarantee | What it means | Works with |
| --- | --- | --- |
| **At-least-once** (default) | Every message arrives, sometimes more than once | All types |
| **Exactly-once** (optional) | No redelivery after a successful ack, within one region | StreamingPull and Unary Pull only |
| **Ordered** (optional) | Messages with the same ordering key arrive in the order they were published | Turned on when you create the subscription |

### Basic .NET code

```csharp
// Publish
var message = new PubsubMessage
{
    Data = ByteString.CopyFromUtf8(json),
    Attributes = { ["eventId"] = eventId, ["eventType"] = "OrderPaid" }
};
await publisher.PublishAsync(message);

// Subscribe
await subscriber.StartAsync(async (msg, ct) =>
{
    try
    {
        await ProcessAsync(msg, ct);
        return SubscriberClient.Reply.Ack;    // only after the work is saved
    }
    catch (Exception)
    {
        return SubscriberClient.Reply.Nack;   // Pub/Sub will send it again
    }
});
```

Create one `PublisherClient` and reuse it for the whole app.

## Common challenges and fixes

### 1. The same message arrives twice

**Why:** Pub/Sub delivers *at least once*. If your app saves its work but crashes before the ack, Pub/Sub sends the message again. A customer could be billed twice.

**Fix:** remember which events you've processed. Do this in **one database transaction**:

```sql
INSERT INTO processed_events (consumer_name, event_id)
VALUES ('billing', 'evt-001')
ON CONFLICT DO NOTHING;

-- 0 rows inserted: duplicate. Skip the work and ack.
-- 1 row inserted:  new event. Do the work, commit, then ack.
```

This needs a primary key on `(consumer_name, event_id)`. Use your own event ID, because Pub/Sub gives a new message ID each time you publish.

> Exactly-once delivery reduces duplicates, but you still need this. The app can still crash between the commit and the ack.

### 2. The event is never published

**Why:** you save the order, then the app crashes before `PublishAsync`. The order exists, but no other service knows about it.

**Fix:** use the **outbox pattern**.

1. Save the order and its event (in an `outbox_events` table) in the same transaction.
2. A background job reads the unsent events and publishes them.
3. It marks each event as sent after Pub/Sub confirms.

### 3. Messages arrive in the wrong order

**Why:** Pub/Sub doesn't guarantee order by default. `Shipped` can be processed before `Paid`.

**Fix:** choose one:

- **Only the latest state matters:** put a version number in each event and ignore old ones (`WHERE version < @incomingVersion`). This is simpler and faster.
- **Every step must run in sequence:** use an **ordering key** such as the order ID. Turn ordering on in both the publisher and the subscription.

Ordering keys have a cost: if one message fails, later messages with the same key wait behind it. Never use one key for all messages.

### 4. A bad message is retried again and again

**Why:** a message with invalid data or a bug will never succeed, so Pub/Sub keeps sending it.

**Fix:** set a retry delay and a **dead-letter topic (DLT)**. After about 5 failed attempts, Pub/Sub moves the message there.

```bash
gcloud pubsub subscriptions create billing-sub \
  --topic=orders \
  --ack-deadline=60 \
  --min-retry-delay=10s --max-retry-delay=600s \
  --dead-letter-topic=orders-dlt \
  --max-delivery-attempts=5
```

Two things people forget:

- **Give the DLT its own subscription.** Without one, the moved messages are lost.
- **Give Pub/Sub's service account permission:** publisher on the DLT and subscriber on the main subscription. Without it, messages are never moved.

### 5. Slow processing causes redelivery

**Why:** the work takes longer than the ack deadline (10 seconds by default), so Pub/Sub thinks it failed.

**Fix:** with pull, the .NET `SubscriberClient` extends the deadline automatically while your handler runs. With push, set a longer deadline (600 seconds at most), or save the work and process it in the background.

### 6. A traffic spike overloads the database

**Why:** by default, the .NET client processes up to 1,000 messages at once. That can use up every database connection.

**Fix:** limit how many run at the same time:

```csharp
Settings = new SubscriberClient.Settings
{
    FlowControlSettings = new FlowControlSettings(
        maxOutstandingElementCount: 25,
        maxOutstandingByteCount: 10 * 1024 * 1024)
}
```

The limit applies to each pod, so 10 pods can process 250 messages at once.

### 7. The consumer falls behind and nobody notices

**Why:** messages wait quietly in the subscription. By default, they're deleted after 7 days.

**Fix:** set alerts on these metrics:

| Metric | Alert when |
| --- | --- |
| `oldest_unacked_message_age_by_region` | The oldest message has waited too long, such as 10 minutes |
| `num_unacked_messages_by_region` | The backlog keeps growing |
| `dead_letter_message_count` | It's above 0 |

If you only set one alert, choose the first.

## Quick summary

| Challenge | Fix |
| --- | --- |
| Duplicate messages | `processed_events` table, in the same transaction |
| Lost events | Outbox pattern |
| Wrong order | Version number or ordering key |
| Endless retries | Retry delay and dead-letter topic |
| Slow processing | Extend the ack deadline |
| Overloaded database | Flow control |
| Hidden backlog | Alert on oldest message age |

**The one rule to remember:** save your work first, ack second, and always expect the same message again.
