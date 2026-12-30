---
title: "Cloud SQL for Developers: 7 Common Problems and Fixes"
summary: "A short, practical guide to Cloud SQL: instances, connections, high availability, seven common problems, and how to fix each one."
date: "2026-12-23"
readTime: 8
topic: "cloud-devops"
tags: ["gcp", "cloud-sql", "postgresql", "architecture", "dotnet"]
---

## Simple idea

- **Cloud SQL** = a PostgreSQL, MySQL or SQL Server database that **Google runs for you**.
- **Google handles** the machine, patches, backups and failover.
- **You handle** the schema, queries, connections and access.

Creating a Cloud SQL database takes a few clicks. Running out of connections, surviving a failover and recovering lost data are the hard parts. This guide covers how Cloud SQL works, then the seven common challenges and their fixes.

The examples use PostgreSQL. The ideas are the same for SQL Server and MySQL, and the differences are pointed out.

## How Cloud SQL works

```mermaid
flowchart LR
    A["Orders API on GKE"] --> P["Primary (zone A)"]
    P -->|"synchronous copy"| S["Standby (zone B)"]
    P -->|"asynchronous copy"| R["Read replica"]
    REP["Reports"] --> R
```

- **Instance:** a managed database server. Google handles the machine, patches, backups and failover.
- **Primary:** the server that accepts writes.
- **Standby:** a hidden copy in another zone, used only if the primary fails. You can't read from it.
- **Read replica:** a read-only copy that you can query.

You still own the schema, indexes, queries, connections and access. "Managed" doesn't mean that slow queries fix themselves.

### What happens to one write

1. Your app takes a connection from its pool and sends the transaction.
2. The primary writes it to disk.
3. With high availability on, the write is also saved in the second zone **before** your app gets "committed".
4. Read replicas receive the change a little **later**.

### Availability types

| Setup | Protects against | Good to know |
| --- | --- | --- |
| **Zonal** | Nothing beyond a machine restart | One zone. Fine for dev and test |
| **Regional (HA)** | A zone failure | Automatic failover, about 60 seconds. Costs twice as much |
| **Read replica** | Heavy read traffic | Not a backup, and no automatic failover |
| **Cross-region replica** | A whole region failure | You promote it yourself |

**How to choose:** use **Zonal** for dev and **Regional** for production. Add read replicas only when reads are really the problem.

HA isn't a backup either. If someone deletes a table, it's deleted in both zones immediately.

### Editions

| Edition | Choose it when |
| --- | --- |
| **Enterprise** | Most apps. Planned maintenance usually takes under a minute |
| **Enterprise Plus** | You need higher performance, maintenance downtime under a second, or managed connection pooling |

Check the edition when you create an instance. For PostgreSQL 16 and later, the default is Enterprise Plus, which costs more.

### Ways to connect

First, choose the network path:

| Path | Use it for |
| --- | --- |
| **Private IP** | Production. The database isn't reachable from the internet |
| **Public IP** | Only when you can't use a private one |

Then choose how your app connects:

| Method | How it works | Use it for |
| --- | --- | --- |
| **Auth Proxy** | A small process next to your app. It encrypts traffic and checks IAM | GKE and local development. Google recommends it for GKE |
| **Direct** | Your app connects to the IP. You manage TLS yourself | The lowest latency on a private IP |
| **Language connector** | The proxy's features as a library | Java, Python, Go and Node.js. There isn't an official one for .NET |

The proxy doesn't create a network path. If the instance has only a private IP, the proxy must run somewhere that can reach that network.

### Basic .NET code

```csharp
// NuGet: Npgsql. The Auth Proxy is listening on localhost.
builder.Services.AddSingleton(NpgsqlDataSource.Create(
    "Host=127.0.0.1;Port=5432;Database=shop;Username=orders-api@my-project.iam;Maximum Pool Size=20"));

// Use it
await using var conn = await dataSource.OpenConnectionAsync(ct);
await using var cmd = new NpgsqlCommand("SELECT status FROM orders WHERE order_id = $1", conn);
cmd.Parameters.AddWithValue(orderId);
var status = (string?)await cmd.ExecuteScalarAsync(ct);
```

Create one `NpgsqlDataSource` for the whole app, and return every connection quickly with `await using`. There's no password here, because challenge 4 replaces it with IAM.

## Common challenges and fixes

### 1. "Too many connections"

**Why:** every pod has its own pool. Npgsql allows 100 connections per pool by default, so 10 pods can ask for 1,000. The instance's limit depends on its memory, and it's often lower than that.

**Fix:** do this calculation before you scale:

```text
pods × Maximum Pool Size  <  max_connections - 20 (kept for admin tools and jobs)
10   × 20 = 200
```

```sql
SHOW max_connections;
SELECT usename, state, count(*) FROM pg_stat_activity GROUP BY usename, state;
```

- Set `Maximum Pool Size` yourself. 10 to 20 per pod is a good start.
- Count the extra pods that exist during a rolling deploy.
- If you still need more, add a pooler: PgBouncer, or managed connection pooling on Enterprise Plus.

