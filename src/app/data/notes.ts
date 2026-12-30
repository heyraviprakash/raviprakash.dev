import { getModulesByTopic, type NoteModule } from './modules';
import { GENERATED_NOTES } from './notes.generated';
import { getTopicBySlug, type TopicSlug } from './topics';

/**
 * Note metadata interface & helpers.
 *
 * All notes are auto-discovered from `public/notes/<topic>/<slug>.md` by
 * `scripts/sync-notes.mjs` (runs automatically on `npm run dev` / `npm run build`).
 *
 * To add a new note:
 * 1. Drop `your-slug.md` (with optional YAML frontmatter) inside `public/notes/<topic>/`.
 *    For a note in a module, use `public/notes/<topic>/<NN-module>/<NN-your-slug>.md`
 *    (modules are listed in `modules.ts`).
 * 2. Commit & push (or run `npm run sync-notes` locally) — cards, topics, search,
 *    and `sitemap.xml` update automatically.
 */
export interface NoteItem {
  slug: string;
  title: string;
  summary: string;
  date: string;
  readTime: number;
  topic: TopicSlug;
  tags: string[];
  file: string;
  /** Set for a note that is part of a module, with its place in it. */
  module?: string;
  order?: number;
}

export const NOTES: NoteItem[] = GENERATED_NOTES;

export function getNoteBySlug(slug: string): NoteItem | undefined {
  return NOTES.find((note) => note.slug === slug);
}

export function getSortedNotes(): NoteItem[] {
  // Notes of the same day keep the order that sync-notes gave them.
  return [...NOTES].sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
}

export function getNotesByTopic(topicSlug: TopicSlug): NoteItem[] {
  return getSortedNotes().filter((note) => note.topic === topicSlug);
}

export interface ModuleWithNotes {
  module: NoteModule;
  notes: NoteItem[];
}

/** The modules of a topic that have notes, each with its notes in reading order. */
export function getModuleNotes(topicSlug: TopicSlug): ModuleWithNotes[] {
  return getModulesByTopic(topicSlug)
    .map((module) => ({
      module,
      notes: NOTES.filter((note) => note.module === module.slug).sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      ),
    }))
    .filter(({ notes }) => notes.length > 0);
}

export interface NoteGroup {
  anchor: string;
  label: string;
  title: string;
  description: string;
  notes: NoteItem[];
  /** Set for a module. */
  number?: number;
}

/**
 * The notes of a topic by module, then the notes outside any module. A topic
 * without modules is one group with the topic's own title.
 */
export function getNoteGroups(topicSlug: TopicSlug): NoteGroup[] {
  const topic = getTopicBySlug(topicSlug);
  const modules = getModuleNotes(topicSlug).map(({ module, notes }) => ({
    anchor: module.slug,
    label: `Module ${module.number}`,
    title: module.title,
    description: module.description,
    notes,
    number: module.number,
  }));
  const others = getNotesByTopic(topicSlug).filter((note) => !note.module);
  if (!topic || others.length === 0) return modules;

  const rest =
    modules.length > 0
      ? { anchor: 'more-notes', title: 'More notes', description: 'Other notes on this topic.' }
      : { anchor: topic.slug, title: topic.title, description: topic.description };
  const label = others.length === 1 ? '1 note' : `${others.length} notes`;
  return [...modules, { ...rest, label, notes: others }];
}

export async function loadNoteMarkdown(note: NoteItem): Promise<string> {
  const response = await fetch(note.file, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Failed to load note file (${response.status}): ${note.file}`);
  }

  return await response.text();
}
