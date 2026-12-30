---
title: "Message Queues"
summary: "How queues and pub/sub let services work without waiting for each other, and how to handle retries, duplicates and failures."
date: "2026-12-19"
tags: ["system-design", "distributed-systems", "queues", "event-driven"]
---

## Simple idea

A **message queue** is a buffer between services. A **producer** puts a message in; a **consumer** takes it out later and processes it. The producer **doesn't wait** for the work to finish → **asynchronous** communication.

Examples: **RabbitMQ, Apache Kafka, Azure Service Bus, AWS SQS/SNS, Google Pub/Sub, Redis Streams**.

## Diagram – point-to-point queue

```mermaid
flowchart LR
    P1[Order Service<br/>producer] -->|OrderPlaced| Q[["Queue<br/>msg msg msg msg"]]
    P2[Web API<br/>producer] --> Q
    Q --> C1[Worker 1<br/>consumer]
    Q --> C2[Worker 2<br/>consumer]
    Q -. after N failures .-> DLQ[[Dead Letter Queue]]
```

## Diagram – Pub/Sub (one event, many subscribers)

```mermaid
flowchart LR
    O[Order Service] -->|publish OrderPlaced| T{{Topic / Exchange}}
    T --> S1[Email Service]
    T --> S2[Inventory Service]
    T --> S3[Analytics Service]
    T --> S4[Invoice Service]
```

## Why use a queue?

- **Decoupling** – producer doesn't need to know consumers.
- **Async / faster response** – user gets "Order placed" immediately; email is sent later.
- **Load leveling** – traffic spikes wait in the queue instead of crashing the service.
- **Reliability** – if a consumer is down, messages wait; **retries** and **dead-letter queues (DLQ)**.
- **Scaling** – add more consumers to process faster (competing consumers).

## Queue vs Pub/Sub vs Kafka (log)

| | Queue (RabbitMQ, SQS, Service Bus queue) | Pub/Sub topic (SNS, Service Bus topic) | Kafka (distributed log) |
|-|------|------|------|
| Each message goes to | **One** consumer | **All** subscribers | All **consumer groups**; one consumer per partition within a group |
| After reading | Deleted | Deleted per subscription | **Kept** (retention), can **replay** |
| Ordering | Mostly FIFO | Per subscription | **Per partition** |
| Good for | Task/job processing | Fan-out events | Event streaming, very high throughput, event sourcing |

## Delivery guarantees

- **At most once** – may lose messages, never duplicates.
- **At least once** – never lose, may **duplicate** (most common) → consumers must be **idempotent**.
- **Exactly once** – very hard; Kafka gives it inside Kafka with transactions; end-to-end you usually do at-least-once + idempotency.

## .NET example – Azure Service Bus

```csharp
await using var client = new ServiceBusClient(connStr);
// producer
var sender = client.CreateSender("orders");
await sender.SendMessageAsync(new ServiceBusMessage(JsonSerializer.Serialize(order)) { MessageId = order.Id.ToString() });

// consumer
var processor = client.CreateProcessor("orders", new ServiceBusProcessorOptions { MaxConcurrentCalls = 10 });
processor.ProcessMessageAsync += async args => {
    var o = JsonSerializer.Deserialize<Order>(args.Message.Body)!;
    await SendEmailAsync(o);                    // must be idempotent
    await args.CompleteMessageAsync(args.Message);
};
processor.ProcessErrorAsync += e => { Console.WriteLine(e.Exception); return Task.CompletedTask; };
await processor.StartProcessingAsync();
```
(Libraries like **MassTransit** / **Wolverine** / **NServiceBus** add retries, outbox, sagas on top.)

## ✏️ Correction / Be careful

- **Kafka is not exactly a "queue"**; it's a distributed **commit log**. Messages stay after being read.
- "Queues guarantee order" – only within one queue/partition and only with one consumer (or sessions). Multiple consumers can process out of order.
- The **dual-write problem**: saving to DB and publishing to the queue are two steps; one can fail. Use the **Transactional Outbox** pattern.

## ❓ Scenario questions (practice)

**Q1. Flash sale: 50,000 orders per minute, payment gateway allows 5,000/min. What do you do?**
<details><summary>Show answer</summary>

Put orders in a queue; consumers call the gateway at its allowed rate. Users see "order received, processing". This is load leveling.
</details>

**Q2. Users get the same email twice sometimes. Why?**
<details><summary>Show answer</summary>

At-least-once delivery: the consumer sent the email but crashed before completing/acking the message, so it was delivered again. Make the handler idempotent (store processed message IDs).
</details>