### 2. The app can't connect

**Why:** it's usually the network, not the database. "Timeout" and "permission denied" are different problems:

| Error | Likely cause | Fix |
| --- | --- | --- |
| Timeout | No network path to the private IP | Use the same VPC and a VPC-native GKE cluster |
| Connection refused on `127.0.0.1` | The proxy isn't running or isn't ready yet | Run it as a sidecar that starts first |
| 403 from the proxy | A missing role, or the Cloud SQL Admin API is off | Grant `roles/cloudsql.client` and enable the API |
| Password or login failed | Wrong database user | Check the user name and its grants |

**Fix on GKE:** run the proxy as a native sidecar. Kubernetes starts it before your app:

```yaml
spec:
  serviceAccountName: orders-api
  initContainers:
    - name: cloud-sql-proxy
      restartPolicy: Always          # this makes it a sidecar
      image: gcr.io/cloud-sql-connectors/cloud-sql-proxy:2.14.1
      args:
        - "--private-ip"
        - "--auto-iam-authn"
        - "--structured-logs"
        - "--port=5432"
        - "my-project:asia-south1:shop-db"
      securityContext:
        runAsNonRoot: true
  containers:
    - name: api
      image: asia-south1-docker.pkg.dev/my-project/shop/orders-api:1.0.0
```

Use the newest 2.x version of the proxy.

### 3. Connections drop during failover or maintenance

**Why:** a failover closes every connection and takes about 60 seconds. The IP address stays the same, but the open connections are dead. Planned maintenance also causes a short break.

**Fix:**

- **Retry the whole transaction** with a growing delay. In EF Core, use `EnableRetryOnFailure()`.
- Make writes safe to repeat. If the connection drops during a commit, you can't know whether it was saved.
- Set a **maintenance window** at a quiet hour.
- Test it before production does:

```bash
gcloud sql instances failover shop-db
```

### 4. The database password leaks

**Why:** it's in `appsettings.json`, in Git, or shared by the whole team. Nobody changes it, because that would break every app.

**Fix:** don't use a password. With **IAM database authentication**, your app logs in with its service account:

```bash
gcloud sql instances patch shop-db --database-flags=cloudsql.iam_authentication=on

gcloud sql users create orders-api@my-project.iam \
  --instance=shop-db --type=cloud_iam_service_account
```

`--database-flags` replaces **all** the flags on the instance, so include the ones you already have. Some flag changes also restart the database.

The service account needs `roles/cloudsql.client` and `roles/cloudsql.instanceUser`. Then give the user rights inside the database, because a new user can't read any tables:

```sql
GRANT SELECT, INSERT, UPDATE ON orders TO "orders-api@my-project.iam";
```

SQL Server doesn't support this login method. There, keep the password in **Secret Manager** and rotate it.

### 5. Queries are slow

**Why:** usually a missing index, or EF Core running one query per row (the N+1 problem). A bigger machine hides this for a while and costs more every month.

**Fix:** find the worst query first:

1. Turn on **Query Insights** and sort by total database time.
2. Look at its plan with `EXPLAIN (ANALYZE, BUFFERS)`.
3. Add the index without blocking writes:

```sql
CREATE INDEX CONCURRENTLY ix_orders_customer ON orders (customer_id, created_at DESC);
```

`EXPLAIN ANALYZE` really runs the query, so be careful with `UPDATE` and `DELETE`. `CONCURRENTLY` can't run inside a transaction, and EF Core migrations use one by default.

### 6. A read replica returns old data

**Why:** replicas are updated after the primary. A user saves a change, the next page reads from the replica, and the change seems to be missing.

**Fix:**

- Read from the **primary** right after a write, and whenever the value matters, such as a balance or stock level.
- Use the replica for reports, search and dashboards.
- Set an alert on replication lag. Long queries on the replica and heavy writes on the primary both increase it.

### 7. Data is deleted by mistake

**Why:** an `UPDATE` without a `WHERE`, a bad migration, or someone deleting the instance itself.

**Fix:** turn on backups, **point-in-time recovery (PITR)** and deletion protection:

```bash
gcloud sql instances patch shop-db \
  --backup-start-time=20:00 --enable-point-in-time-recovery --deletion-protection
```

To recover, go back to the moment before the mistake:

```bash
gcloud sql instances clone shop-db shop-db-restored \
  --point-in-time='2026-12-23T09:55:00Z'
```

This always creates a **new instance**. You then copy the missing rows back, or point the app to the new instance. The time is in UTC. Practise this once, so that you know how long it takes.

## Quick summary

| Challenge | Fix |
| --- | --- |
| Too many connections | Limit the pool per pod, or add a pooler |
| Can't connect | Private IP and Auth Proxy sidecar |
| Dropped connections | Retry the whole transaction |
| Leaked password | IAM database authentication |
| Slow queries | Query Insights, then the right index |
| Old data from a replica | Read from the primary after a write |
| Lost data | Backups, PITR, deletion protection |

**The one rule to remember:** connections are limited and will drop. Keep the pool small, and always be ready to retry.
