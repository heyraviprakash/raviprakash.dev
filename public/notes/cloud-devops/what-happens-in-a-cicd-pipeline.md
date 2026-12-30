---
title: "What Actually Happens in a CI/CD Pipeline"
summary: "Step behind the green checkmark: see every stage a modern pipeline runs from git push to automated tests, container builds, and safe deployment."
date: "2026-11-10"
readTime: 6
topic: "cloud-devops"
tags: ["cicd", "github-actions", "gitlab-ci", "devops"]
---

## Simple idea

- **CI** = every push is **built and tested** automatically.
- **CD** = the tested build is **shipped** to staging or production the same way every time.
- **Pipeline** = the list of steps that does both.

When a pull request shows a green checkmark, it can feel like magic if nobody ever walked you through what ran behind the scenes. In reality, a CI/CD pipeline is simply a clean checklist executed on a fresh temporary machine every time you push code.

## Breaking down CI vs CD

- **Continuous Integration (CI)** automatically builds your project, checks formatting or linting, and runs tests so broken code cannot quietly merge into `main`.
- **Continuous Delivery / Deployment (CD)** takes that verified artifact and ships it to staging or production in a repeatable way — zero manual FTP uploads or forgotten steps.

## A realistic GitHub Actions workflow

Here is a practical pipeline for a .NET service that runs on every pull request and push to `main`:

```yaml
name: Build and Test API

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  verify:
    runs-on: ubuntu-latest

    steps:
      - name: Check out repository
        uses: actions/checkout@v4

      - name: Set up .NET SDK
        uses: actions/setup-dotnet@v4
        with:
          dotnet-version: "9.0.x"

      - name: Restore dependencies
        run: dotnet restore

      - name: Build in Release mode
        run: dotnet build --no-restore -c Release

      - name: Run automated tests
        run: dotnet test --no-build -c Release --verbosity normal
```

## Read the workflow like a recipe

Every pipeline follows the same predictable flow:

1. **Trigger** — what event starts the run (`push`, `pull_request`, manual dispatch).
2. **Runner** — a clean virtual machine (`ubuntu-latest`) created just for this job and discarded afterward.
3. **Steps** — sequential commands that stop immediately if any command exits with a non-zero status code.
4. **Artifacts** — once tests pass on `main`, a follow-up job builds a versioned Docker image and deploys it to your cloud environment.

> Keep secrets (cloud credentials, registry tokens, database URLs) in your CI platform's encrypted secret store — never inside the YAML file itself.

The best pipelines are boring, fast, and identical every single time they run. Start by automating build and tests first; add container publishing and deployment once the feedback loop feels trustworthy.
