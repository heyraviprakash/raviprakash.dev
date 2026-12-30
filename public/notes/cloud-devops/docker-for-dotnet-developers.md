---
title: "Docker for .NET Developers"
summary: "Package an ASP.NET Core application into a small, secure, production-ready container using multi-stage builds."
date: "2026-12-01"
readTime: 6
topic: "cloud-devops"
tags: ["docker", "dotnet", "containers", "devops"]
---

## Simple idea

- **Image** = your app **packed together with everything it needs** to run.
- **Container** = a **running copy** of that image.
- **Multi-stage build** = build with the big SDK image, then ship only the result in a small runtime image.

If you have ever heard "it works on my machine" right before a release, containers solve that problem directly. With Docker, your application travels together with the exact .NET runtime and OS dependencies it expects.

## Why multi-stage builds matter

If you build and run your app inside the full .NET SDK image, you ship compilers, build caches, and source code into production — often resulting in an image over 800 MB. A multi-stage `Dockerfile` uses the SDK only to compile, then copies the published output into a slim runtime image.

```dockerfile
# Stage 1: Restore and publish with the SDK
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Copy only the project file first so Docker caches restored packages
COPY ["TaskBoard.Api.csproj", "./"]
RUN dotnet restore "TaskBoard.Api.csproj"

# Now copy the rest of the source and publish
COPY . .
RUN dotnet publish "TaskBoard.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Stage 2: Lean runtime image for production
FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app

# Run as a non-root user provided by the base image
USER $APP_UID
EXPOSE 8080

COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "TaskBoard.Api.dll"]
```

## Three small details that make a big difference

- **Layer caching** — copying the `.csproj` file before the rest of your source code means `dotnet restore` only re-runs when dependencies change, making rebuilds dramatically faster.
- **Non-root execution** — modern .NET container images include a built-in `$APP_UID` user and listen on port `8080` by default, reducing blast radius if a vulnerability is ever exploited.
- **Smaller attack surface** — the runtime image contains no SDK tools, shells you do not need, or unused build artifacts.

## Build and verify locally

Add a `.dockerignore` file containing `bin/`, `obj/`, and `.git/`, then run:

```bash
docker build -t taskboard-api:1.0 .
docker run --rm -p 8080:8080 \
  -e ASPNETCORE_ENVIRONMENT=Production \
  taskboard-api:1.0
```

> Keep configuration out of the image itself. Pass connection strings, API keys, and environment flags at runtime via environment variables or your cloud secret manager so the exact same tested image moves safely from staging to production.
