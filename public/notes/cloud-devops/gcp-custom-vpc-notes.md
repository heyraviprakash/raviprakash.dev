---
title: "Custom VPC Networking in GCP"
summary: "Notes on VPCs, subnets, VMs, routes and firewall rules, using one example throughout."
date: "2026-12-27"
topic: "cloud-devops"
tags: ["gcp", "vpc", "networking", "firewall"]
---

## Simple idea

- **VPC** = your **private network** in GCP. It is **global**.
- **Subnet** = a **slice of that network** with its own IP range. It is **regional**.
- **Custom VPC** = you choose the regions and IP ranges yourself, instead of letting GCP create them.

These notes use one example throughout:

| Name | Region | IP range |
|---|---|---|
| `my-vpc` | global | none (the ranges belong to its subnets) |
| `subnet-a` | `us-central1` | `10.0.1.0/24` |
| `subnet-b` | `asia-south1` | `10.0.2.0/24` |

## Contents

1. [Custom VPC and subnet](#1-custom-vpc-and-subnet)
2. [Auto vs custom VPC](#2-auto-vs-custom-vpc)
3. [Create a custom VPC](#3-create-a-custom-vpc)
4. [Region and zone](#4-region-and-zone)
5. [Attach a VM to a subnet](#5-attach-a-vm-to-a-subnet)
6. [Public vs private](#6-public-vs-private)
7. [Routes](#7-routes)
8. [Firewall rules](#8-firewall-rules)
9. [SSH without a jump host (IAP)](#9-ssh-without-a-jump-host-iap)
10. [Clean up](#10-clean-up)
11. [Quick revision](#11-quick-revision)

---

## 1. Custom VPC and subnet

**VPC:** your private network in GCP. It is global, so one VPC can cover every region.

**Subnet:** a slice of that network. It is regional and covers every zone in its region. It holds the IP range, and VMs get their internal IPs from it.

A custom VPC starts empty. You choose the regions and the IP ranges.

```mermaid
flowchart LR
  subgraph VPC["my-vpc (custom mode, global)"]
    subgraph A["subnet-a, us-central1, 10.0.1.0/24"]
      VMA["VM 10.0.1.5"]
    end
    subgraph B["subnet-b, asia-south1, 10.0.2.0/24"]
      VMB["VM 10.0.2.5"]
    end
    VMA <-->|private IP| VMB
  end
```

VMs in different regions of the same VPC can talk over private IPs, as long as a firewall rule allows it.

**Usable IPs:** a `/24` has 256 addresses. GCP reserves 4 (the first two and the last two), which leaves 252.

---

## 2. Auto vs custom VPC

| | Auto mode | Custom mode |
|---|---|---|
| Subnets | One in every region | Only the ones you add |
| IP ranges | Google picks | You pick |
| Range used | Inside `10.128.0.0/9` | Your own plan |
| Good for | Quick tests | Production |

**The `default` network:** new projects usually get one. It is auto mode and comes with some firewall rules already in place.

**Why custom for production?**

- No surprise subnets when Google adds a region.
- Auto mode networks all use the same range, so two of them can't be peered.
- You can plan ranges that don't overlap with your office network.

**Switching:** auto to custom is possible. Custom to auto is not.

---

## 3. Create a custom VPC

### Console

1. Go to **VPC network > VPC networks > Create VPC network**.
2. Name: `my-vpc`
3. Subnet creation mode: **Custom**
4. New subnet: `subnet-a`, `us-central1`, `10.0.1.0/24`
5. Private Google Access: **On**, then **Done**
6. Add the second subnet: `subnet-b`, `asia-south1`, `10.0.2.0/24`
7. Dynamic routing mode: **Regional**, then **Create**

### gcloud (Cloud Shell)

```bash
gcloud compute networks create my-vpc \
  --subnet-mode=custom

gcloud compute networks subnets create subnet-a \
  --network=my-vpc \
  --region=us-central1 \
  --range=10.0.1.0/24 \
  --enable-private-ip-google-access

gcloud compute networks subnets create subnet-b \
  --network=my-vpc \
  --region=asia-south1 \
  --range=10.0.2.0/24 \
  --enable-private-ip-google-access
```

Check it:

```bash
gcloud compute networks subnets list --filter="network:my-vpc"
```

### Plan the ranges first

- Subnet ranges in one VPC can't overlap, even across regions.
- Stay out of `10.128.0.0/9`, because auto mode networks use it.

---

## 4. Region and zone

| Resource | Scope |
|---|---|
| VPC | Global |
| Subnet | Regional |
| VM | Zonal |

**If the subnet already has a region, why pick one for the VM?**

A VM runs in one zone. The subnet tells you the region, but not the zone. In the Console you pick a region and zone first, and it then lists only the subnets in that region.

With `gcloud` you give only the zone. The region comes from it.

**Why this helps:** one subnet can hold VMs in different zones. If `us-central1-a` goes down, a VM in `us-central1-b` keeps running.

---

## 5. Attach a VM to a subnet

A VM joins a subnet through its network interface.

### New VM (Console)

1. Go to **Compute Engine > VM instances > Create instance**.
2. Pick the same region as the subnet, then a zone.
3. Open **Networking > Network interfaces** and expand the interface.
4. Network: `my-vpc`, Subnetwork: `subnet-a`
5. No public IP needed? Set **External IPv4 address** to **None**.
6. Click **Done**, then **Create**.

### New VM (gcloud)

```bash
gcloud compute instances create vm-a \
  --zone=us-central1-a \
  --subnet=subnet-a \
  --no-address
```

`--no-address` means no external IP.

### Move an existing VM from `default` to `my-vpc`

1. Stop the VM.
2. Click **Edit**, then open the interface under **Network interfaces**.
3. Pick `my-vpc` and a subnet in the same region, then **Save**.
4. Start the VM.

The VM stays in its region and zone. Its internal IP changes, because the new subnet has a different range.

### Check it

The internal IP should be `10.0.1.x`. If the subnet isn't in the list, check the region first.

---

## 6. Public vs private

GCP has no "public subnet" or "private subnet" setting.

- **AWS:** the subnet's route table decides.
- **GCP:** it depends on the VM and whether it has an external IP.

| VM in `subnet-a` | Reachable from the internet? |
|---|---|
| Has an external IP | Yes, if a firewall rule allows it |
| No external IP | Not directly |

In GCP, "private subnet" usually just means that no VM in it has an external IP.

**A VM with no external IP still needs to:**

| Need | Use |
|---|---|
| Receive user traffic | Load balancer |
| Reach the internet | Cloud NAT |
| Reach Google APIs | Private Google Access (set on the subnet) |

Cloud NAT for `us-central1`:

```bash
gcloud compute routers create my-router \
  --network=my-vpc \
  --region=us-central1

gcloud compute routers nats create my-nat \
  --router=my-router \
  --region=us-central1 \
  --nat-all-subnet-ip-ranges \
  --auto-allocate-nat-external-ips
```

**To enforce it:** use the organization policy `compute.vmExternalIpAccess` to control which VMs may have an external IP.

---

## 7. Routes

**Route = destination + next hop** (where to go + which way).

You don't create subnet routes, even in a custom VPC. GCP adds one when you add a subnet and removes it when you delete the subnet.

| Destination | Next hop | GCP creates it with |
|---|---|---|
| `10.0.1.0/24` | `my-vpc` | `subnet-a` |
| `10.0.2.0/24` | `my-vpc` | `subnet-b` |
| `0.0.0.0/0` | default internet gateway | the VPC |

### Isn't `10.0.1.0/24` just the subnet's CIDR?

It is the same range, used for a different job:

- **Subnet:** "these IPs belong to my VMs."
- **Route:** "to reach these IPs, stay inside `my-vpc`."

### See the routes

Console: **VPC network > Routes > Effective routes**, then pick the network and region.

```bash
gcloud compute routes list --filter="network:my-vpc"
```

### When do you add your own?

To send traffic a different way, such as through a Classic VPN tunnel or a firewall VM. With Cloud Router, VPN routes are learned dynamically.

### Confused with AWS?

| | AWS (custom VPC) | GCP (custom VPC) |
|---|---|---|
| Subnet to subnet | Local route, automatic | Subnet route, automatic |
| Route table | Associated with a subnet | Nothing to associate |
| Internet route | You add it, plus an internet gateway | Comes with the VPC |

In AWS, a subnet with no explicit association uses the main route table. The "VPC and more" option in the AWS Console creates the public route table and internet route for you.

---

## 8. Firewall rules

A route gives the path. A firewall rule gives the permission. Traffic needs both.

**What a new custom VPC does by default:**

- Incoming (ingress): all blocked, even from `subnet-a` to `subnet-b`
- Outgoing (egress): all allowed

Rules are defined on the VPC but enforced on each VM.

### Rules you usually add

| Allow | Source | Port |
|---|---|---|
| Between subnets | `10.0.0.0/16` | What the app uses |
| SSH through IAP | `35.235.240.0/20` | `tcp:22` |
| Public web VM | `0.0.0.0/0` | `tcp:443` |

```bash
# Ping between subnets. Add your app's ports as needed.
gcloud compute firewall-rules create allow-internal \
  --network=my-vpc \
  --direction=INGRESS \
  --action=ALLOW \
  --rules=icmp \
  --source-ranges=10.0.0.0/16

# SSH through IAP, so port 22 is not open to the internet
gcloud compute firewall-rules create allow-ssh-iap \
  --network=my-vpc \
  --direction=INGRESS \
  --action=ALLOW \
  --rules=tcp:22 \
  --source-ranges=35.235.240.0/20

# HTTPS, only for VMs with the network tag "web"
gcloud compute firewall-rules create allow-https-web \
  --network=my-vpc \
  --direction=INGRESS \
  --action=ALLOW \
  --rules=tcp:443 \
  --source-ranges=0.0.0.0/0 \
  --target-tags=web
```

The `allow-ssh-iap` rule is explained in [section 9](#9-ssh-without-a-jump-host-iap).

### Which rule wins?

- A lower number means higher priority. 100 beats 1000. The default is 1000.
- At the same priority, deny beats allow.
- Replies to allowed traffic pass automatically, because the rules are stateful.

---

## 9. SSH without a jump host (IAP)

The older way to reach a private VM is a jump host (bastion): one extra VM that you log in to first. With IAP (Identity-Aware Proxy) TCP forwarding, you usually don't need one.

```mermaid
flowchart LR
  L["Your laptop"] -->|HTTPS tunnel| I["Google IAP: checks your IAM role"]
  I -->|"tcp:22 from 35.235.240.0/20"| V["vm-a, no external IP"]
```

| | Jump host | IAP tunnel |
|---|---|---|
| Path | Laptop > jump host > VM | Laptop > IAP > VM |
| Extra VM to patch and pay for | Yes | No |
| Public IP | Usually on the jump host | Not needed on any VM |
| Port 22 open to | The internet or your office IP | `35.235.240.0/20` only |
| Who gets in | SSH keys | Google login and IAM role, then SSH |

### What you need

1. The `allow-ssh-iap` firewall rule from [section 8](#8-firewall-rules).
2. The **IAP-secured Tunnel User** role (`roles/iap.tunnelResourceAccessor`) for your user.
3. Permission to log in to the VM itself.

### Connect

```bash
gcloud compute ssh vm-a --zone=us-central1-a --tunnel-through-iap
```

### Not only SSH

You can forward other TCP ports of a private VM to your laptop. For example, PostgreSQL running on `vm-a`:

```bash
gcloud compute firewall-rules create allow-postgres-iap \
  --network=my-vpc \
  --direction=INGRESS \
  --action=ALLOW \
  --rules=tcp:5432 \
  --source-ranges=35.235.240.0/20

gcloud compute start-iap-tunnel vm-a 5432 \
  --local-host-port=localhost:5432 \
  --zone=us-central1-a
```

Keep the tunnel running, then connect your client to `localhost:5432`.

### When is a jump host still useful?

- Your company must record every session in one place.
- You want a simple way to reach Cloud SQL with a private IP from your laptop, without a VPN. The Google docs show a small VM in the VPC, reached through IAP and running the Cloud SQL Auth Proxy.

Even then, give the jump host no public IP and reach it through IAP.

A jump host is not the only way, though:

- Cloud VPN or Cloud Interconnect also gives you a path to a private IP.
- IAP can tunnel to a private IP address or hostname, not only to a VM. This uses a destination group (`--dest-group`) and is most useful for on-premises resources.

**Coming from AWS?** The closest matches are SSM Session Manager and EC2 Instance Connect Endpoint.

---

## 10. Clean up

VMs and Cloud NAT cost money while they exist. Delete in this order, and skip anything you didn't create:

```bash
gcloud compute instances delete vm-a --zone=us-central1-a

gcloud compute routers nats delete my-nat --router=my-router --region=us-central1
gcloud compute routers delete my-router --region=us-central1

gcloud compute firewall-rules delete allow-internal allow-ssh-iap allow-https-web allow-postgres-iap

gcloud compute networks subnets delete subnet-a --region=us-central1
gcloud compute networks subnets delete subnet-b --region=asia-south1

gcloud compute networks delete my-vpc
```

---

## 11. Quick revision

- VPC is global, subnet is regional, VM is zonal.
- Custom VPC: you add the subnets and the allow rules. GCP adds the subnet routes.
- A `/24` gives 252 usable IPs.
- Public or private depends on the VM's external IP, not on the subnet.
- No external IP? Load balancer for traffic in, Cloud NAT for traffic out, Private Google Access for Google APIs.
- Route = path. Firewall rule = permission.
- SSH to a private VM: use IAP, not a jump host with a public IP.

## References

- [VPC networks](https://docs.cloud.google.com/vpc/docs/vpc)
- [Subnets](https://docs.cloud.google.com/vpc/docs/subnets)
- [Create and manage VPC networks](https://docs.cloud.google.com/vpc/docs/create-modify-vpc-networks)
- [Routes](https://docs.cloud.google.com/vpc/docs/routes)
- [VPC firewall rules](https://docs.cloud.google.com/firewall/docs/firewalls)
- [IAP TCP forwarding](https://docs.cloud.google.com/iap/docs/using-tcp-forwarding)
- [IAP TCP forwarding by IP or hostname](https://docs.cloud.google.com/iap/docs/tcp-by-host)
- [Connect to Cloud SQL from outside its VPC](https://docs.cloud.google.com/sql/docs/mysql/connect-to-instance-from-outside-vpc)
- [Move a VM between networks](https://docs.cloud.google.com/compute/docs/instances/migrating-interfaces-between-networks)
- [AWS subnet route tables](https://docs.aws.amazon.com/vpc/latest/userguide/subnet-route-tables.html)

---

Ravi Prakash | Backend Engineer
