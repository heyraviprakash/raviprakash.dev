---
title: "Why GKE Deployments Fail: 7 Common Causes and How to Fix Them"
summary: "A short, practical guide to GKE for application developers: pods, workloads, services, seven common problems, and how to fix each one."
date: "2026-12-23"
readTime: 8
topic: "cloud-devops"
tags: ["gcp", "gke", "kubernetes", "architecture", "dotnet"]
---

## Simple idea

- **GKE** = Google's managed **Kubernetes**. It runs your containers and restarts them when they fail.
- **You describe the result** you want in YAML, and Kubernetes keeps working to make it true.

So: a failed deployment usually means that Kubernetes **can't reach the result you asked for**. The fix is to find out what is blocking it.

Deploying a container to GKE is easy. Understanding why it restarts, stays pending or drops requests during a deploy is harder. This guide covers how GKE works, then the seven common challenges and their fixes.

## How GKE works

```mermaid
flowchart LR
    U["User"] --> LB["Load balancer (Gateway or Ingress)"]
    LB --> S["Service: orders-api"]
    S --> P1["Pod 1"]
    S --> P2["Pod 2"]
    D["Deployment: 2 replicas"] -.->|keeps running| P1
    D -.->|keeps running| P2
```

- **Cluster:** the whole system. Google runs the control plane, which makes the decisions.
- **Node:** a virtual machine that runs your containers.
- **Pod:** the smallest unit. It holds your app's container, and it's temporary.
- **Deployment:** keeps the number of pods you asked for running.
- **Service:** a fixed name and address in front of pods that come and go.
- **Namespace:** a way to separate teams or environments inside one cluster.

You describe the result you want in YAML ("run 3 copies of version 2"), and Kubernetes keeps working to make it true.

### What happens in one deploy

1. You apply a Deployment with a new image.
2. The scheduler finds a node with enough free CPU and memory.
3. The node pulls the image and starts the container.
4. The **readiness probe** passes, and the pod starts receiving traffic.
5. An old pod is stopped. This repeats until every pod is new.

### Cluster modes

| Mode | Who manages the nodes | Use it for |
| --- | --- | --- |
| **Autopilot** | Google | Most apps. Google recommends it for most production use |
| **Standard** | You | Special needs, such as privileged pods or full control of the nodes |

### Workload types

| Type | What it does | Use it for |
| --- | --- | --- |
| **Deployment** | Runs identical pods that can be replaced | APIs, web apps, Pub/Sub workers |
| **StatefulSet** | Gives each pod a fixed name and its own disk | Databases, Kafka |
| **DaemonSet** | Runs one pod on every node | Log and monitoring agents |
| **Job** | Runs once until it finishes | Database migrations, imports |
| **CronJob** | Runs a Job on a schedule | Nightly reports, clean-up |

**How to choose:** use a **Deployment** unless you have a clear reason not to. For databases, prefer Cloud SQL to a StatefulSet.

### Service types

| Type | Reachable from | Use it for |
| --- | --- | --- |
| **ClusterIP** (default) | Inside the cluster | Service-to-service calls |
| **Headless** | Inside the cluster, one address per pod | StatefulSets |
| **NodePort** | A port on every node | Rarely used directly |
| **LoadBalancer** | Outside, over TCP or UDP | Non-HTTP traffic |
| **ExternalName** | Inside, as a DNS alias | Pointing to an outside service |

For public HTTP traffic, put a **Gateway** or **Ingress** in front of a ClusterIP Service. It handles HTTPS, host names and paths.

### Basic YAML

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-api
  namespace: shop
spec:
  replicas: 3
  selector:
    matchLabels: { app: orders-api }
  template:
    metadata:
      labels: { app: orders-api }
    spec:
      serviceAccountName: orders-api
      containers:
        - name: api
          image: asia-south1-docker.pkg.dev/my-project/shop/orders-api:1.4.2
          ports:
            - containerPort: 8080      # the default port in .NET 8 and later images
          resources:
            requests: { cpu: 250m, memory: 256Mi }
            limits: { memory: 512Mi }
          readinessProbe:
            httpGet: { path: /health/ready, port: 8080 }
          livenessProbe:
            httpGet: { path: /health/live, port: 8080 }
---
apiVersion: v1
kind: Service
metadata:
  name: orders-api
  namespace: shop
spec:
  selector: { app: orders-api }
  ports:
    - port: 80
      targetPort: 8080
```

Use a real version as the image tag, never `latest`. With `latest`, you can't tell what's running or roll back safely.

### Three commands for almost every problem

```bash
kubectl get pods -n shop                      # what state is it in?
kubectl describe pod POD_NAME -n shop         # why? Read the Events at the bottom
kubectl logs POD_NAME -n shop --previous      # what did the crashed container say?
```

In the Google Cloud console, the same details are under **Workloads**.

## Common challenges and fixes

### 1. `CrashLoopBackOff`

**Why:** the container starts, crashes and restarts, with a longer wait each time. The usual cause is a missing setting, a wrong connection string or an exception at startup.

**Fix:** read the logs of the **crashed** container with `--previous`. Then check the exit code in `kubectl describe pod`:

| Exit code | Meaning |
| --- | --- |
| `0` | The app finished normally. A Deployment expects it to keep running |
| `1` or `139` | The app crashed. Read the logs |
| `137` | It was killed, often for using too much memory (challenge 3) |

If the new version is broken, go back first and investigate later:

```bash
kubectl rollout undo deployment/orders-api -n shop
```

### 2. The pod stays `Pending`

**Why:** no node can take it. Kubernetes looks at the CPU and memory you **request**, not at what the app really uses.

**Fix:** read the Events in `kubectl describe pod`:

| Event says | Fix |
| --- | --- |
| `Insufficient cpu` or `memory` | Lower the requests, or let the cluster add nodes |
| `didn't match node affinity` or `untolerated taint` | Fix the node rules in your YAML |
| `unbound PersistentVolumeClaims` | Check the disk's storage class and zone |

