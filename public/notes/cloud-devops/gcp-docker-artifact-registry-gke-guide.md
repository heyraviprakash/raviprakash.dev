---
title: "Docker, Artifact Registry and GKE Notes"
summary: "PowerShell notes on taking an ASP.NET Core API from Docker image to Artifact Registry to GKE, with YAML, common errors, and GitHub Actions."
date: "2026-12-23"
readTime: 16
topic: "cloud-devops"
tags: ["docker", "gke", "kubernetes", "gcp", "artifact-registry", "github-actions", "powershell"]
---

## Simple idea

- **Docker** = **packs** your API into an image.
- **Artifact Registry** = **stores** the image.
- **GKE** = **runs** the image and keeps it running.

The whole path: **build → push → deploy → expose → troubleshoot**.

All commands are for PowerShell and are on a single line. Replace names in CAPITALS with your own values. Each command has a heading that says what it is for, and its meaning is written below it.

## Contents

1. [Concepts](#1-concepts)
2. [Tools you need](#2-tools-you-need)
3. [Step by step on Google Cloud](#3-step-by-step-on-google-cloud)
4. [The Kubernetes YAML file](#4-the-kubernetes-yaml-file)
5. [Ports and exposing the app](#5-ports-and-exposing-the-app)
6. [Using any other registry](#6-using-any-other-registry)
7. [Docker login: which way to use](#7-docker-login-which-way-to-use)
8. [Common errors](#8-common-errors)
9. [Commands for troubleshooting](#9-commands-for-troubleshooting)
10. [What is safe to share](#10-what-is-safe-to-share)
11. [Clean up to stop costs](#11-clean-up-to-stop-costs)
12. [Run and troubleshoot the API locally](#12-run-and-troubleshoot-the-api-locally)
13. [Push the API automatically with GitHub Actions](#13-push-the-api-automatically-with-github-actions)

---

## 1. Concepts

| Term | Meaning |
|---|---|
| Image / container | The packaged app / a running copy of it |
| Registry | A place that stores images, like a NuGet feed |
| Artifact Registry | Google's registry, like a private NuGet feed |
| Project | The container for your Google resources and billing, roughly like an Azure subscription or resource group |
| Service account | An identity for an app or machine, like an IIS App Pool identity |
| Cluster / node | The Kubernetes system / one machine in it |
| Pod | The smallest thing Kubernetes runs. It holds your container |
| Deployment | Keeps the number of pods you asked for running |
| Service | A fixed name and address for your pods. **Its name is the hostname** |
| Load balancer | A Service with a public IP |

### How an image address is built

```text
us-central1-docker.pkg.dev / PROJECT_ID / my-repo    / todo-devops-aspnet:1.0.0
registry (with region)       project ID   repository   image:tag
```

---

## 2. Tools you need

| Tool | Needed? | What it does |
|---|---|---|
| Docker CLI | Yes | Builds, tags and pushes images. It comes with Docker Desktop |
| gcloud CLI | Recommended for Google | Creates resources and handles the Google login |
| kubectl | Yes, for Kubernetes | Sends commands to the cluster |
| gke-gcloud-auth-plugin | Yes, for GKE | Lets kubectl log in to a Google cluster |

### Install the gcloud CLI

```powershell
winget install Google.CloudSDK
```

Installs the gcloud CLI on Windows. Open a new terminal afterwards.

### Check the installation

```powershell
gcloud --version
```

Shows the installed version, which proves that the install worked.

---

## 3. Step by step on Google Cloud

### Step 1. Set up Google Cloud (once)

#### Sign in

```powershell
gcloud auth login
```

Signs you in. It opens a browser, you pick your Google account, and the login is saved on your PC. It is like `az login` in Azure.

#### Find your project ID

```powershell
gcloud projects list
```

Shows the projects your account can see. Copy the value from the `PROJECT_ID` column, not `NAME`.

#### Select the project

```powershell
gcloud config set project PROJECT_ID
```

Sets the default project, so later commands know where to work.

#### Check the selected project

```powershell
gcloud config get-value project
gcloud projects describe PROJECT_ID
```

The first command prints the project in use. The second shows its details. `lifecycleState: ACTIVE` means that it is ready.

#### Create a new project, only if you have none

```powershell
gcloud projects create NEW_PROJECT_ID
```

Creates a project. The ID must be unique across all of Google Cloud. Then select it and link billing to it.

#### Turn on Artifact Registry

```powershell
gcloud services enable artifactregistry.googleapis.com
```

Turns on the Artifact Registry service for the project. The project needs billing. Running it again does no harm.

#### Create the image repository

```powershell
gcloud artifacts repositories create my-repo --repository-format=docker --location=us-central1
```

Creates the place where your images are stored. A push does not create it for you.

| Part | Meaning |
|---|---|
| `my-repo` | The name you choose |
| `--repository-format=docker` | It will hold Docker images. Other formats include npm, Maven and Python |
| `--location=us-central1` | The region. It becomes part of the image address |

#### Log Docker in to Google, way 1: save a setting (once)

```powershell
gcloud auth configure-docker us-central1-docker.pkg.dev
```

Tells Docker to ask gcloud for a fresh token whenever it uses this registry. Answer `Y` when it asks. It writes a setting that does not expire, so once is enough.

#### Log Docker in to Google, way 2: use a token

```powershell
gcloud auth print-access-token | docker login us-central1-docker.pkg.dev -u oauth2accesstoken --password-stdin
```

Gets a temporary token from gcloud and logs Docker in with it. Wait for `Login Succeeded`. Each part is explained in step 2, under "If the push says `unauthorized`".

**You need only one way.** Way 1 only saves a setting, so it does not expire. The token in way 2 lasts about an hour, and then you run the command again. Section 7 compares them.

### Step 2. Build and push the image

Run these from the folder that has the API's Dockerfile.

**Before you push:** Docker must be logged in to Google. If you ran `configure-docker` in step 1 (way 1), you are ready and do not need `docker login`. If you skipped it, do it now.

#### Build and push the API

```powershell
docker build -t us-central1-docker.pkg.dev/PROJECT_ID/my-repo/todo-devops-aspnet:1.0.0 .
docker push us-central1-docker.pkg.dev/PROJECT_ID/my-repo/todo-devops-aspnet:1.0.0
```

#### What the parts mean

| Part | Meaning |
|---|---|
| `docker build` | Creates an image by following the Dockerfile |
| `-t ADDRESS:TAG` | Names the image. With the full address, no separate `docker tag` is needed |
| `:1.0.0` | The tag, which is the version of the image |
| `.` | The current folder: Docker looks for the Dockerfile and the app's files here. Do not forget it |
| `docker push` | Uploads the image to the registry named in its address |

#### Or build with a short name and tag it afterwards

```powershell
docker build -t todo-devops-aspnet:1.0.0 .
docker tag todo-devops-aspnet:1.0.0 us-central1-docker.pkg.dev/PROJECT_ID/my-repo/todo-devops-aspnet:1.0.0
docker push us-central1-docker.pkg.dev/PROJECT_ID/my-repo/todo-devops-aspnet:1.0.0
```

The result is the same. `docker tag` gives the image a second name with the full registry address, and the push uses that name.

#### If the push says `unauthorized`

This means Docker has no valid login for this registry. Find your case:

| What you did in step 1 | Why the push fails | What to do |
|---|---|---|
| Neither way 1 nor way 2 | Docker was never logged in to Google | Run way 1 once, then push again |
| Way 1, `configure-docker` | gcloud itself is probably signed out | Run `gcloud auth login`, then push again. No `docker login` is needed |
| Way 2, `docker login` with a token | The token has probably expired. It lasts about an hour | Run the commands below, or switch to way 1 |

**Way 2 only: log in again, then repeat the push**

```powershell
gcloud auth print-access-token | docker login us-central1-docker.pkg.dev -u oauth2accesstoken --password-stdin
docker push us-central1-docker.pkg.dev/PROJECT_ID/my-repo/todo-devops-aspnet:1.0.0
```

| Part | Meaning |
|---|---|
| `gcloud auth print-access-token` | Prints a temporary token for your Google account |
| The pipe character | Passes that token to the next command, so you never copy it |
| `docker login us-central1-docker.pkg.dev` | Logs Docker in to this registry. Without an address it would be Docker Hub |
| `-u oauth2accesstoken` | The literal username. Type it exactly as it is, not your email |
| `--password-stdin` | Reads the password from the pipe, so it does not stay in the terminal history |

Wait for `Login Succeeded` before you push. Section 7 explains the other way to log in.

#### Check that the image arrived

```powershell
gcloud artifacts docker images list us-central1-docker.pkg.dev/PROJECT_ID/my-repo --include-tags
```

Lists the images in the repository. `--include-tags` also shows their versions.

#### Download an image to test it

```powershell
docker pull us-central1-docker.pkg.dev/PROJECT_ID/my-repo/todo-devops-aspnet:1.0.0
```

Downloads the image with **your** login. If it works, the image's name and tag are right.

### Step 3. Let the cluster pull images (once)

Your own login does not help the cluster. `docker pull` in Cloud Shell uses **your account**, but a pod's image is pulled with the **cluster's service account**. In .NET terms, your login can open the database, but the site on IIS uses its App Pool identity.

#### Find the cluster's service account

```powershell
gcloud iam service-accounts list --project=PROJECT_ID
```

Lists the project's service accounts. The default one ends in `-compute@developer.gserviceaccount.com`. Google creates it, so you do not have to.

#### Give it read access

```powershell
gcloud artifacts repositories add-iam-policy-binding my-repo --project=PROJECT_ID --location=us-central1 --member="serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com" --role="roles/artifactregistry.reader"
```

Lets the cluster's service account read images from `my-repo`.

| Part | Meaning |
|---|---|
| `add-iam-policy-binding my-repo` | Adds one permission rule to this repository and keeps the existing rules |
| `--project` | The project that holds the repository |
| `--location` | The repository's region |
| `--member` | **Who** gets access. `serviceAccount:` means an app identity. A person would be `user:` |
| `--role` | **What** they can do. `reader` can view and pull images, but not push or delete |

#### See the project number

`PROJECT_NUMBER` is the project **number**, which Google generates. It is different from the project **ID**. To see it:

```powershell
gcloud projects describe PROJECT_ID --format="value(projectNumber)"
```

`describe` shows the project's details, and `--format` prints only the number.

In Cloud Shell, which uses Bash, you can save the number in a variable and print it:

```bash
PROJECT_NUMBER=$(gcloud projects describe PROJECT_ID --format="value(projectNumber)")
echo $PROJECT_NUMBER
```

`$( ... )` runs the command and keeps its result. This does not work in PowerShell.

#### Check the access

```powershell
gcloud artifacts repositories get-iam-policy my-repo --project=PROJECT_ID --location=us-central1
```

Shows who has access to the repository. Use it to check that the role was added.

### Step 4. Connect kubectl to the cluster (once)

#### Install kubectl and the login plugin

```powershell
gcloud components install kubectl gke-gcloud-auth-plugin
```

Installs kubectl and the GKE login plugin. If it asks for permission, run PowerShell as administrator. Open a new terminal afterwards.

#### Check the tools

```powershell
kubectl version --client
gke-gcloud-auth-plugin --version
```

Check that both tools are installed. `--client` shows only your PC's version, without contacting the cluster.

#### Find your cluster

```powershell
gcloud container clusters list
```

Lists your clusters. Take the name and location for the next command from here.

#### Connect to the cluster

```powershell
gcloud container clusters get-credentials CLUSTER_NAME --location=CLUSTER_LOCATION
```

Saves the cluster's address and login details on your PC, so kubectl knows where to send commands.

#### Check which cluster is in use

```powershell
kubectl config current-context
```

Shows which cluster kubectl is using now. A GKE cluster's name starts with `gke_`.

#### Check the connection

```powershell
kubectl get nodes
```

Lists the cluster's machines, which proves that the connection works. On an Autopilot cluster the list can be empty when nothing is running.

### Step 5. Deploy the API

#### Apply the YAML file

```powershell
kubectl apply -f "PATH\TO\k8s\todo-devops-aspnet.yaml"
```

| Part | Meaning |
|---|---|
| `kubectl apply` | Makes the cluster match the YAML file. It creates what is missing and updates what changed |
| `-f "PATH"` | The file to use. Give a folder path to apply every YAML file in it, as in the last command of section 4 |

The path must end with `.yaml"`, with no `\` after it.

The API's Service is named `todo-devops-aspnet-api-service`. Other pods call the API by that name, on port `80`. Section 4 explains the file.

#### Test a file without changing anything

```powershell
kubectl apply -f "PATH\TO\k8s\todo-devops-aspnet.yaml" --dry-run=server
```

`--dry-run=server` asks the cluster to check the file but not save it.

#### See what a YAML file created

```powershell
kubectl get -f "PATH\TO\k8s\todo-devops-aspnet.yaml"
```

Shows the status of only the items in this file.

### Step 6. Check and open the app

#### Check the pods

```powershell
kubectl get pods
```

Lists the pods and their status. You want `Running`.

#### Watch the pods live

```powershell
kubectl get pods -w
```

`-w` means watch: each change appears as it happens. Press Ctrl+C to stop.

#### Find the public IP

```powershell
kubectl get services
```

Lists the Services with their names, ports and IPs. A Service has a public IP only if its type is `LoadBalancer`. The IP shows `<pending>` at first. Then open `http://EXTERNAL-IP/api/to-do`, not `https`.

The API's Service in section 4 is `ClusterIP`, so it has no public IP. Use the next command to open it from your PC.

#### Open the API from your PC, without a public IP

```powershell
kubectl port-forward service/todo-devops-aspnet-api-service 8080:80
```

Connects port `8080` on your PC to port `80` of the Service. Open `http://localhost:8080/api/to-do` while the command is running. Press Ctrl+C to stop.

#### Wait for the public IP

```powershell
kubectl get service SERVICE_NAME -w
```

Watches one Service until `EXTERNAL-IP` changes from `<pending>` to an address.

### Step 7. Release a new version

Example: the API goes from `1.0.0` to `1.0.1`.

```powershell
docker build -t us-central1-docker.pkg.dev/PROJECT_ID/my-repo/todo-devops-aspnet:1.0.1 .
docker push us-central1-docker.pkg.dev/PROJECT_ID/my-repo/todo-devops-aspnet:1.0.1
```

Build and push with a **new tag**, change the tag on the `image:` line in the YAML, then run the same `kubectl apply` command again.

---

## 4. The Kubernetes YAML file

This is the YAML from my practice project. The Deployment runs the pod, and the Service gives it a fixed name inside the cluster.

```yaml
# Deployment and Service for the ToDo API.
# No namespace is set: choose one with `kubectl apply -n <namespace> -f k8s/`.
apiVersion: apps/v1
kind: Deployment
metadata:
  name: todo-devops-aspnet-api
  labels:
    app.kubernetes.io/name: todo-devops-aspnet-api
    app.kubernetes.io/component: api
spec:
  # Keep at 1: todos are stored in process memory, so each replica would hold
  # different data. Raise this only after moving storage to a database.
  replicas: 1
  revisionHistoryLimit: 5
  # Mark the rollout as failed if the new pod is not ready in time
  progressDeadlineSeconds: 180
  strategy:
    type: RollingUpdate
    rollingUpdate:
      # Start the new pod before stopping the old one, for no downtime.
      # Both serve briefly during a rollout, and todos reset to the seed data.
      maxSurge: 1
      maxUnavailable: 0
  selector:
    # Immutable after creation
    matchLabels:
      app.kubernetes.io/name: todo-devops-aspnet-api
  template:
    metadata:
      labels:
        app.kubernetes.io/name: todo-devops-aspnet-api
        app.kubernetes.io/component: api
    spec:
      # The app does not call the Kubernetes API
      automountServiceAccountToken: false
      # Covers the 5s preStop delay plus .NET's 30s default shutdown timeout
      terminationGracePeriodSeconds: 40
      securityContext:
        runAsNonRoot: true
        runAsUser: 1654 # "app" user in the .NET base image
        runAsGroup: 1654
        seccompProfile:
          type: RuntimeDefault
      containers:
        - name: todo-devops-aspnet-api
          # For a remote cluster, use <registry>/todo-devops-aspnet:<version>.
          # Use a new tag per build so rollouts and rollbacks work.
          image: us-central1-docker.pkg.dev/PROJECT_ID/my-repo/my-api:3.0.0
          imagePullPolicy: IfNotPresent
          ports:
            - name: http
              containerPort: 8080
          env:
            - name: ASPNETCORE_ENVIRONMENT
              value: Production
            # Browser origin allowed by CORS: no trailing slash. Replace with the
            # real UI address when deployed; add more as __1, __2, ...
            - name: Cors__AllowedOrigins__0
              value: http://UI_ADDRESS
          resources:
            # Starting values: tune from real usage.
            # No CPU limit, to avoid throttling; memory is capped.
            requests:
              cpu: 100m
              memory: 128Mi
            limits:
              memory: 256Mi
          # Up to 60s to start before the other probes begin
          startupProbe:
            httpGet:
              path: /api/to-do
              port: http
            periodSeconds: 2
            timeoutSeconds: 2
            failureThreshold: 30
          # Failing removes the pod from the Service without restarting it
          readinessProbe:
            httpGet:
              path: /api/to-do
              port: http
            periodSeconds: 5
            timeoutSeconds: 2
            failureThreshold: 3
          # Failing restarts the container, which loses its todos, so this only
          # checks that the port accepts connections
          livenessProbe:
            tcpSocket:
              port: http
            periodSeconds: 10
            timeoutSeconds: 2
            failureThreshold: 3
          lifecycle:
            preStop:
              # Let the Service stop routing here before shutdown begins
              sleep:
                seconds: 5
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
          volumeMounts:
            # .NET writes diagnostics files to /tmp
            - name: tmp
              mountPath: /tmp
      volumes:
        - name: tmp
          emptyDir:
            sizeLimit: 64Mi
---
apiVersion: v1
kind: Service
metadata:
  name: todo-devops-aspnet-api-service
  labels:
    app.kubernetes.io/name: todo-devops-aspnet-api
    app.kubernetes.io/component: api
spec:
  # Internal only. Use an Ingress/Gateway or type: LoadBalancer for outside access.
  type: ClusterIP
  selector:
    app.kubernetes.io/name: todo-devops-aspnet-api
  ports:
    - name: http
      port: 80
      targetPort: http
      protocol: TCP
```

### The names to remember

| Item | Name |
|---|---|
| Deployment | `todo-devops-aspnet-api` |
| Service, which is the hostname | `todo-devops-aspnet-api-service` |
| Address for other pods in the same namespace | `todo-devops-aspnet-api-service:80` |

### Basic lines

| Line | Meaning |
|---|---|
| `kind` | What to create |
| `metadata: name` | Its name |
| `labels` | Tags on the item, used to find and group things |
| `selector` | How the Deployment and Service find their pods. It must match the pod's labels. On a Deployment it cannot be changed later |
| `replicas: 1` | How many pods to run. Keep it at 1, because the todos are stored in the pod's memory |
| `image` | The full address of the image, with its tag |
| `imagePullPolicy: IfNotPresent` | Downloads the image only if the node does not have that tag. So use a new tag for each build |
| `---` | Separates two items in one file |

### Release settings

| Line | Meaning |
|---|---|
| `revisionHistoryLimit: 5` | Keeps the last 5 old versions, so you can go back |
| `progressDeadlineSeconds: 180` | Marks the release as failed if the new pod is not ready in 3 minutes |
| `maxSurge: 1` and `maxUnavailable: 0` | Starts the new pod before stopping the old one, so there is no downtime |
| `preStop: sleep: 5` | Waits 5 seconds before shutdown, so new requests stop arriving first |
| `terminationGracePeriodSeconds: 40` | The most time the pod gets to shut down |

The todos go back to the seed data on each release or restart, because they are only in memory.

### App settings and resources

| Line | Meaning |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | Runs the app with its Production settings |
| `Cors__AllowedOrigins__0` | The web address whose pages may call the API from a browser. `__` works like `:` in `appsettings.json`, so this is `Cors:AllowedOrigins:0`. Write it without a `/` at the end |
| `requests` | What the pod reserves: `100m` is a tenth of a CPU |
| `limits: memory: 256Mi` | The most memory it may use. Above this it is stopped with `OOMKilled` |

If that web address changes, update the CORS value and apply the file again.

### Health checks

| Probe | What it checks | If it fails |
|---|---|---|
| `startupProbe` | `/api/to-do` answers, for up to 60 seconds | The container restarts |
| `readinessProbe` | `/api/to-do` answers, every 5 seconds | The pod gets no requests until it recovers |
| `livenessProbe` | The port accepts connections, every 10 seconds | The container restarts, and the todos are lost |

### Security settings

| Line | Meaning |
|---|---|
| `automountServiceAccountToken: false` | Gives the pod no Kubernetes login, because the app does not need one |
| `runAsNonRoot` and `runAsUser: 1654` | Runs as the normal `app` user, not as root |
| `seccompProfile: RuntimeDefault` | Blocks risky system calls |
| `allowPrivilegeEscalation: false` | The app cannot get more rights later |
| `readOnlyRootFilesystem: true` | The app cannot change files in the container |
| `capabilities: drop: ["ALL"]` | Removes all special Linux rights |
| `volumes` and `volumeMounts` | Give the app a writable `/tmp`, because the rest is read-only |

### Ports in this file

| Line | Meaning |
|---|---|
| `containerPort: 8080`, named `http` | The port the app listens on |
| `port: 80` | The port that other pods call |
| `targetPort: http` | Sends requests to the port named `http`, which is `8080` |
| `type: ClusterIP` | Reachable only inside the cluster. `LoadBalancer` gives a public IP |

### Before you apply it

- **The image must exist.** This file uses `my-api:3.0.0`. The pipeline in section 13 pushes `todo-devops-aspnet`. To run a pipeline image, change the line to `image: us-central1-docker.pkg.dev/PROJECT_ID/my-repo/todo-devops-aspnet:COMMIT_SHA`.
- **Names decide what is updated.** If an API Deployment with an older name is still running, this file creates a second one next to it. Check with `kubectl get deployments,services`.

To choose a namespace, add `-n`:

```powershell
kubectl apply -n NAMESPACE -f "PATH\TO\k8s"
```

Without `-n`, the current namespace is used, which is normally `default`.

---

## 5. Ports and exposing the app

| Field | Meaning | Value here |
|---|---|---|
| Port | The port on which the Service receives requests | `80`, so the address needs no port |
| Target port | The port the app listens on inside the container | `8080` for .NET 8 and later, `80` for .NET 7 and older |
| Protocol | The network protocol | `TCP` |
| Service type | Who can reach it | `Load balancer` for public, `ClusterIP` for inside the cluster |

### Find the target port

```powershell
kubectl logs deployment/DEPLOYMENT_NAME
```

Shows the app's log. A line such as `Now listening on: http://[::]:8080` tells you the target port.

If you leave the target port blank in the console, it becomes the same as the port. With port `80`, a .NET 8 app would then not open.

### Create a Service with one command

You don't need this if you applied the YAML in section 4, because it already creates this Service.

```powershell
kubectl expose deployment todo-devops-aspnet-api --name=todo-devops-aspnet-api-service --port=80 --target-port=8080
```

Creates a Service for an existing Deployment without a YAML file.

| Part | Meaning |
|---|---|
| `expose deployment todo-devops-aspnet-api` | The Deployment whose pods the Service sends requests to |
| `--name` | The Service's name, which becomes the hostname |
| `--port` | The port other pods call. Here it is `80` |
| `--target-port` | The port the API listens on |

It is reachable only inside the cluster, because no `--type=LoadBalancer` is given.

---

## 6. Using any other registry

The four actions stay the same for every registry: **log in, build, tag, push**. Only the login and the image address change.

### Example with Docker Hub

```powershell
docker login -u myuser
docker build -t my-api:1.0.0 .
docker tag my-api:1.0.0 myuser/my-api:1.0.0
docker push myuser/my-api:1.0.0
```

| Command | Meaning |
|---|---|
| `docker login -u myuser` | Logs in to Docker Hub, because no registry address is given. You can paste an access token as the password |
| `docker build -t my-api:1.0.0 .` | Builds the image with a short local name |
| `docker tag OLD NEW` | Gives the same image a second name that includes the registry address. It does not copy the image |
| `docker push` | Uploads it to the registry in that name |

### Login details for each registry

| Registry | Log in to | Username | Password |
|---|---|---|---|
| Google | `us-central1-docker.pkg.dev` | `oauth2accesstoken` | Output of `gcloud auth print-access-token` |
| Docker Hub | Leave blank | Your username | Access token |
| GitHub | `ghcr.io` | Your username | Classic token with `write:packages` |
| Azure | `myreg.azurecr.io` | Service principal ID | Its secret |
| AWS ECR | `ACCOUNT.dkr.ecr.REGION.amazonaws.com` | `AWS` | Output of `aws ecr get-login-password` |

### Image address for each registry

| Registry | Image address |
|---|---|
| Google | `us-central1-docker.pkg.dev/PROJECT_ID/my-repo/my-api:1.0.0` |
| Docker Hub | `myuser/my-api:1.0.0` |
| GitHub | `ghcr.io/OWNER/my-api:1.0.0` |
| Azure | `myreg.azurecr.io/my-api:1.0.0` |
| AWS ECR | `ACCOUNT.dkr.ecr.REGION.amazonaws.com/my-api:1.0.0` |

On Google and AWS ECR, create the repository before the first push.

<!-- HIDDEN: delete this line and the END HIDDEN line to show this section

### Optional: one script for any registry

Save this as `push.ps1` in the folder that has the Dockerfile. It logs in, builds and pushes, and stops if a step fails.

```powershell
param(
  [Parameter(Mandatory)] [string]$Registry,
  [Parameter(Mandatory)] [string]$Image,
  [Parameter(Mandatory)] [string]$User,
  [string]$Tag = "1.0.0"
)
$full = "$Registry/${Image}:$Tag"
$env:REGISTRY_PASSWORD | docker login $Registry -u $User --password-stdin
if ($LASTEXITCODE) { exit 1 }
docker build -t $full .
if ($LASTEXITCODE) { exit 1 }
docker push $full
exit $LASTEXITCODE
```

Run it for Google:

```powershell
$env:REGISTRY_PASSWORD = gcloud auth print-access-token
.\push.ps1 -Registry us-central1-docker.pkg.dev -Image PROJECT_ID/my-repo/todo-devops-aspnet -User oauth2accesstoken -Tag 1.0.0
```

The first line keeps the token in an environment variable for this terminal only. For Docker Hub, use `docker.io` as the registry.

END HIDDEN -->

---

## 7. Docker login: which way to use

Both ways let Docker push to Google. **You need only one of them.**

| | `docker login` with a token | `gcloud auth configure-docker` |
|---|---|---|
| How often | Again after about an hour | Once |
| Works with | Every registry | Google registries only |
| Use it when | You push to another registry, or want a quick one-time login | You push to Google from your own PC |

### Can you use `docker login` the first time?

Yes. The notes use `configure-docker` so that you don't have to log in again every hour.

### Can you use `configure-docker` when the push fails?

Yes, if you have not run it before. If you have, running it again changes nothing. The problem is then usually gcloud's own login:

```powershell
gcloud auth list
```

Shows your signed-in Google accounts. The one with `*` is active.

```powershell
gcloud auth login
```

Signs in again. Then repeat the push.

### Login without gcloud

Create a service account with the Artifact Registry Writer role in the Google Cloud console, download its JSON key, then run:

```powershell
Get-Content key.json -Raw | docker login us-central1-docker.pkg.dev -u _json_key --password-stdin
```

`Get-Content key.json -Raw` reads the key file as one piece of text, and `_json_key` is the literal username. The key is a long-lived password, so never commit it to Git. The gcloud login is safer.

---

## 8. Common errors

| Error | Cause | Fix |
|---|---|---|
| No permission on project | Project ID was missing a character | Use the full ID from `gcloud projects list` |
| Multi-line command failed | `\` continues a line only in Bash | Use one line |
| `ImagePullBackOff`, 403 | The cluster couldn't read the registry | Section 3, step 3, then restart the Deployment |
| `directory name is invalid` | Extra `\` after `.yaml` | Remove it |
| `unauthorized` on push | Login most likely expired after about an hour | Section 3, step 2, or section 7 |
| `CrashLoopBackOff` | The app starts and then stops, again and again | Read the log with `kubectl logs POD_NAME --previous` |

### Common causes of `CrashLoopBackOff`

| What you see | Cause | Fix |
|---|---|---|
| `Liveness probe failed` | The health check uses the wrong port or path | Match it to the app's port |
| `OOMKilled` | Not enough memory | Raise the memory limit in the YAML |
| `exec format error` | The image was built for a different CPU type | Rebuild with `docker build --platform linux/amd64` |
| A .NET exception | A missing setting or connection string | Add it under `env:` in the YAML |

### When the API is scaled to 0

Setting the API's scale to 0 stops its pods but does not delete its Service. The API then answers no requests until you scale it back to 1.

---

## 9. Commands for troubleshooting

### List the Deployments

```powershell
kubectl get deployments
```

Lists the Deployments. `0/0` means that it is scaled to 0.

### Read the log of a crashed pod

```powershell
kubectl logs POD_NAME --previous
```

Shows the log of the container that crashed. Leave out `--previous` to see the current one.

### See a pod's details and events

```powershell
kubectl describe pod POD_NAME
```

Shows the pod's details. The events at the end explain most image, health check and memory problems.

In Cloud Shell, you can show only the last 20 lines:

```bash
kubectl describe pod POD_NAME | tail -20
```

### Restart an app

```powershell
kubectl rollout restart deployment DEPLOYMENT_NAME
```

Replaces the pods with new ones. Use it after you fix a permission or a Service.

### Start or stop an app

```powershell
kubectl scale deployment DEPLOYMENT_NAME --replicas=1
```

Sets how many pods run. `0` stops the app, and `1` starts it again.

### Change a setting without a new image

```powershell
kubectl set env deployment/todo-devops-aspnet-api NAME=VALUE
```

Sets an environment variable on the Deployment and restarts its pods. Put the same value under `env:` in the YAML, or the next `kubectl apply` can bring the old value back.

### Find everything related to the API

```powershell
kubectl get deployments,services --all-namespaces | findstr todo
```

Finds everything with `todo` in its row. `--all-namespaces` searches the whole cluster, and `findstr` keeps only the matching lines. The first column is the namespace.

### Check that a file exists

```powershell
Test-Path "PATH\TO\k8s\todo-devops-aspnet.yaml"
```

Prints `True` if the file exists.

### See the files in a folder

```powershell
dir "PATH\TO\k8s"
```

Lists the files, so you can check a YAML file's exact name and extension.

---

## 10. What is safe to share

**Safe to share**

- Service account email
- Project ID and project number
- Image name

**Never share, in chat or in Git**

- Service account JSON key
- Output of `gcloud auth print-access-token`
- Passwords
- The Docker `config.json` file

### If a JSON key leaks

```powershell
gcloud iam service-accounts keys list --iam-account=SERVICE_ACCOUNT_EMAIL
gcloud iam service-accounts keys delete KEY_ID --iam-account=SERVICE_ACCOUNT_EMAIL
```

The first command lists the account's keys. The second deletes the leaked one, which stops working. Then create a new key if you still need one.

---

## 11. Clean up to stop costs

The cluster and load balancers can keep costing money. Delete them when you are finished.

### Delete what a YAML file created

```powershell
kubectl delete -f "PATH\TO\k8s\todo-devops-aspnet.yaml"
```

Deletes everything that this YAML file describes.

### Delete one Service

```powershell
kubectl delete service SERVICE_NAME
```

Deletes one Service. If it is a load balancer, its public IP goes too.

### Delete the whole cluster

```powershell
gcloud container clusters delete CLUSTER_NAME --location=CLUSTER_LOCATION
```

**Warning:** deletes the cluster and everything running in it.

---

## 12. Run and troubleshoot the API locally

These steps use only Docker on your PC, without Google Cloud.

### Step 1. Build the image

Run this from the folder that has the API's Dockerfile.

```powershell
docker build -t todo-devops-aspnet:1.2.0 .
```

### Step 2. Run the API in a container

```powershell
docker run -d --name todo-api -p 8080:8080 todo-devops-aspnet:1.2.0
```

Open `http://localhost:8080/api/to-do`.

| Part | Meaning |
|---|---|
| `-d` | Runs in the background |
| `--name todo-api` | The container's name |
| `-p 8080:8080` | PC port : container port |
| `todo-devops-aspnet:1.2.0` | The image to run. It always comes after the options |

To pass a setting, add `-e NAME=VALUE` before the image name.

### Step 3. After a code change

An old container does not pick up new code. Build a new image and create a new container:

```powershell
docker build -t todo-devops-aspnet:1.2.1 .
docker rm -f todo-api
docker run -d --name todo-api -p 8080:8080 todo-devops-aspnet:1.2.1
```

### Everyday commands

| Command | What it does |
|---|---|
| `docker images` | Lists all images |
| `docker ps` | Lists running containers |
| `docker ps -a` | Also lists stopped containers |
| `docker logs todo-api` | Shows the logs, including errors |
| `docker logs -f todo-api` | Shows live logs. Press Ctrl+C to exit |
| `docker exec -it todo-api sh` | Opens a shell inside the container, if the image has one |
| `docker stop todo-api` | Stops the container |
| `docker start todo-api` | Starts the same container again |
| `docker rm -f todo-api` | Deletes the container, even if it is running |
| `docker rmi todo-devops-aspnet:1.2.0` | Deletes the image |

### Local errors and fixes

When something fails, run `docker ps -a` first, then `docker logs CONTAINER_NAME`.

| Error | Cause | Fix |
|---|---|---|
| `port is already allocated` or `ports are not available` | The PC port is busy | Change the left port, such as `-p 8081:8080` |
| `container name is already in use` | A container with that name exists | `docker rm -f todo-api` |
| `Exited (1)` | The container crashed at start | Read `docker logs CONTAINER_NAME` |

---

## 13. Push the API automatically with GitHub Actions

When code reaches `main`, GitHub runs the tests, builds the image and pushes it to Artifact Registry. It does not deploy to GKE. The workflow file is `.github/workflows/push-to-gar.yml` in the `todo-devops-aspnet` repo.

### How the login works

There is no JSON key. This is called **Workload Identity Federation**: GitHub gives the job a short-lived signed token, Google checks that it came from your repo, and then lets the job act as a service account. It is like a federated credential on an Azure app registration.

You don't need to memorise this section. The setup is done once, and the official pages are linked at the end.

#### The parts, as an office building

| Part | Created in command | Like |
|---|---|---|
| Service account `github-gar-pusher` | 2 | The pass that opens doors |
| Push permission | 3 | The door that the pass opens: `my-repo` |
| Pool `github-pool` | 4 | The visitors' register, empty at first |
| Provider `github-provider` | 5 | The guard's rule: which ID card is valid |
| Permission for the repo | 6 | The visitor may use the pass |

The chain is: GitHub repo → service account → `my-repo`. Command 6 makes the first link and command 3 makes the second, so both are needed.

#### What happens in each run

1. GitHub gives the job a signed token that says which repo it runs for.
2. Google checks the token with the rules from command 5.
3. Because of command 6, the job gets a short-lived access token for the service account.
4. Because of command 3, that token can push the image to `my-repo`.

GitHub only proves **who** is calling. Google decides **what** they may do. It is like a passport and a visa: one country issues the passport, and another gives the visa.

#### How Google checks GitHub's token

The token is a JWT. Google's Security Token Service (STS) checks it, much like `AddJwtBearer` in .NET.

| Claim | Question |
|---|---|
| `iss` | Is it from the `--issuer-uri` in command 5? |
| Signature | Did GitHub really sign it? |
| `aud` | Was it made for this provider? |
| `exp` | Is it still valid? |
| `repository_id` | Is it `REPO_ID`? This is the `--attribute-condition` |

If one check fails, the token is rejected. GitHub signs with a private key that only it has. Google checks with GitHub's [public key](https://token.actions.githubusercontent.com/.well-known/jwks), which anyone can see. If someone changes the token, the signature no longer matches.

The issuer check alone is not enough, because GitHub can give a token to any repo's workflow. The condition is what limits access to your repo.

#### What is permanent and what expires

| Item | How long it lasts |
|---|---|
| Service account, pool, provider and permissions | Until you delete them |
| Images in Artifact Registry | Until you delete them |
| GitHub's token | A few minutes |
| Google's access token | Up to 1 hour by default |

Every run gets new tokens by itself, so you never repeat the setup.

### One-time setup

Run these six commands in order, before the first run of the workflow.

#### 1. Turn on the APIs

```powershell
gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com cloudresourcemanager.googleapis.com --project=PROJECT_ID
```

Turns on the services that check GitHub's token and issue a Google token.

#### 2. Create a service account for GitHub

```powershell
gcloud iam service-accounts create github-gar-pusher --project=PROJECT_ID --display-name="GitHub GAR pusher"
```

Creates the identity that the workflow uses.

#### 3. Let it push to my-repo

```powershell
gcloud artifacts repositories add-iam-policy-binding my-repo --project=PROJECT_ID --location=us-central1 --member="serviceAccount:github-gar-pusher@PROJECT_ID.iam.gserviceaccount.com" --role="roles/artifactregistry.writer"
```

`writer` can push and pull images, only in `my-repo`.

#### 4. Create the pool

```powershell
gcloud iam workload-identity-pools create github-pool --project=PROJECT_ID --location=global --display-name="GitHub pool"
```

A pool is a group for identities that come from outside Google.

#### 5. Tell Google to trust GitHub, for this repo only

```powershell
gcloud iam workload-identity-pools providers create-oidc github-provider --project=PROJECT_ID --location=global --workload-identity-pool=github-pool --issuer-uri="https://token.actions.githubusercontent.com" --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" --attribute-condition="assertion.repository_id=='REPO_ID'"
```

| Part | Meaning |
|---|---|
| `--issuer-uri` | Who signs the tokens: GitHub Actions |
| `--attribute-mapping` | Copies values from GitHub's token to names Google understands |
| `--attribute-condition` | Refuses every other repo. `REPO_ID` is the numeric ID of your GitHub repo. To see it: `gh api repos/OWNER/REPO --jq .id` |

#### 6. Let the repo use the service account

```powershell
gcloud iam service-accounts add-iam-policy-binding github-gar-pusher@PROJECT_ID.iam.gserviceaccount.com --project=PROJECT_ID --role="roles/iam.workloadIdentityUser" --member="principalSet://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/github-pool/attribute.repository_id/REPO_ID"
```

Connects the repo to the service account from command 2.

| Part | Meaning |
|---|---|
| `add-iam-policy-binding` | Adds one permission and keeps the existing ones |
| `github-gar-pusher@...` | **On what**: this service account |
| `--role` | **What**: `workloadIdentityUser` lets an outside identity use the service account |
| `--member` | **Who**: your GitHub repo |

The `--member` value reads like a REST route, in name/value pairs separated by `/`:

| Name | Value |
|---|---|
| `principalSet://` | A group of identities. A single one would be `principal://` |
| `projects` | `PROJECT_NUMBER`. It must be the project **number**, not the ID |
| `locations` | `global` |
| `workloadIdentityPools` | `github-pool`, from command 4 |
| `attribute.repository_id` | `REPO_ID`. The attribute was mapped in command 5 |

Keep the whole value on one line, without spaces.

#### Check the setup

```powershell
gcloud iam service-accounts get-iam-policy github-gar-pusher@PROJECT_ID.iam.gserviceaccount.com --project=PROJECT_ID
```

The output should show `roles/iam.workloadIdentityUser` and your `principalSet://...` value.

```powershell
gcloud iam workload-identity-pools providers describe github-provider --project=PROJECT_ID --location=global --workload-identity-pool=github-pool
```

Shows the provider with its issuer, mapping and condition.

### Which tags are pushed

| Tag | Use |
|---|---|
| The full commit SHA | Unique for each commit. Use this one in the Kubernetes YAML |
| `latest` | Always the newest image. Handy for a quick local pull |

### If the workflow fails

| Error | Likely cause | Fix |
|---|---|---|
| `invalid_target` | The pool or provider does not exist | Commands 4 and 5 |
| `unauthorized_client` or attribute condition error | The repo ID does not match | Check command 5 |
| `iam.serviceAccounts.getAccessToken` denied | The repo may not use the service account | Command 6 |
| `artifactregistry.repositories.uploadArtifacts` denied | No push permission | Command 3 |

New permissions can take a few minutes to work. Wait, then choose **Re-run jobs** in the Actions tab.

### Stop GitHub's access

```powershell
gcloud iam workload-identity-pools providers update-oidc github-provider --project=PROJECT_ID --location=global --workload-identity-pool=github-pool --disabled
```

New runs can no longer log in. A token that was already issued works until it expires. Run the same command with `--no-disabled` to turn it on again.

### Official documentation

| Topic | Page |
|---|---|
| What pools, providers, mappings and conditions are | [Workload Identity Federation](https://docs.cloud.google.com/iam/docs/workload-identity-federation) |
| The setup steps for GitHub Actions | [Federation with deployment pipelines](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines) |
| Change, disable or delete a pool or provider | [Manage pools and providers](https://docs.cloud.google.com/iam/docs/manage-workload-identity-pools-providers) |
| Every option of command 5 | [create-oidc reference](https://docs.cloud.google.com/sdk/gcloud/reference/iam/workload-identity-pools/providers/create-oidc) |
| GitHub's side of the setup | [OIDC in Google Cloud Platform](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-google-cloud-platform) |
| What is inside GitHub's token | [OIDC reference](https://docs.github.com/en/actions/reference/security/oidc) |
| The login step in the workflow | [google-github-actions/auth](https://github.com/google-github-actions/auth) |

For help with any command in the terminal, add `--help` to it.
