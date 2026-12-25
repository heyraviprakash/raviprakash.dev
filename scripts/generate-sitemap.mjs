import fs from 'node:fs';
import path from 'node:path';

const SITE_URL = (process.env.SITE_URL || 'https://raviprakash.dev').replace(/\/+$/, '');
const ROOT = process.cwd();

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function readTopics() {
  const src = fs.readFileSync(path.join(ROOT, 'src/app/data/topics.ts'), 'utf8');
  const slugMatches = [...src.matchAll(/slug:\s*['"]([a-z0-9-]+)['"]/g)];
  return [...new Set(slugMatches.map((m) => m[1]))];
}

function readNotes() {
  const src = fs.readFileSync(path.join(ROOT, 'src/app/data/notes.generated.ts'), 'utf8');
  const match = src.match(/export const GENERATED_NOTES:\s*NoteItem\[\]\s*=\s*(\[[\s\S]*?\]);/);
  if (!match) {
    throw new Error('Could not locate GENERATED_NOTES array in src/app/data/notes.generated.ts');
  }
  return JSON.parse(match[1]);
}

// Same rule as the pages themselves: list only what is worth indexing.
function hasVideos() {
  const src = fs.readFileSync(path.join(ROOT, 'src/app/data/videos.ts'), 'utf8');
  const list = src.match(/export const VIDEOS:\s*VideoItem\[\]\s*=\s*\[([\s\S]*?)\];/);
  if (!list) throw new Error('Could not locate VIDEOS array in src/app/data/videos.ts');
  return /^\s*id:/m.test(list[1]);
}

const notes = readNotes();
const topics = readTopics().filter((slug) => notes.some((note) => note.topic === slug));
const latestNoteDate = notes
  .map((n) => n.date)
  .filter(Boolean)
  .sort()
  .at(-1);

const entries = [
  { loc: '/', changefreq: 'weekly', priority: '1.0', lastmod: latestNoteDate },
  { loc: '/notes', changefreq: 'weekly', priority: '0.9', lastmod: latestNoteDate },
  { loc: '/topics', changefreq: 'monthly', priority: '0.8', lastmod: latestNoteDate },
  ...(hasVideos() ? [{ loc: '/videos', changefreq: 'weekly', priority: '0.6' }] : []),
  { loc: '/about', changefreq: 'monthly', priority: '0.7' },
  ...topics.map((slug) => ({
    loc: `/topics/${slug}`,
    changefreq: 'weekly',
    priority: '0.7',
    lastmod: notes
      .filter((n) => n.topic === slug)
      .map((n) => n.date)
      .filter(Boolean)
      .sort()
      .at(-1),
  })),
  ...notes.map((note) => ({
    loc: `/notes/${note.slug}`,
    changefreq: 'monthly',
    priority: '0.8',
    lastmod: note.date,
  })),
];

const lines = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map((entry) => {
    const parts = [
      '  <url>',
      `    <loc>${escapeXml(SITE_URL + entry.loc)}</loc>`,
      entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : null,
      `    <changefreq>${entry.changefreq}</changefreq>`,
      `    <priority>${entry.priority}</priority>`,
      '  </url>',
    ].filter(Boolean);
    return parts.join('\n');
  }),
  '</urlset>',
  '',
];

const outPath = path.join(ROOT, 'public/sitemap.xml');
fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
console.log(`Generated ${outPath} with ${entries.length} URLs for ${SITE_URL}`);
