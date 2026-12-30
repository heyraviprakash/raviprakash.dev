---
title: "SQL Indexes Explained Simply"
summary: "Think of a database index like the back of a textbook: learn why B-tree indexes speed up reads, when they hurt writes, and how to test them."
date: "2026-11-24"
readTime: 6
topic: "databases"
tags: ["sql", "postgresql", "sql-server", "indexing"]
---

## Simple idea

- **Without an index** = the database **reads every row** to find yours.
- **With an index** = it **jumps almost straight** to the right rows.

So: reads get faster, but every write does a little more work to keep the index up to date.

When a query starts taking three seconds on a table with two million rows, developers often reach for caching or bigger hardware first. Most of the time, the real fix is a single well-chosen index.

## The textbook analogy

Imagine looking up the phrase "Connection Pooling" in a 900-page book. Without an index, you have to scan every page from page 1 until you find it — in database terms, a **full table scan**.

A B-tree index works just like the sorted index at the back of the book. The database navigates a shallow tree in a handful of hops and jumps straight to the exact rows you asked for.

## Spot the difference with an execution plan

Both PostgreSQL and SQL Server let you inspect how a query actually finds rows. Consider a common orders lookup:

```sql
-- Before adding an index, this scans every row in orders
EXPLAIN ANALYZE
SELECT id, customer_id, total_amount, created_at
FROM orders
WHERE customer_id = 4281
  AND status = 'paid'
ORDER BY created_at DESC
LIMIT 20;

-- Create a composite index matching the filter and sort columns
CREATE INDEX idx_orders_customer_status_created
ON orders (customer_id, status, created_at DESC);
```

## Column order is not random

In a composite B-tree index, **left-to-right order** determines which queries can use it efficiently. Put equality filters first (`customer_id`, `status`), followed by range filters or sort columns (`created_at DESC`).

With the index above:

- Queries filtering by `customer_id` alone can use it.
- Queries filtering by `customer_id` and `status` can use it.
- Queries filtering by `created_at` alone usually **cannot** use it effectively.

## Every index has a trade-off

Indexes are not free. Each additional index is a separate sorted structure that the database must keep up to date:

- **Faster reads**, especially on high-cardinality filter and join columns.
- **Slightly slower writes** (`INSERT`, `UPDATE`, `DELETE`) and extra disk/memory usage.

> Index the queries that actually run frequently in production — not every column "just in case." Measure with `EXPLAIN ANALYZE` in PostgreSQL or the Actual Execution Plan in SQL Server before and after.
