/**
 * Central site configuration for raviprakash.dev.
 * Edit names, links, bio, social handles, and contact details here.
 */
export interface SocialLink {
  label: string;
  handle: string;
  url: string;
  placeholder?: boolean;
}

export interface StackGroup {
  category: string;
  items: string[];
}

export const SITE_CONFIG = {
  brandName: 'Ravi Prakash',
  brandFirst: 'Ravi',
  brandSecond: 'Prakash',
  siteUrl: 'https://raviprakash.dev',
  seoTitle: 'Ravi Prakash — Software & Cloud Engineer',
  seoDescription:
    'Ravi Prakash is a Software & Cloud Engineer with 7+ years in C#, .NET and SQL. Notes on software architecture, Angular, cloud, DevOps and databases.',
  tagline: 'Software architecture, cloud & code, explained simply.',
  taglinePrefix: 'Software architecture, cloud & code,',
  // explained simply.
  taglineHighlight: '',
  heroIntro:
    "A personal engineering journal on designing and building software. I've spent 7+ years building software, mainly with C#, .NET and databases, and I work with Angular too. Now I'm going deeper into cloud and DevOps. I share what I learn, the trade-offs behind design choices, and examples I build myself.",
  mission:
    'Explain how real software is designed and built — from big-picture architecture down to the code that makes it work. No jargon overload, no fluff.',
  email: 'hello@raviprakash.dev',
  youtubeUrl: 'https://www.youtube.com/@heyraviprakash',
  showYouTube: false,
  creator: {
    name: 'Ravi Prakash',
    onlineName: 'Hey Ravi Prakash',
    handle: '@heyraviprakash',
    role: 'Software & Cloud Engineer',
    experience: '7+ years',
    avatar: '/images/ravi-prakash.jpg',
    shortBio:
      "I'm a senior software engineer with 7+ years of experience building APIs and data-heavy systems across C#, .NET, SQL Server, and PostgreSQL. I also work with Angular, and have working exposure to Google Cloud and AWS. I started this site to share calm, practical notes as I learn and build.",
    fullBio: [
      "I'm Ravi Prakash, a senior software engineer with more than seven years of hands-on experience designing and building software. Most of my day-to-day work revolves around C# and .NET and relational databases like SQL Server and PostgreSQL. I also work with Angular on the front end, and have working exposure to Google Cloud and AWS.",
      'Right now, I am also going deeper into modern DevOps — learning and practicing workflows around Docker, Kubernetes, CI/CD pipelines, Linux tooling, and observability to see the whole path from a local commit to a running deployment.',
      'I keep these notes in public to remember what I have learned and to share what actually works in day-to-day engineering — connecting big-picture architecture decisions with straightforward, readable code.',
    ],
    disclaimer:
      "This is a personal site. Views are my own and don't represent my employer or its clients. Examples are my own and contain no confidential information.",
    shortDisclaimer:
      "Personal site — views are my own, not my employer's or its clients'. No confidential information.",
    principles: [
      {
        title: 'Clarity over complexity',
        description:
          'If a concept can be explained with one honest diagram and twenty lines of code, it should be.',
      },
      {
        title: 'Trade-offs over trends',
        description:
          'Every architecture choice solves one problem and introduces another. I look openly at both.',
      },
      {
        title: 'Grounded in practice',
        description:
          'Notes focus on everyday backend work — indexing slow queries, untangling APIs, and shipping safely.',
      },
    ],
  },
  assets: {
    heroVisual: '/images/ravi-prakash-desk.jpg',
    comingSoonVisual: '/src/assets/images/videos-coming-soon.jpg',
  },
  socialLinks: [
    {
      label: 'YouTube',
      handle: '@heyraviprakash',
      url: 'https://www.youtube.com/@heyraviprakash',
    },
    {
      label: 'X',
      handle: '@heyraviprakash',
      url: 'https://x.com/heyraviprakash',
    },
    {
      label: 'GitHub',
      handle: 'github.com/heyraviprakash',
      url: 'https://github.com/heyraviprakash',
    },
    {
      label: 'LinkedIn',
      handle: 'in/heyraviprakash',
      url: 'https://www.linkedin.com/in/heyraviprakash',
    },
  ] as SocialLink[],
  techStack: [
    {
      category: 'Languages & Frameworks',
      items: ['C#', '.NET', 'ASP.NET Core', 'Entity Framework Core', 'Angular', 'Python', 'FastAPI'],
    },
    {
      category: 'Data & Storage',
      items: ['SQL Server', 'PostgreSQL', 'Redis', 'Query Tuning', 'Schema Design'],
    },
    {
      category: 'Cloud Platforms',
      items: ['Google Cloud', 'AWS', 'Serverless', 'Object Storage', 'Cloud Networking'],
    },
    {
      category: 'DevOps & Workflow',
      items: ['Docker', 'Kubernetes', 'GitHub Actions', 'GitLab CI', 'Linux', 'Git'],
    },
  ] as StackGroup[],
} as const;