If the pod doesn't appear at all, check the namespace's quota with `kubectl describe quota -n shop`.

### 3. `OOMKilled`

**Why:** the container used more memory than its limit, so it was killed. There's no exception in your logs, because the app had no chance to write one.

**Fix:**

- Measure real usage under load, then set the limit above the peak.
- If memory grows forever, it's a leak. A higher limit only delays the crash.
- .NET limits its managed heap to 75% of the container's memory by default. Large buffers and native libraries need the rest.

CPU works differently. Going over a CPU limit makes the app **slower**, but doesn't kill it.

### 4. Requests fail during a deploy

**Why:** two gaps. New pods get traffic before they're ready, and old pods stop while the load balancer is still sending them requests.

**Fix:** close both:

```yaml
spec:
  strategy:
    rollingUpdate: { maxUnavailable: 0, maxSurge: 1 }
  template:
    spec:
      terminationGracePeriodSeconds: 60
      containers:
        - name: api
          readinessProbe:
            httpGet: { path: /health/ready, port: 8080 }
          lifecycle:
            preStop:
              sleep: { seconds: 15 }     # keep serving while traffic moves away
```

ASP.NET Core then finishes the running requests when it receives the stop signal. It waits 30 seconds by default, so the grace period must cover 15 + 30 seconds.

Also remember that the old and new versions run **together** for a while. Your database changes must work with both.

### 5. Healthy pods keep restarting

**Why:** the liveness probe checks the database. The database slows down for a minute, every pod fails the check, and Kubernetes restarts them all. A small problem becomes a full outage.

**Fix:** give each probe one job:

| Probe | Question | If it fails | Check |
| --- | --- | --- | --- |
| **Startup** | Has it started? | Restart, after a longer wait | Slow-starting apps |
| **Readiness** | Can it take traffic now? | No traffic, no restart | What the app needs to serve requests |
| **Liveness** | Is it stuck? | **Restart** | Only the app itself, never the database |

```csharp
builder.Services.AddHealthChecks()
    .AddCheck<DatabaseHealthCheck>("database", tags: ["ready"]);   // your own IHealthCheck

app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = c => c.Tags.Contains("ready") });
```

### 6. `ImagePullBackOff`, or 403 from a Google API

**Why:** both are permission problems, but with **two different identities**:

| Action | Identity used |
| --- | --- |
| Pulling the image | The **node's** service account |
| Your code calling Pub/Sub, Storage and so on | The **pod's** Kubernetes service account |

**Fix:** first check that the image name and tag exist. Then grant the role to the right identity:

```bash
# The node may pull images
gcloud artifacts repositories add-iam-policy-binding shop --location=asia-south1 \
  --member="serviceAccount:NODE_SA_EMAIL" --role="roles/artifactregistry.reader"

# The pod may read a bucket (Workload Identity Federation for GKE)
gcloud storage buckets add-iam-policy-binding gs://shop-invoices \
  --role="roles/storage.objectViewer" \
  --member="principal://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/PROJECT_ID.svc.id.goog/subject/ns/shop/sa/orders-api"
```

Autopilot always has Workload Identity Federation on. In Standard, you enable it on the cluster and its node pools. Never put a service account key in a Kubernetes Secret when you can use this.

### 7. A traffic spike or node upgrade takes the app down

**Why:** the number of pods is fixed, or every pod is on the same node. GKE replaces nodes regularly for upgrades, so losing a node is normal.

**Fix:** use three things together:

```yaml
# 1. Add pods when CPU is high
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: orders-api, namespace: shop }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: orders-api }
  minReplicas: 3
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 60 }
---
# 2. During upgrades, always keep at least 2 pods running
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: orders-api, namespace: shop }
spec:
  minAvailable: 2
  selector:
    matchLabels: { app: orders-api }
```

```yaml
# 3. In the pod spec: spread the pods over zones
topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: ScheduleAnyway
    labelSelector:
      matchLabels: { app: orders-api }
```

- The 60% is measured against the CPU **request**, so a wrong request means wrong scaling.
- When you use an autoscaler, remove `replicas` from the Deployment. Otherwise every deploy resets the count.
- Check that your database can handle the connections of `maxReplicas` pods.

## Quick summary

| Challenge | Fix |
| --- | --- |
| `CrashLoopBackOff` | `logs --previous`, then roll back |
| `Pending` | Read the Events, correct the requests |
| `OOMKilled` | Measure memory, fix leaks, raise the limit |
| Errors during a deploy | Readiness probe, `preStop`, `maxUnavailable: 0` |
| Needless restarts | Don't check the database in the liveness probe |
| Image pull or 403 errors | Grant the role to the right identity |
| Spikes and upgrades | Autoscaler, disruption budget, spread pods |

**The one rule to remember:** any pod can stop at any time. Run more than one, and make stopping safe.
