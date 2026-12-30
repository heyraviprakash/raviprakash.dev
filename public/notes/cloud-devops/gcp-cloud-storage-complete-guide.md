---
title: "Cloud Storage: 7 Common Mistakes and How to Avoid Them"
summary: "A short, practical guide to Cloud Storage: buckets, storage classes, access, seven common problems, and how to fix each one."
date: "2026-12-23"
readTime: 7
topic: "cloud-devops"
tags: ["gcp", "cloud-storage", "architecture", "security", "dotnet"]
---

## Simple idea

- **Cloud Storage** = a place to keep **files** (images, PDFs, backups) in Google Cloud.
- **Bucket** = the container. **Object** = one file inside it.

So: it is a file store, not a disk or a database. You replace a whole file; you don't edit part of it.

Uploading a file to Cloud Storage is easy. Keeping files private, safe from overwrites and cheap to store is harder. This guide covers how Cloud Storage works, then the seven common challenges and their fixes.

## How Cloud Storage works

```mermaid
flowchart LR
    A["Orders API"] -->|upload| B["Bucket: shop-invoices"]
    B --> O1["2026/12/order-123.pdf"]
    B --> O2["2026/12/order-124.pdf"]
    U["Customer's browser"] -->|"signed URL"| B
```

- **Bucket:** a container for files. Its name is unique across all of Google Cloud, and its location can't be edited later.
- **Object:** one file plus its metadata. The maximum size is 5 TiB.
- **Object name:** the full path, such as `2026/12/order-123.pdf`. In a standard bucket, folders aren't real. The `/` is just part of the name.
- **Generation:** a version number that changes every time the object is overwritten.

You can't edit part of an object. You replace the whole object with a new one. It's a file store, not a disk or a database.

### What happens to one file

1. Your app uploads the file to a bucket.
2. Cloud Storage stores it and gives it a generation number.
3. As soon as the upload succeeds, every reader sees the new version. There's no delay.
4. If you overwrite or delete it, the old version is kept for 7 days by default (**soft delete**), then removed.

### Storage classes

All classes are fast to read. The difference is price: colder classes cost less to store, but you pay to read them.

| Class | Minimum storage time | Use it for |
| --- | --- | --- |
| **Standard** | None | Files in regular use. This is the default |
| **Nearline** | 30 days | Files read about once a month |
| **Coldline** | 90 days | Files read about once a quarter |
| **Archive** | 365 days | Legal records, disaster recovery |
| **Rapid** | None | AI/ML and analytics that need very fast I/O. Zonal buckets only |

If you delete a file before its minimum time, you still pay for the remaining days.

**How to choose:** start with **Standard**. If you know how files age, use lifecycle rules. If you don't, turn on **Autoclass**, which moves files between classes for you.

### Bucket locations

| Location | Where the data is | Use it for |
| --- | --- | --- |
| **Region** | One region, such as `asia-south1` | Most apps. Choose the region your app runs in |
| **Dual-region** | Two specific regions | Surviving a regional outage |
| **Multi-region** | A large area, such as `asia` | Serving content to users over a wide area |
| **Zone** | One zone | Rapid storage only |

### Ways to give access

| Method | Who gets access |
| --- | --- |
| **IAM** | Your apps and teammates, for a whole bucket or a prefix |
| **Signed URL** | Anyone with the link, for one file, until it expires (7 days at most) |
| **ACLs** | One file at a time. This is the older method, so avoid it in new buckets |
| **Public** | Everyone. Only for real public content, such as website images |

### Basic .NET code

```csharp
// NuGet: Google.Cloud.Storage.V1
var storage = await StorageClient.CreateAsync();

// Upload
await using var input = File.OpenRead("invoice.pdf");
await storage.UploadObjectAsync("shop-invoices", "2026/12/order-123.pdf", "application/pdf", input);

// Download
await using var output = File.Create("copy.pdf");
await storage.DownloadObjectAsync("shop-invoices", "2026/12/order-123.pdf", output);
```

Create one `StorageClient` and reuse it for the whole app. Always stream large files. Don't load them into memory.

## Common challenges and fixes

### 1. Two uploads overwrite each other

**Why:** uploading to an existing name silently replaces the file. If two pods save the same name, the last one wins and the other's data is lost.

**Fix:** use a **precondition**. Cloud Storage rejects the upload if the file isn't in the state you expect.

```csharp
try
{
    // 0 = only succeed if the file doesn't exist yet
    await storage.UploadObjectAsync(bucket, name, contentType, stream,
        new UploadObjectOptions { IfGenerationMatch = 0 });
}
catch (GoogleApiException ex) when (ex.HttpStatusCode == HttpStatusCode.PreconditionFailed)
{
    // Someone else has already created it
}
```

