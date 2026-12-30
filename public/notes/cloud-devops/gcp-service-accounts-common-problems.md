---
title: "GCP Service Accounts: 7 Access Problems and Fixes"
summary: "A short, practical guide to service accounts: how apps prove who they are, how to avoid key files, seven common problems, and how to fix each one."
date: "2026-12-23"
readTime: 8
topic: "cloud-devops"
tags: ["gcp", "iam", "service-account", "security", "dotnet"]
---

## Simple idea

- **User account** = how a **person** signs in.
- **Service account** = how an **app** signs in.
- **Role** = what that account is **allowed to do**.

So: give each app its own service account, with only the roles it needs.

Creating a service account is easy. Leaked keys, "permission denied" errors and accounts with too much access are where teams struggle. This guide covers how service accounts work, then the seven common challenges and their fixes.

## How service accounts work

```mermaid
flowchart LR
    A["Orders API"] -->|"runs as"| SA["Service account: orders-api"]
    SA -->|"has the role Pub/Sub Publisher"| T["Topic: orders"]
    SA -.->|"no role: 403"| B["Bucket: payroll"]
```

A person signs in with a user account. An app signs in with a **service account**.

- **Service account:** an identity for an app. It looks like an email address: `orders-api@my-project.iam.gserviceaccount.com`.
- **Role:** a set of permissions, such as `roles/pubsub.publisher`.
- **IAM binding:** "this identity has this role on this resource."
- **Access token:** a temporary pass that proves the identity. It expires after 1 hour by default.

**Authentication** asks "who are you?" (a failure is `401`). **Authorization** asks "are you allowed?" (a failure is `403`).

### What happens in one API call

1. Your code uses a Google client library, such as `StorageClient`.
2. The library looks for credentials. This search is called **Application Default Credentials (ADC)**.
3. It gets a short-lived access token for the service account.
4. It sends the token with the request.
5. IAM checks whether the account has the right role on that resource, then allows or refuses the call.

### Two sides of a service account

This confuses almost everyone. A service account is an **identity** and also a **resource**:

| Side | The question | Example |
| --- | --- | --- |
| **Identity** | What can this account do? | `orders-api` may publish to a topic |
| **Resource** | Who may use this account? | The CI pipeline may deploy apps that run as `orders-api` |

Anyone who can use the account gets all its access. The second question matters as much as the first.

### Types of service accounts

| Type | Who creates it | What to do with it |
| --- | --- | --- |
| **User-managed** | You | Use this. One for each app |
| **Default** | Google, when you enable services such as Compute Engine | Avoid it. It may have the very broad Editor role |
| **Service agent** | Google, for its own services such as Pub/Sub | Don't remove its roles. Give it extra ones when the docs ask you to |

A **Kubernetes service account** is something else. It lives inside a cluster, but GKE can connect it to IAM.

### Ways to sign in

| Method | Where your code runs | Key file? |
| --- | --- | --- |
| **Attached service account** | Cloud Run, Compute Engine, Cloud Run functions | No |
| **Workload Identity Federation for GKE** | GKE pods | No |
| **Workload Identity Federation** | Outside Google: GitLab, GitHub, AWS, Azure | No |
| **Impersonation** | Your laptop, or one account acting as another | No |
| **Service account key** | Anywhere | **Yes.** The last choice |

**How to choose:** go from top to bottom and stop at the first one that fits. You should almost never reach the last row.

### Basic setup and .NET code

```bash
# 1. Create one account for one app
gcloud iam service-accounts create orders-api --display-name="Orders API"

# 2. Give it one role on one resource, not on the whole project
gcloud pubsub topics add-iam-policy-binding orders \
  --member="serviceAccount:orders-api@my-project.iam.gserviceaccount.com" \
  --role="roles/pubsub.publisher"

# 3. Run the app as that account
gcloud run deploy orders-api --region=asia-south1 \
  --image=asia-south1-docker.pkg.dev/my-project/shop/orders-api:1.0.0 \
  --service-account=orders-api@my-project.iam.gserviceaccount.com
```

```csharp
// No key and no password. ADC finds the identity by itself.
var storage = await StorageClient.CreateAsync();
```

The same code runs on your laptop, on Cloud Run and on GKE. Only the identity changes.

## Common challenges and fixes

### 1. A key file leaks

**Why:** a key is a password in a JSON file. It never expires unless you set an expiry, and it works from anywhere. It ends up in Git, in a Docker image or in a chat.

**Fix if it has already leaked:** act in this order.

```bash
# 1. Disable the key immediately. This can be undone if something breaks.
gcloud iam service-accounts keys disable KEY_ID \
  --iam-account=orders-api@my-project.iam.gserviceaccount.com

# 2. Move the app to a keyless method, then delete the key
gcloud iam service-accounts keys delete KEY_ID \
  --iam-account=orders-api@my-project.iam.gserviceaccount.com
```

