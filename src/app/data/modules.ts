import type { TopicSlug } from './topics';

/**
 * Modules group the notes of one topic into an ordered series.
 *
 * A note belongs to a module through its folder:
 * `public/notes/<topic>/<NN-module-slug>/<NN-note-slug>.md`. The numbers set the
 * order and are left out of the page address.
 */
export interface NoteModule {
  slug: string;
  number: number;
  topic: TopicSlug;
  title: string;
  description: string;
}

export const MODULES: NoteModule[] = [
  {
    slug: 'system-design-foundations',
    number: 1,
    topic: 'architecture-system-design',
    title: 'System Design Foundations',
    description: 'How a request travels, big-picture vs detailed design, and the two ways to scale.',
  },
  {
    slug: 'web-infrastructure',
    number: 2,
    topic: 'architecture-system-design',
    title: 'Web Infrastructure',
    description:
      'The boxes that sit between a user and your code: load balancer, CDN, proxies, TLS, cache.',
  },
  {
    slug: 'apis-and-communication',
    number: 3,
    topic: 'architecture-system-design',
    title: 'APIs & Communication',
    description:
      'How clients and services talk: API basics, REST/SOAP/GraphQL/gRPC/WebSockets, API vs SDK.',
  },
  {
    slug: 'databases-and-data-scaling',
    number: 4,
    topic: 'architecture-system-design',
    title: 'Databases & Data Scaling',
    description:
      'Splitting and copying data (partitioning, sharding, replication) and the main database types.',
  },
  {
    slug: 'distributed-systems',
    number: 5,
    topic: 'architecture-system-design',
    title: 'Distributed Systems',
    description:
      'Rules and tools when data lives on many machines: CAP, ACID/BASE, queues, write strategies, rate limiting.',
  },
  {
    slug: 'architecture-and-design-principles',
    number: 6,
    topic: 'architecture-system-design',
    title: 'Architecture & Design Principles',
    description: 'Microservices at the system level and SOLID at the code level.',
  },
  {
    slug: 'security-and-authentication',
    number: 7,
    topic: 'architecture-system-design',
    title: 'Security & Authentication',
    description: 'Defense in depth, JWT, and when to use sessions vs JWT.',
  },
  {
    slug: 'real-world-system-design',
    number: 8,
    topic: 'architecture-system-design',
    title: 'Real-World System Design',
    description: 'Putting it all together: Instagram, IRCTC Tatkal, UPI.',
  },
];

export function getModuleBySlug(slug: string | undefined): NoteModule | undefined {
  return slug ? MODULES.find((module) => module.slug === slug) : undefined;
}

export function getModulesByTopic(topic: TopicSlug): NoteModule[] {
  return MODULES.filter((module) => module.topic === topic).sort((a, b) => a.number - b.number);
}
