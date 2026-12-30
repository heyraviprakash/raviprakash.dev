import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const NOTES_DIR = path.join(ROOT, 'public/notes');
const TOPICS_FILE = path.join(ROOT, 'src/app/data/topics.ts');
const MODULES_FILE = path.join(ROOT, 'src/app/data/modules.ts');
const OUT_FILE = path.join(ROOT, 'src/app/data/notes.generated.ts');

function readSlugs(file) {
  const src = fs.readFileSync(file, 'utf8');
  const matches = [...src.matchAll(/slug:\s*['"]([a-z0-9-]+)['"]/g)];
  return new Set(matches.map((m) => m[1]));
}

function walkMarkdownFiles(dir, baseDir = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMarkdownFiles(fullPath, baseDir));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      results.push({
        fullPath,
        relPath: path.relative(baseDir, fullPath).split(path.sep).join('/'),
      });
    }
  }
  return results;
}

function parseFrontmatter(raw) {
  const match = raw.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) {
    return { meta: {}, body: raw };
  }

  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim();
    const rawVal = line.slice(colonIdx + 1).trim();

    if (key === 'title' || key === 'summary' || key === 'date' || key === 'topic' || key === 'slug') {
      meta[key] = rawVal.replace(/^["']|["']$/g, '');
    } else if (key === 'readTime') {
      const n = Number.parseInt(rawVal, 10);
      if (!Number.isNaN(n) && n > 0) meta.readTime = n;
    } else if (key === 'tags') {
      const bracketMatch = rawVal.match(/^\[(.*)\]$/);
      if (bracketMatch) {
        meta.tags = bracketMatch[1]
          .split(',')
          .map((item) => item.trim().replace(/^["']|["']$/g, ''))
          .filter(Boolean);
      }
    }
  }

  return {
    meta,
    body: raw.slice(match[0].length).trimStart(),
  };
}

function humanizeSlug(slug) {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function inferTitle(body, slug) {
  const headingMatch = body.match(/^#\s+(.+)$/m);
  if (headingMatch) return headingMatch[1].trim();
  return humanizeSlug(slug);
}

function inferSummary(body) {
  const lines = body
    .replace(/```[\s\S]*?```/g, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('|') && !line.startsWith('>') && !line.startsWith('- ') && !line.startsWith('* '));

  const first = lines[0] || '';
  if (first.length <= 180) return first;
  return `${first.slice(0, 177).trimEnd()}...`;
}

function estimateReadTime(body) {
  const words = body
    .replace(/```[\s\S]*?```/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

function formatDate(dateObj) {
  return dateObj.toISOString().slice(0, 10);
}

const validTopics = readSlugs(TOPICS_FILE);
const validModules = readSlugs(MODULES_FILE);
const files = walkMarkdownFiles(NOTES_DIR);
const notes = [];

for (const { fullPath, relPath } of files) {
  const raw = fs.readFileSync(fullPath, 'utf8');
  const { meta, body } = parseFrontmatter(raw);
  const segments = relPath.split('/');
  const fileName = segments[segments.length - 1];
  const folderTopic = segments.length > 1 ? segments[0] : '';

  // <topic>/<NN-module>/<NN-note>.md: the numbers give the order, not the address.
  const inModule = segments.length > 2;
  const module = inModule ? segments[1].replace(/^\d+-/, '') : undefined;
  if (inModule && !validModules.has(module)) {
    throw new Error(`${relPath}: add the module "${module}" to src/app/data/modules.ts first.`);
  }
  const order = inModule ? Number.parseInt(fileName, 10) : undefined;
  if (inModule && Number.isNaN(order)) {
    throw new Error(`${relPath}: a note in a module needs a number first, like "01-${fileName}".`);
  }
  const baseName = fileName.replace(/\.md$/i, '');
  const slug = meta.slug || (inModule ? baseName.replace(/^\d+-/, '') : baseName);

  const candidateTopic = validTopics.has(meta.topic) ? meta.topic : folderTopic;
  const topic = validTopics.has(candidateTopic) ? candidateTopic : 'software-engineering';

  const stat = fs.statSync(fullPath);
  const note = {
    slug,
    title: meta.title || inferTitle(body, slug),
    summary: meta.summary || inferSummary(body),
    date: meta.date || formatDate(stat.mtime),
    readTime: meta.readTime || estimateReadTime(body),
    topic,
    tags: Array.isArray(meta.tags) ? meta.tags : [],
    ...(inModule && { module, order }),
    file: `/notes/${relPath}`,
  };

  notes.push(note);
}

const seenSlugs = new Map();
for (const { slug, file } of notes) {
  if (seenSlugs.has(slug)) {
    throw new Error(`${file} and ${seenSlugs.get(slug)} share the address /notes/${slug}.`);
  }
  seenSlugs.set(slug, file);
}

notes.sort((a, b) => {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.module && b.module) return a.file < b.file ? -1 : 1;
  if (a.module || b.module) return a.module ? 1 : -1;
  return a.title.localeCompare(b.title);
});

const fileContent = `// AUTO-GENERATED by scripts/sync-notes.mjs — do not edit by hand.
// Drop any .md file inside public/notes/<topic>/ (or a module folder in it) and rebuild (or run \`npm run sync-notes\`).
import type { NoteItem } from './notes';

export const GENERATED_NOTES: NoteItem[] = ${JSON.stringify(notes, null, 2)};
`;

fs.writeFileSync(OUT_FILE, fileContent, 'utf8');
console.log(`Synced ${notes.length} markdown notes -> src/app/data/notes.generated.ts`);