Then check the audit logs for calls you don't recognise. Tokens that were already created can stay valid until they expire, so also remove the account's roles if you see misuse. Deleting the file from Git isn't enough, because it's still in the history.

**Fix for the future:** use a keyless method from the table above, and block new keys with the organization policy `iam.disableServiceAccountKeyCreation`.

### 2. `403 Permission denied`

**Why:** the account doesn't have the role, has it on another resource, or isn't the account you think it is.

**Fix:** check in this order:

1. **Who is calling?** Look at the email in the error or in the audit log. Don't guess.
2. **Which permission is missing?** The error usually names it, such as `pubsub.topics.publish`.
3. **Where is the role?** It must be on that resource, or on its project, folder or organization.
4. **Did you just add it?** Changes usually take about 2 minutes, and sometimes 7 or more.

```bash
# Which project roles does this account have?
gcloud projects get-iam-policy my-project \
  --flatten="bindings[].members" \
  --filter="bindings.members:orders-api@my-project.iam.gserviceaccount.com" \
  --format="table(bindings.role)"
```

This shows project roles only. Roles on one topic or bucket appear in that resource's own policy.

Never fix a 403 by granting Editor or Owner. It works, and it stays there for years.

### 3. The account has too much access

**Why:** the app runs as the default service account, or someone granted Editor to save time. If the app is hacked, the attacker can reach almost the whole project.

**Fix:**

- Create a separate account and grant only specific roles.
- Grant them on the **resource** (one topic, one bucket), not on the project.
- Look at the **IAM recommender**. It shows the roles that aren't being used.
- Stop default accounts from getting Editor automatically with the organization policy `iam.automaticIamGrantsForDefaultServiceAccounts`. Organizations created after 3 May 2024 already have it on.

### 4. It works on my laptop but fails on the server

**Why:** the identities are different. On your laptop, ADC uses **your** account, which probably has wide access. On the server, it uses the service account.

**Fix:** use the same identity locally, through impersonation:

```bash
gcloud auth application-default login \
  --impersonate-service-account=orders-api@my-project.iam.gserviceaccount.com
```

You need `roles/iam.serviceAccountTokenCreator` on that account. Missing roles now fail on your laptop, not in production.

Also check that the `GOOGLE_APPLICATION_CREDENTIALS` variable isn't set to an old key file. ADC looks there first.

### 5. The deploy fails with `iam.serviceAccounts.actAs`

**Why:** to deploy an app that runs as `orders-api`, the deployer must be allowed to **use** that account. Otherwise, anyone who can deploy could get the access of any account.

**Fix:** give the deployer the Service Account User role on **that one account**:

```bash
gcloud iam service-accounts add-iam-policy-binding \
  orders-api@my-project.iam.gserviceaccount.com \
  --member="serviceAccount:ci-deployer@my-project.iam.gserviceaccount.com" \
  --role="roles/iam.serviceAccountUser"
```

Don't grant this role on the project. That allows the use of every account in it, including the powerful ones.

Two similar roles are easy to mix up:

| Role | It allows |
| --- | --- |
| **Service Account User** | Attaching the account to an app that you deploy |
| **Service Account Token Creator** | Creating tokens and acting as the account directly |

### 6. All apps share one service account

**Why:** it's quick to set up. But the account collects every app's permissions, the audit log can't show which app did something, and nobody dares to remove a role.

**Fix:** use **one account per app, per environment**: `orders-api` and `billing-worker`, in separate projects for dev and prod.

To split a shared account safely, create the new account, grant its roles, and move one app at a time. Leave the shared account until nothing uses it.

On GKE, you may not need an IAM service account at all. You can grant the role directly to the pod's Kubernetes service account:

```bash
gcloud pubsub topics add-iam-policy-binding orders \
  --role="roles/pubsub.publisher" \
  --member="principal://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/PROJECT_ID.svc.id.goog/subject/ns/shop/sa/orders-api"
```

### 7. Deleting an account breaks something

**Why:** someone deletes an "unused" account that a monthly job still needs. Creating it again with the same name **doesn't help**. It's a new identity with none of the old roles.

**Fix:** disable first and delete later:

```bash
gcloud iam service-accounts disable old-app@my-project.iam.gserviceaccount.com

# Something broke? Undo it.
gcloud iam service-accounts enable old-app@my-project.iam.gserviceaccount.com
```

Wait long enough to cover monthly jobs, then delete. If you have already deleted it, you have **30 days** to restore it with its numeric ID, which you can find in the audit logs:

```bash
gcloud iam service-accounts undelete NUMERIC_ID
```

## Quick summary

| Challenge | Fix |
| --- | --- |
| Leaked key | Disable it, then stop using keys |
| `403` errors | Check who, what, where, then wait a few minutes |
| Too much access | Specific roles on specific resources |
| Works only locally | Impersonate the service account |
| `actAs` error | Service Account User on that one account |
| Shared account | One account per app |
| Deleted account | Disable first, undelete within 30 days |

**The one rule to remember:** one app, one account, only the roles it needs, and no key files.
