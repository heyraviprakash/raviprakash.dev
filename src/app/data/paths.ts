import type { TopicSlug } from './topics';

export interface LearningPathStep {
  id: string;
  title: string;
  detail: string;
  noteSlug?: string;
  topicSlug: TopicSlug;
}

export interface LearningPath {
  id: string;
  title: string;
  subtitle: string;
  audience: string;
  steps: LearningPathStep[];
}

export const LEARNING_PATHS: LearningPath[] = [
  {
    id: 'backend-csharp-dotnet',
    title: 'Backend with C# & .NET',
    subtitle: 'Notes covering core C# patterns, Web APIs, SQL indexing, and containers.',
    audience: 'C# & .NET',
    steps: [
      {
        id: 'dotnet-1',
        title: 'C# basics',
        detail: 'Types, records, LINQ, dependency injection, and async/await essentials.',
        topicSlug: 'csharp-dotnet',
      },
      {
        id: 'dotnet-2',
        title: 'ASP.NET Core API',
        detail: 'Minimal endpoints, validation, middleware, and clean error responses.',
        topicSlug: 'csharp-dotnet',
        noteSlug: 'aspnet-core-web-api-in-10-minutes',
      },
      {
        id: 'dotnet-3',
        title: 'EF Core & SQL indexing',
        detail: 'Migrations, query tracking, and indexing tables so endpoints stay fast.',
        topicSlug: 'databases',
        noteSlug: 'sql-indexes-explained-simply',
      },
      {
        id: 'dotnet-4',
        title: 'Package & deploy to cloud',
        detail: 'Multi-stage Docker builds and deploying safely to GCP or AWS.',
        topicSlug: 'cloud-devops',
        noteSlug: 'docker-for-dotnet-developers',
      },
    ],
  },
  {
    id: 'python-from-zero',
    title: 'Python basics',
    subtitle: 'Starting notes on syntax, everyday scripting, APIs, and small automations.',
    audience: 'Python',
    steps: [
      {
        id: 'py-1',
        title: 'Fundamentals',
        detail: 'Variables, data types, control flow, and readable functions.',
        topicSlug: 'python',
        noteSlug: 'day-1-python-variables-and-data-types',
      },
      {
        id: 'py-2',
        title: 'Scripting',
        detail: 'Files, JSON parsing, virtual environments, and command-line utilities.',
        topicSlug: 'python',
      },
      {
        id: 'py-3',
        title: 'FastAPI',
        detail: 'Typed REST endpoints, automatic OpenAPI docs, and request validation.',
        topicSlug: 'python',
      },
      {
        id: 'py-4',
        title: 'Automation',
        detail: 'Scheduled jobs, webhooks, and practical workflows that save hours.',
        topicSlug: 'python',
      },
    ],
  },
  {
    id: 'cloud-and-devops',
    title: 'Cloud & DevOps',
    subtitle: 'Learning notes on Docker, GKE, and GCP, from code to a running service.',
    audience: 'Cloud & DevOps',
    steps: [
      {
        id: 'ops-1',
        title: 'Linux basics',
        detail: 'Processes, permissions, networking checks, and comfortable shell habits.',
        topicSlug: 'cloud-devops',
      },
      {
        id: 'ops-2',
        title: 'Docker',
        detail: 'Images, layers, multi-stage builds, and local multi-service stacks.',
        topicSlug: 'cloud-devops',
        noteSlug: 'docker-for-dotnet-developers',
      },
      {
        id: 'ops-3',
        title: 'CI/CD',
        detail: 'Automated builds, tests, artifacts, and safe rollout pipelines.',
        topicSlug: 'cloud-devops',
        noteSlug: 'what-happens-in-a-cicd-pipeline',
      },
      {
        id: 'ops-4',
        title: 'Kubernetes & GKE',
        detail: 'Clusters, node pools, Services, Ingress, Gateway API, and troubleshooting.',
        topicSlug: 'cloud-devops',
        noteSlug: 'gcp-gke-fundamentals',
      },
      {
        id: 'ops-5',
        title: 'GCP services',
        detail: 'Pub/Sub, Cloud SQL, Cloud Storage, and service accounts.',
        topicSlug: 'cloud-devops',
        noteSlug: 'gcp-pubsub-short-guide',
      },
    ],
  },
];