To update a file safely, read its `Generation` first and pass that number instead of `0`. Even simpler, give every upload a unique name.

### 2. Users need a private file

**Why:** the bucket is private, so a browser can't open the file. Making the bucket public exposes everyone's files.

**Fix:** check in your API that the user may see the file, then return a short-lived **signed URL**.

```csharp
var source = await GoogleCredential.GetApplicationDefaultAsync();
var signer = UrlSigner.FromCredential(source.Impersonate(
    new ImpersonatedCredential.Initializer("url-signer@my-project.iam.gserviceaccount.com")));

string url = await signer.SignAsync(bucket, name, TimeSpan.FromMinutes(15), HttpMethod.Get);
```

This needs no key file. Your app's identity needs `roles/iam.serviceAccountTokenCreator` on the `url-signer` account, and `url-signer` needs read access to the bucket.

Anyone who has the link can use it, so keep the time short and don't log it.

### 3. Large uploads fail or overload the API

**Why:** the file travels from the browser to your API and then to Cloud Storage. Your pods spend memory and bandwidth on it, and one network drop means starting again.

**Fix:**

- Let the browser upload **directly** to Cloud Storage with a signed URL. Set a CORS rule on the bucket, or the browser will block the request.
- Use a **resumable upload** for large files, so that it can continue after a network failure. The .NET `StorageClient` uses this for you.

### 4. A file was deleted or overwritten by mistake

**Why:** a bug, a wrong script or a person.

**Fix:** you have two safety nets:

- **Soft delete** is on by default for 7 days. You can set it from 3 to 90 days.
- **Object Versioning** keeps old versions until you or a lifecycle rule removes them. Use it for files that you update in place.

```bash
# Find the deleted file, then restore it
gcloud storage ls --soft-deleted gs://shop-invoices/2026/12/
gcloud storage restore "gs://shop-invoices/2026/12/order-123.pdf#GENERATION"
```

For records that nobody may delete, set a **retention policy** on the bucket.

### 5. The bill keeps growing

**Why:** nobody deletes old files. Old versions, soft-deleted files and unfinished uploads also cost money, and they're easy to miss.

**Fix:** add lifecycle rules:

```json
{
  "rule": [
    { "action": { "type": "SetStorageClass", "storageClass": "NEARLINE" }, "condition": { "age": 30 } },
    { "action": { "type": "Delete" }, "condition": { "age": 730 } },
    { "action": { "type": "Delete" }, "condition": { "numNewerVersions": 3 } },
    { "action": { "type": "AbortIncompleteMultipartUpload" }, "condition": { "age": 7 } }
  ]
}
```

```bash
gcloud storage buckets update gs://shop-invoices --lifecycle-file=lifecycle.json
```

These rules delete files after two years, so check your legal requirements first. For a bucket of temporary files, think about turning soft delete off, because you pay for every deleted file until its 7 days are over.

### 6. Private data becomes public

**Why:** someone gives `allUsers` access to fix a permission error, and the whole bucket is open to the internet.

**Fix:** block it at the bucket level, and manage access only with IAM:

```bash
gcloud storage buckets update gs://shop-invoices \
  --public-access-prevention --uniform-bucket-level-access
```

Then give each app only the role it needs:

| The app needs to | Role |
| --- | --- |
| Read files | `roles/storage.objectViewer` |
| Create files, but not read or replace them | `roles/storage.objectCreator` |
| Create, read, replace and delete files | `roles/storage.objectUser` |

### 7. Errors or slow requests under heavy load

**Why:** a new bucket handles about 1,000 writes and 5,000 reads per second, then grows as traffic increases. Sudden spikes, or names in sequence such as timestamps, can go faster than it can grow. One object name can only be written about **once per second**.

**Fix:**

- Increase traffic gradually, and retry `429` and `5xx` errors with exponential backoff.
- At very high volume, start names with something random, such as `a3f9/2026-12-23-...`.
- Don't use one file as a counter or a shared log. Use a database, or write many small files.

## Quick summary

| Challenge | Fix |
| --- | --- |
| Overwritten files | Generation precondition or unique names |
| Sharing a private file | Short-lived signed URL |
| Large uploads | Direct, resumable upload |
| Deleted by mistake | Soft delete and versioning |
| Growing cost | Lifecycle rules or Autoclass |
| Public data | Public access prevention and IAM |
| Errors under load | Gradual ramp-up, backoff, spread-out names |

**The one rule to remember:** keep every bucket private, and give out access one file at a time, for a short time.