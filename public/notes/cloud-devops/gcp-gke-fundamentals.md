---
title: "GKE Fundamentals for Developers"
summary: "Notes on running web apps (.NET API + Angular) on Google Kubernetes Engine: clusters, node pools, images, Services, Ingress, Gateway and load balancers."
date: "2026-12-24"
readTime: 18
topic: "cloud-devops"
tags: ["gcp", "gke", "kubernetes", "dotnet", "angular", "gateway-api", "ingress"]
---

## Simple idea

- **Cluster** = the whole system. **Node** = one machine (VM) in it.
- **Pod** = the smallest unit, holding your app's container.
- **Service** = a **stable address** in front of pods that come and go.
- **Ingress / Gateway** = the **rules** that bring outside traffic to a Service.

## Contents

1. [The big picture](#1-the-big-picture)
2. [Cluster and VPC](#2-cluster-and-vpc)
3. [Nodes and node pools](#3-nodes-and-node-pools)
4. [System vs user node pools](#4-system-vs-user-node-pools)
5. [Images and web servers](#5-images-and-web-servers)
6. [Service](#6-service)
7. [Ingress](#7-ingress)
8. [Custom domain and HTTPS](#8-custom-domain-and-https)
9. [External vs internal load balancer](#9-external-vs-internal-load-balancer)
10. [ingress-nginx and its retirement](#10-ingress-nginx-and-its-retirement)
11. [Gateway API](#11-gateway-api)
12. [Troubleshooting](#12-troubleshooting)
13. [Command cheat sheet](#13-command-cheat-sheet)
14. [Clean up to avoid charges](#14-clean-up-to-avoid-charges)
15. [GCP skills for a developer](#15-gcp-skills-for-a-developer)
16. [Production-ready Deployment](#16-production-ready-deployment)
17. [YAML files at a glance](#17-yaml-files-at-a-glance)
18. [Names worth knowing](#18-names-worth-knowing)
19. [Senior engineer habits](#19-senior-engineer-habits)
20. [Quick revision](#20-quick-revision)

---

## 1. The big picture

**Deployment flow**

```mermaid
flowchart LR
    C["Code"] --> I["Docker image"] --> R["Artifact Registry"]
    R -->|"Node pulls the image"| P["Pod runs"]
    D["Deployment (kubectl apply)"] --> P
```

**Request flow**

```mermaid
flowchart LR
    U["User"] --> D["DNS"] --> L["Load balancer (created by Ingress or Gateway)"] --> P["Service's Pods"]
```

| Term | Meaning |
|---|---|
| Cluster | Control plane plus worker nodes |
| Control plane | API server, scheduler, etcd. Managed by Google, never runs on your nodes |
| Node | A Compute Engine VM that runs pods |
| Node pool | A group of nodes with the same configuration |
| Pod | One or more containers running together |
| Deployment | Keeps the desired number of pods running |
| Namespace | Logical separation inside a cluster (names, access, quotas) |

**Standard vs Autopilot:** in Standard you manage node pools. In Autopilot, Google manages the nodes for you.

---

## 2. Cluster and VPC

A GKE cluster always belongs to a VPC. Nodes and pods get their IPs from it.

```text
VPC (global)
└── Subnet (one region)
    └── GKE cluster
        ├── Nodes    -> primary range of the subnet
        ├── Pods     -> secondary range
        └── Services -> separate range (virtual IPs)
```

- The VPC and subnet are chosen at creation. The VPC cannot be changed later.
- In a Standard cluster, GKE reserves 256 pod IPs per node by default. A pod range that is too small limits how many nodes you can add.
- With private IP, pods can reach Cloud SQL without using the public internet.
- One VPC can hold several clusters and VMs.

| | GCP | AWS |
|---|---|---|
| VPC scope | Global | Regional |
| Subnet scope | Regional | One zone |

---

## 3. Nodes and node pools

All nodes in a pool share the same machine type, disk, image and settings. For a small or learning cluster, `default-pool` alone is enough.

### Why add another node pool?

| Need | Example |
|---|---|
| Different hardware | APIs on low-cost machines, heavy jobs on high-memory machines |
| Lower cost | Batch jobs on Spot VMs |
| Separate scaling | API pool scales 2-10, GPU pool scales down to 0 |
| Isolation | Sensitive apps on their own nodes |
| Changing machine type | Create a new pool, move the pods, delete the old pool |

### Sending pods to a pool

Creating a pool does not move any app to it. Use `nodeSelector` in the pod spec:

**File:** `orders-deployment.yaml` (part of `kind: Deployment`)

```yaml
# Not a full file: add this to your Deployment
spec:
  template:
    spec:
      nodeSelector:
        cloud.google.com/gke-nodepool: pool-1
```

### nodeSelector vs taint vs toleration

| Setting | Applied to | Effect |
|---|---|---|
| `nodeSelector` | Pod | Pod runs **only** on matching nodes |
| Taint | Node | Keeps pods away unless they tolerate it |
| Toleration | Pod | **Allows** the pod onto a tainted node, but does not force it there |

To dedicate a pool to an app, use all three together.

### Node pool vs namespace

A namespace separates apps logically. A node pool separates the actual machines. Pods from many namespaces can share one pool.

### Common production layout

| Pool | Purpose | Scaling |
|---|---|---|
| `system-pool` | System pods | Small machines, little scaling |
| `app-pool` | APIs and web apps | Autoscaling, multiple zones |
| `spot-pool` (optional) | Batch jobs | Spot VMs, can scale to 0 |

Apps usually do not run on the default pool in production. Many Terraform setups delete it and define their own pools:

```hcl
remove_default_node_pool = true
initial_node_count       = 1
```

> In a regional cluster, the node count is **per zone**. A count of 1 usually means 3 nodes.

---

## 4. System vs user node pools

AKS has a built-in System/User mode. **GKE does not.** You get the same result with taints.

**Keep apps off the system pool.** Add this node taint (console: node pool > Metadata > Node taints):

| Key | Value | Effect |
|---|---|---|
| `components.gke.io/gke-managed-components` | `true` | `NoSchedule` |

GKE system pods tolerate this taint. Normal apps do not, so they go to other pools without any change.

**Keep system pods off the app pool (optional).** Taint the app pool with `dedicated=apps:NoSchedule`, then add this to each app's pod spec:

**File:** `orders-deployment.yaml` (part of `kind: Deployment`)

```yaml
# Not a full file: goes under spec.template.spec
nodeSelector:
  cloud.google.com/gke-nodepool: pool-1
tolerations:
- key: dedicated
  operator: Equal
  value: apps
  effect: NoSchedule
```

**Limits to remember**

- Logging and monitoring agents are DaemonSets, so they run on every node.
- Anyone can add a toleration to their pod. Enforce the rule with Policy Controller or Gatekeeper.
- `NoSchedule` affects new pods only. It does not remove running pods.
- If the only pool has the system taint, apps stay `Pending`.

---

## 5. Images and web servers

Two different things are called "image":

| Image | What it is | Source |
|---|---|---|
| Node image | OS of the VM, e.g. Container-Optimized OS | Google |
| Container image | Your app and its runtime | Built from your Dockerfile, stored in Artifact Registry |

The web server lives **inside the container image**. Nothing is installed on the node.

| App | Web server |
|---|---|
| ASP.NET Core | Kestrel (built in) |
| Angular, static build | nginx |
| Angular with SSR | Node.js |

### Angular Dockerfile

**File:** `Dockerfile` (in the Angular project root)

```dockerfile
# Stage 1: build
FROM node:22 AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/my-app/browser /usr/share/nginx/html
```

### nginx.conf for a single-page app

Without `try_files`, refreshing a page such as `/orders` returns 404.

**File:** `nginx.conf` (next to the Dockerfile)

```nginx
server {
  listen 80;
  root /usr/share/nginx/html;
  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

> Angular code runs in the user's **browser**, not in the cluster. Call the API through its public path (e.g. `/api`), not `http://orders-service`.

---

## 6. Service

Pod IPs change when pods are replaced. A Service gives them one stable name and IP, and spreads traffic across the ready pods.

| Type | Reachable from | Use for |
|---|---|---|
| `ClusterIP` (default) | Inside the cluster | API to API calls, and behind Ingress or Gateway |
| `NodePort` | Node IP + port | Rarely used directly |
| `LoadBalancer` | Outside, with its own IP | A single app, or TCP/UDP traffic |

**File:** `orders-service.yaml` | **Kind:** `Service` | gives the API pods one stable address

```yaml
# orders-service.yaml
apiVersion: v1
kind: Service
metadata:
  name: orders-service
spec:
  type: ClusterIP
  selector:
    app: orders        # must match the pod label
  ports:
  - port: 80           # Service port
    targetPort: 8080   # container port
```

---

## 7. Ingress

Ingress routes HTTP/HTTPS traffic to Services by host and path. One load balancer can serve many apps.

- **Ingress** is only a set of rules.
- An **Ingress controller** is the software that carries them out. In C# terms: Ingress is the interface, the controller is the implementation.
- On GKE, the built-in controller creates a Google Cloud **Application Load Balancer**.

**File:** `ingress.yaml` | **Kind:** `Ingress` | sends outside traffic to the right Service

```yaml
# ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: my-ingress
  annotations:
    kubernetes.io/ingress.class: "gce"   # "gce-internal" for internal
spec:
  rules:
  - http:
      paths:
      - path: /orders
        pathType: Prefix
        backend:
          service:
            name: orders-service
            port:
              number: 80
```

**Key points**

- Ingress needs a Service as its backend. A Service does not need an Ingress.
- `ClusterIP` is enough on VPC-native clusters, the default for new clusters. Older routes-based clusters need `NodePort`.
- GKE Ingress does not rewrite paths. The app receives the full `/orders/...` path. In ASP.NET Core, call `app.UsePathBase("/orders")` and then `app.UseRouting()`. Without the explicit `UseRouting()` after it, minimal hosting (.NET 6+) matches routes too early and returns 404.
- The default health check expects `200` from `/`. Provide a health endpoint such as `/health/ready` and set it through `readinessProbe` or `BackendConfig`.

---

## 8. Custom domain and HTTPS

An Ingress only gives you an IP. To get a URL you need a DNS record **and** a `host` rule.

**1. Reserve a static IP**

```bash
gcloud compute addresses create my-ingress-ip --global
gcloud compute addresses describe my-ingress-ip --global --format="value(address)"
```

**2. Create a DNS record**

| Type | Name | Value |
|---|---|---|
| `A` | `orders` | The static IP |

**3. Add the host and a Google-managed certificate**

**File:** `managed-certificate.yaml` | **Kind:** `ManagedCertificate` | asks Google for a free HTTPS certificate

```yaml
# managed-certificate.yaml
apiVersion: networking.gke.io/v1
kind: ManagedCertificate
metadata:
  name: orders-cert
spec:
  domains:
  - orders.example.com
```

**File:** `ingress.yaml` | **Kind:** `Ingress` | the earlier file, now with a domain, static IP and certificate

```yaml
# ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: my-ingress
  annotations:
    kubernetes.io/ingress.class: "gce"
    kubernetes.io/ingress.global-static-ip-name: "my-ingress-ip"
    networking.gke.io/managed-certificates: "orders-cert"
spec:
  rules:
  - host: orders.example.com
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: orders-service
            port:
              number: 80
```

- The certificate becomes active only after DNS points to the load balancer. This can take a while.
- `ManagedCertificate` works with external Ingress only.
- Browsers open `.dev` domains only over HTTPS.
- **Testing without a domain:** use `orders.<IP>.nip.io` as the host, e.g. `orders.34.10.20.30.nip.io`.

---

## 9. External vs internal load balancer

| | External | Internal |
|---|---|---|
| Who can reach it | Anyone on the internet | Only the VPC and networks connected to it (VPN, office) |
| IP | Public | Private |
| Use for | Public sites and APIs | Internal tools and APIs |
| Ingress class | `gce` | `gce-internal` |
| Extra setup | None | Proxy-only subnet in the same region |

Create the proxy-only subnet, normally once per region and VPC:

```bash
gcloud compute networks subnets create proxy-only-subnet \
  --purpose=REGIONAL_MANAGED_PROXY \
  --role=ACTIVE \
  --region=REGION \
  --network=VPC_NAME \
  --range=10.129.0.0/23
```

The range must not overlap with any other subnet.

---

## 10. ingress-nginx and its retirement

`ingress-nginx` is a community Ingress controller. It runs nginx pods inside the cluster and routes traffic using your Ingress rules. It was popular because it was free, worked on any cloud, and supported features such as path rewrites.

The project was **retired in March 2026**. Existing installations keep working, but there are no more releases, bug fixes or security patches.

| Name | What it is | Status |
|---|---|---|
| nginx | Web server, e.g. inside an Angular image | Active |
| `ingress-nginx` | Community Ingress controller | **Retired** |
| NGINX Ingress Controller | Separate controller from the NGINX company | Active |
| Ingress API | The Kubernetes object | Still supported, but new features go to Gateway API |
| GKE Ingress (`gce`) | Google's controller | Not affected |

Check whether a cluster uses it:

```bash
kubectl get pods -A -l app.kubernetes.io/name=ingress-nginx
```

---

## 11. Gateway API

Gateway API is the newer, more flexible successor to Ingress. "Gateway or load balancer?" is not an either/or choice: **a Gateway creates the load balancer.**

| Ingress | Gateway API | Usually owned by |
|---|---|---|
| Load balancer, IP, HTTPS | `Gateway` | Platform team |
| Host and path rules | `HTTPRoute` | App team |

### Which one to use

| Option | Load balancer | Use for |
|---|---|---|
| Service `type: LoadBalancer` | Network (L4: IP and port) | TCP/UDP, quick tests |
| Ingress `gce` | Application (L7: host and path) | Existing projects |
| Gateway + HTTPRoute | Application (L7) | **New web apps and APIs** |

### Gateway classes

| Class | Type |
|---|---|
| `gke-l7-global-external-managed` | External |
| `gke-l7-rilb` | Internal (needs a proxy-only subnet) |

### Example: Angular on `/`, API on `/api`

**File:** `gateway.yaml` | **Kind:** `Gateway` | creates the load balancer

```yaml
# gateway.yaml
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: my-gateway
spec:
  gatewayClassName: gke-l7-global-external-managed
  listeners:
  - name: http
    protocol: HTTP
    port: 80
```

**File:** `httproute.yaml` | **Kind:** `HTTPRoute` | decides which path goes to which Service

```yaml
# httproute.yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: my-route
spec:
  parentRefs:
  - name: my-gateway
  rules:
  - matches:
    - path:
        type: PathPrefix
        value: /api
    filters:
    - type: URLRewrite
      urlRewrite:
        path:
          type: ReplacePrefixMatch
          replacePrefixMatch: /     # /api/orders reaches the app as /orders
    backendRefs:
    - name: orders-service
      port: 80
  - matches:
    - path:
        type: PathPrefix
        value: /
    backendRefs:
    - name: angular-service
      port: 80
```

- Gateway API must be enabled on the cluster. If it is not: `gcloud container clusters update CLUSTER_NAME --location=LOCATION --gateway-api=standard`
- Gateway uses `HealthCheckPolicy` for custom health checks, not `BackendConfig`. Without it, the check calls `/`, and an API that returns 404 there is marked unhealthy.
- This example is HTTP only. Add an HTTPS listener and certificate for real use.

**File:** `health-check-policy.yaml` | **Kind:** `HealthCheckPolicy` | tells the load balancer which URL to check

```yaml
# health-check-policy.yaml
apiVersion: networking.gke.io/v1
kind: HealthCheckPolicy
metadata:
  name: orders-health
spec:
  default:
    config:
      type: HTTP
      httpHealthCheck:
        requestPath: /health/ready
  targetRef:
    group: ""
    kind: Service
    name: orders-service
```

---

## 12. Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| Pod stays `Pending` | Taint with no toleration, wrong `nodeSelector`, or not enough capacity | `kubectl describe pod POD_NAME`, read Events |
| 502 from the load balancer | Health check failing because `/` does not return 200 | Add `/health` and configure the check |
| Ingress has no working backend | Service missing, or wrong name or port | `kubectl describe ingress INGRESS_NAME` |
| Service has no endpoints | `selector` does not match the pod labels | Compare the labels |
| 404 on an API path | GKE Ingress does not strip the prefix | Match the app's routes, or use a Gateway rewrite |
| 404 on Angular page refresh | nginx has no SPA fallback | Add `try_files` |
| Angular cannot reach the API | Using a cluster-internal Service name | Use the public URL or `/api` |
| Internal URL does not open | Not on the VPC network | Connect through the VPN |

---

## 13. Command cheat sheet

```bash
# Nodes with their pool
kubectl get nodes -L cloud.google.com/gke-nodepool

# Pods and the node each one runs on
kubectl get pods -A -o wide

# Pods on one node
kubectl get pods -A -o wide --field-selector spec.nodeName=NODE_NAME

# Services, Ingress, Gateway and routes
kubectl get svc,ingress -n NAMESPACE
kubectl get gateway,httproute -n NAMESPACE

# Debugging
kubectl describe pod POD_NAME -n NAMESPACE
kubectl logs POD_NAME -n NAMESPACE

# VPC and subnet of a cluster
gcloud container clusters describe CLUSTER_NAME --location=LOCATION \
  --format="value(network,subnetwork)"

# Run an image locally: -p HOST_PORT:CONTAINER_PORT
docker run --rm -p 8080:80 IMAGE_NAME     # Angular + nginx (listens on 80)
docker run --rm -p 8080:8080 IMAGE_NAME   # .NET 8+ API (listens on 8080)

# Check the port and start command of an image
docker inspect IMAGE_NAME --format "{{.Config.ExposedPorts}} {{.Config.Entrypoint}} {{.Config.Cmd}}"
```

---

## 14. Clean up to avoid charges

Delete in this order, so that no load balancer is left behind:

```bash
# 1. Load balancers
kubectl delete ingress my-ingress
kubectl delete gateway my-gateway
kubectl get svc -A                        # also delete any Service of type LoadBalancer

# 2. Cluster
gcloud container clusters delete CLUSTER_NAME --location=LOCATION

# 3. Static IP
gcloud compute addresses delete my-ingress-ip --global
```

---

## 15. GCP skills for a developer

**Core services**

| Service | What to know |
|---|---|
| Cloud SQL | Private IP, connection pooling, migrations |
| Pub/Sub | Topics, subscriptions, ack, retry, dead-letter topics, duplicate messages |
| Cloud Storage | Upload/download, signed URLs, lifecycle rules |
| GKE | Deployments, Services, Ingress/Gateway, probes, logs |
| Compute Engine | VM basics, SSH, firewall rules |

**Learn next, in this order**

1. IAM and Workload Identity: pods access GCP services without key files
2. Secret Manager
3. Cloud Logging and Monitoring
4. Artifact Registry and CI/CD
5. Cloud Run

**Practice project**

```mermaid
flowchart LR
    A["Angular"] --> O[".NET Order API (GKE)"]
    O --> S["Cloud SQL"]
    O --> Q["Pub/Sub"] --> W[".NET Worker"]
    W -->|"invoice PDF"| B["Cloud Storage"]
```

**Azure equivalents**

| GCP | Azure |
|---|---|
| GKE | AKS |
| Pub/Sub | Service Bus |
| Cloud Storage | Blob Storage |
| Cloud SQL (MySQL, PostgreSQL, SQL Server) | Azure Database for MySQL / PostgreSQL, Azure SQL |
| Artifact Registry | Container Registry |

---

## 16. Production-ready Deployment

A basic Deployment only needs an image. These extra settings make it safe for production.

**File:** `orders-deployment.yaml` | **Kind:** `Deployment` | runs the API pods and keeps them running

```yaml
# orders-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-api
spec:
  replicas: 2                      # survive the loss of one pod
  selector:
    matchLabels:
      app: orders
  template:
    metadata:
      labels:
        app: orders                # the Service selector matches this
    spec:
      containers:
      - name: orders-api
        image: REGION-docker.pkg.dev/PROJECT_ID/REPO/orders-api:1.0.0
        ports:
        - containerPort: 8080      # default port in .NET 8+ images
        resources:
          requests:                # used by the scheduler to pick a node
            cpu: 100m
            memory: 256Mi
          limits:
            memory: 512Mi          # going above this kills the container
        readinessProbe:            # ready to receive traffic?
          httpGet:
            path: /health/ready
            port: 8080
        livenessProbe:             # stuck and needs a restart?
          httpGet:
            path: /health/live
            port: 8080
```

- The app must actually expose `/health/ready` and `/health/live`.
- Do not check the database in the **liveness** probe. A short database outage would restart every pod and make things worse.
- The resource numbers are only a starting point. Measure real usage and adjust.

---

## 17. YAML files at a glance

### How to read any Kubernetes YAML

Most files have the same four parts. A few kinds differ: ConfigMap and Secret use `data` instead of `spec`.

| Part | Question it answers |
|---|---|
| `apiVersion` | Which API group and version does this object belong to? |
| `kind` | **What** am I creating? |
| `metadata` | What is its name, namespace and labels? |
| `spec` | What do I want it to look like? |

> Kubernetes reads the `kind`, not the file name. File names are for people, so `<app>-<kind>.yaml` is a clear pattern.

### Which file does what

| File | Kind | Job in one line | Section |
|---|---|---|---|
| `orders-deployment.yaml` | `Deployment` | Runs the .NET API pods | 16 |
| `orders-service.yaml` | `Service` | Stable address for the API pods | 6 |
| `angular-deployment.yaml` | `Deployment` | Runs the Angular + nginx pods | 17 |
| `angular-service.yaml` | `Service` | Stable address for the Angular pods | 17 |
| `ingress.yaml` | `Ingress` | Host and path rules (older way) | 7, 8 |
| `managed-certificate.yaml` | `ManagedCertificate` | HTTPS certificate for the Ingress | 8 |
| `gateway.yaml` | `Gateway` | Load balancer (newer way) | 11 |
| `httproute.yaml` | `HTTPRoute` | Path rules for the Gateway | 11 |
| `health-check-policy.yaml` | `HealthCheckPolicy` | Health check URL for the Gateway | 11 |

### Suggested folders

```text
k8s/
├── apps/
│   ├── orders-deployment.yaml
│   ├── orders-service.yaml
│   ├── angular-deployment.yaml
│   └── angular-service.yaml
├── ingress/                      # use this one...
│   ├── ingress.yaml
│   └── managed-certificate.yaml
└── gateway/                      # ...or this one, not both
    ├── gateway.yaml
    ├── httproute.yaml
    └── health-check-policy.yaml
```

Applying both `ingress/` and `gateway/` creates two load balancers, and you pay for both.

```bash
kubectl apply --dry-run=server -f k8s/apps/   # check without creating anything
kubectl apply -f k8s/apps/
kubectl apply -f k8s/gateway/
```

### Files for the Angular app

**File:** `angular-deployment.yaml` | **Kind:** `Deployment` | runs the Angular + nginx pods

```yaml
# angular-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: angular-app
spec:
  replicas: 2
  selector:
    matchLabels:
      app: angular
  template:
    metadata:
      labels:
        app: angular
    spec:
      containers:
      - name: angular-app
        image: REGION-docker.pkg.dev/PROJECT_ID/REPO/angular-app:1.0.0
        ports:
        - containerPort: 80        # nginx listens here
        resources:
          requests:
            cpu: 50m
            memory: 64Mi
          limits:
            memory: 128Mi
        readinessProbe:
          httpGet:
            path: /
            port: 80
```

**File:** `angular-service.yaml` | **Kind:** `Service` | gives the Angular pods one stable address

```yaml
# angular-service.yaml
apiVersion: v1
kind: Service
metadata:
  name: angular-service
spec:
  type: ClusterIP
  selector:
    app: angular
  ports:
  - port: 80
    targetPort: 80
```

### How the files connect

Most mistakes are a name or port that does not match between two files.

| This value | Must match |
|---|---|
| Deployment `selector.matchLabels` | Pod `labels` in the same file |
| Service `selector` | Pod `labels` in the Deployment |
| Service `targetPort` | The port the app listens on |
| Ingress or HTTPRoute backend name and port | Service `name` and `port` |
| HTTPRoute `parentRefs.name` | Gateway `name` |
| HealthCheckPolicy `targetRef.name` | Service `name` |
| Ingress `managed-certificates` annotation | ManagedCertificate `name` |

### Good to know

- `---` separates several objects in one file. Separate files are easier to find and review.
- Indent with spaces. Tabs are not allowed in YAML.
- Keep these objects in the **same namespace** while learning. An Ingress can only use Services from its own namespace.
- Forgot a field? Ask the cluster: `kubectl explain deployment.spec.template.spec`

---

## 18. Names worth knowing

You do not need to master these. Know that they exist and what problem they solve, then look them up when needed.

**Priority:** ★ = learn soon as a developer. No star = recognising the name is enough.

### Workloads

| Name | What it is for |
|---|---|
| ReplicaSet | Keeps N pods running. Created by a Deployment, rarely touched directly |
| StatefulSet | Apps needing a stable name and disk, e.g. databases |
| DaemonSet | One pod on every node, e.g. logging agents |
| ★ Job / CronJob | Run once / run on a schedule |
| Init container | Runs and finishes before the main container starts |
| Sidecar | Helper container running next to the app, e.g. a proxy |

### Configuration and storage

| Name | What it is for |
|---|---|
| ★ ConfigMap | Non-secret settings |
| ★ Secret | Sensitive settings. Only base64-encoded, which is **not** encryption |
| PersistentVolume (PV) / Claim (PVC) | A disk that outlives the pod / a request for one |
| StorageClass | The type of disk to create |

### Scaling

| Name | What it is for |
|---|---|
| ★ HPA (Horizontal Pod Autoscaler) | Adds or removes **pods** |
| VPA (Vertical Pod Autoscaler) | Adjusts CPU and memory **per pod** |
| Cluster autoscaler | Adds or removes **nodes** |
| KEDA | Scales on events, such as queue length |

### Reliability and scheduling

| Name | What it is for |
|---|---|
| ★ Requests and limits | Resources reserved for a pod / the maximum it may use |
| ★ Readiness, liveness and startup probes | Can it take traffic? / Is it stuck? / Has it finished starting? |
| ★ Rolling update and rollback | Replace pods gradually / return to the previous version |
| ★ Graceful shutdown (SIGTERM) | Finish current requests before the pod stops |
| PodDisruptionBudget (PDB) | Minimum pods kept running during upgrades |
| Affinity and topology spread | Place pods together, or spread them across zones |

### Security

| Name | What it is for |
|---|---|
| ★ RBAC | Who can do what inside the cluster |
| ★ Service account | The identity of a pod |
| ★ Workload Identity Federation for GKE | Gives pods access to GCP services without key files |
| NetworkPolicy | Firewall rules between pods. On a Standard cluster, works only with Dataplane V2 or network policy enforcement turned on |
| Pod Security Standards | Block risky pods, e.g. privileged or root |
| Private cluster | Nodes without public IPs |
| Admission controller | Checks or changes objects before they are saved. Policy tools use this |
| Binary Authorization | Allows only approved images to run |

### Networking

| Name | What it is for |
|---|---|
| ★ Cluster DNS | Lets pods call each other by name: `service.namespace.svc.cluster.local` |
| NEG (Network Endpoint Group) | Lets the load balancer send traffic straight to pods |
| Cloud NAT | Internet access for nodes that have no public IP |
| Cloud Armor | Web firewall and DDoS protection for the load balancer |
| Service mesh (Istio) | Encryption, retries and traffic control between services |

### Delivery

| Name | What it is for |
|---|---|
| ★ Helm | Package manager and templates for Kubernetes YAML |
| Kustomize | Per-environment changes without templates. Built into `kubectl` |
| Terraform | Creates the infrastructure itself: VPC, cluster, node pools |
| GitOps (Argo CD, Flux) | The cluster syncs itself from a Git repo |
| Blue-green / canary | Switch all traffic at once / send a small share first |

### Observability

| Name | What it is for |
|---|---|
| ★ Logs, metrics, traces | What happened / how much / where the time went |
| Prometheus and Grafana | Collect metrics / show them on dashboards |
| ★ OpenTelemetry | Standard way to emit telemetry. Well supported in .NET |
| SLI / SLO | What you measure / the target you promise |

### Extending Kubernetes

| Name | What it is for |
|---|---|
| CRD (Custom Resource Definition) | Adds a new object type. `ManagedCertificate` is one |
| Operator | A controller that manages a complex app through CRDs |

### Pod statuses you will meet

| Status | Usual meaning | First step |
|---|---|---|
| `ImagePullBackOff` | Wrong image name or tag, or no access to the registry | `kubectl describe pod` |
| `CrashLoopBackOff` | The app starts and keeps crashing | `kubectl logs POD_NAME --previous` |
| `OOMKilled` | Went above the memory limit | Check for a leak, or raise the limit |
| `Pending` | No suitable node | `kubectl describe pod` |
| `CreateContainerConfigError` | Missing ConfigMap or Secret | Check the names |

---

## 19. Senior engineer habits

1. **Start with the simplest option.** For one or two small services, Cloud Run may be a better choice than GKE.
2. **Keep everything in Git.** Use the console to learn and look, not to change production.
3. **Never deploy `latest`.** Use a version or commit SHA, so you know what is running and can roll back.
4. **Prefer a managed database.** Cloud SQL is usually safer than running a database inside the cluster.
5. **Keep pods stateless.** Any pod can be deleted at any time. Store files in Cloud Storage and sessions in Redis or a database.
6. **Set requests on every container.** Without them, scheduling and autoscaling cannot work properly.
7. **Keep secrets out of Git and images.** Use Secret Manager.
8. **Give the least access needed.** One service account per app, with only its own permissions.
9. **Make database changes backward compatible.** Old and new pods run together during a rolling update.
10. **Know how to roll back before you deploy.** `kubectl rollout undo deployment/orders-api`
11. **Plan for upgrades.** GKE upgrades clusters regularly. Two or more replicas and a PDB keep the app available.
12. **Watch the cost.** Idle nodes, forgotten load balancers and heavy logging are common causes of a high bill. Set a budget alert.

**Debug in this order:** `get` -> `describe` (read Events) -> `logs` -> Service endpoints -> Ingress or Gateway health.

---

## 20. Quick revision

- A node is a VM. A node pool is a group of identical nodes.
- GKE has no System/User pool mode. Use taints.
- A taint repels, a toleration allows, a `nodeSelector` directs.
- The web server is inside the container image.
- A Service gives pods a stable address.
- Ingress is the rules. The controller does the work.
- Ingress needs a Service. `ClusterIP` is enough on VPC-native clusters.
- A URL needs a DNS record and a `host` rule.
- External is for the internet. Internal is for the VPC.
- `ingress-nginx` is retired. The nginx web server is not.
- For new projects, prefer Gateway API.

---

## References

- [Ingress NGINX retirement announcement](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/)
