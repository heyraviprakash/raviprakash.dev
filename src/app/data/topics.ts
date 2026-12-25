/**
 * The 7 core categories used consistently across navigation, cards, filters, and topic pages.
 */
export type TopicSlug =
  | 'software-engineering'
  | 'architecture-system-design'
  | 'csharp-dotnet'
  | 'python'
  | 'cloud-devops'
  | 'databases'
  | 'career-tools';

export type TopicIconName =
  | 'layers'
  | 'network'
  | 'code'
  | 'terminal'
  | 'cloud'
  | 'container'
  | 'database'
  | 'compass';

export interface Topic {
  slug: TopicSlug;
  title: string;
  shortTitle: string;
  description: string;
  overview: string;
  icon: TopicIconName;
  covers: string[];
  startHereNoteSlug?: string;
}

export const TOPICS: Topic[] = [
  {
    slug: 'software-engineering',
    title: 'Software Engineering',
    shortTitle: 'Engineering',
    description: 'Clean code, SOLID principles, design patterns, testing, and thoughtful reviews.',
    overview:
      'Strong fundamentals outlast every framework. Learn how to write readable code, spot fragile coupling early, structure maintainable tests, and give code reviews that raise the whole team.',
    icon: 'layers',
    covers: ['Clean code', 'SOLID principles', 'Design patterns', 'Testing strategies', 'Code reviews'],
    startHereNoteSlug: 'monolith-vs-microservices',
  },
  {
    slug: 'architecture-system-design',
    title: 'Software Architecture & System Design',
    shortTitle: 'Architecture',
    description: 'Monoliths vs microservices, APIs, queues, caching, scalability, and trade-offs.',
    overview:
      'Understand how individual services fit together in the real world. I break down API boundaries, background queues, caching layers, event-driven flows, and honest architectural trade-offs without buzzwords.',
    icon: 'network',
    covers: [
      'Monoliths vs microservices',
      'REST & API design',
      'Queues & event-driven systems',
      'Caching & scalability',
      'Architecture trade-offs',
    ],
    startHereNoteSlug: 'monolith-vs-microservices',
  },
  {
    slug: 'csharp-dotnet',
    title: 'C# & .NET',
    shortTitle: 'C# & .NET',
    description: 'C# fundamentals, ASP.NET Core APIs, EF Core, DI, async/await, and performance.',
    overview:
      'Practical .NET engineering from language basics to production backend services. Build clean Web APIs, wire dependency injection properly, understand Entity Framework Core queries, and avoid common async pitfalls.',
    icon: 'code',
    covers: [
      'C# fundamentals',
      'ASP.NET Core Web APIs',
      'Entity Framework Core',
      'Dependency injection',
      'async/await & performance',
    ],
    startHereNoteSlug: 'aspnet-core-web-api-in-10-minutes',
  },
  {
    slug: 'python',
    title: 'Python',
    shortTitle: 'Python',
    description: 'Fundamentals, scripting, automation, FastAPI backends, and Python for data.',
    overview:
      'A calm, beginner-friendly path into Python that scales toward real work — starting with core syntax and data types, moving into everyday automation scripts, and building fast APIs with FastAPI.',
    icon: 'terminal',
    covers: [
      'Language fundamentals',
      'Scripting & automation',
      'Backend APIs with FastAPI',
      'Python for AI & data workflows',
    ],
    startHereNoteSlug: 'day-1-python-variables-and-data-types',
  },
  {
    slug: 'cloud-devops',
    title: 'Cloud & DevOps',
    shortTitle: 'Cloud & DevOps',
    description:
      'Google Cloud, AWS, Docker, Kubernetes, CI/CD pipelines, and running services reliably.',
    overview:
      'Bridge the gap between writing code and operating it in production. Explore core building blocks across Google Cloud and AWS — compute, storage, managed databases, IAM, and costs — alongside Docker, Kubernetes (GKE), CI/CD pipelines, and observability.',
    icon: 'cloud',
    covers: [
      'Google Cloud & AWS basics',
      'Docker & containerization',
      'Kubernetes & GKE essentials',
      'CI/CD pipelines & automation',
      'Storage, IAM & cloud costs',
    ],
    startHereNoteSlug: 'gcp-pubsub-short-guide',
  },
  {
    slug: 'databases',
    title: 'Databases',
    shortTitle: 'Databases',
    description: 'SQL Server, PostgreSQL, indexing, query design, and SQL vs NoSQL choices.',
    overview:
      'Most backend performance issues start in the data layer. Learn how indexes really speed up reads, how to read execution plans calmly, design clean relational schemas, and decide between SQL and NoSQL.',
    icon: 'database',
    covers: [
      'SQL Server & PostgreSQL',
      'Indexing internals',
      'Query design & tuning',
      'SQL vs NoSQL trade-offs',
    ],
    startHereNoteSlug: 'sql-indexes-explained-simply',
  },
  {
    slug: 'career-tools',
    title: 'Career & Tools',
    shortTitle: 'Career & Tools',
    description: 'Career growth, interviews, productivity, Git, VS Code, and AI developer tools.',
    overview:
      'Honest advice on growing as an engineer — preparing for backend interviews, mastering everyday Git and VS Code habits, communicating design decisions clearly, and using AI coding tools with judgment.',
    icon: 'compass',
    covers: [
      'Developer career growth',
      'Technical interviews',
      'Git & VS Code workflows',
      'Engineering productivity',
      'AI tools for developers',
    ],
    startHereNoteSlug: 'what-happens-in-a-cicd-pipeline',
  },
];

export function getTopicBySlug(slug: string): Topic | undefined {
  return TOPICS.find((topic) => topic.slug === slug);
}
