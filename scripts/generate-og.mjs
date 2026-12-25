/**
 * Draws the picture that LinkedIn, WhatsApp and others show when a note is
 * shared: public/og/<slug>.png, 1200 x 630, one per note.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'public/og');
const require = createRequire(import.meta.url);

const font = (weight) => ({
  name: 'Plus Jakarta Sans',
  weight,
  style: 'normal',
  data: fs.readFileSync(
    require.resolve(
      `@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-${weight}-normal.woff`,
    ),
  ),
});
const fonts = [font(500), font(800)];

function readNotes() {
  const src = fs.readFileSync(path.join(ROOT, 'src/app/data/notes.generated.ts'), 'utf8');
  const match = src.match(/export const GENERATED_NOTES:\s*NoteItem\[\]\s*=\s*(\[[\s\S]*?\]);/);
  if (!match) throw new Error('Could not locate GENERATED_NOTES. Run "npm run sync-notes" first.');
  return JSON.parse(match[1]);
}

function readTopicTitles() {
  const src = fs.readFileSync(path.join(ROOT, 'src/app/data/topics.ts'), 'utf8');
  return new Map(
    [...src.matchAll(/slug:\s*'([a-z0-9-]+)',\s*title:\s*'([^']+)'/g)].map((m) => [m[1], m[2]]),
  );
}

const box = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } });

/** Background shape: three layers, drawn at any size. */
const mark = (unit, colors) =>
  box({ position: 'relative', width: 26 * unit, height: 20 * unit }, [
    [7.5, 0, 12.5, colors[0]],
    [0, 7.5, 26, colors[1]],
    [5, 15, 17, colors[2]],
  ].map(([x, y, width, backgroundColor]) =>
    box({
      position: 'absolute',
      left: x * unit,
      top: y * unit,
      width: width * unit,
      height: 5 * unit,
      borderRadius: 2.5 * unit,
      backgroundColor,
    }),
  ));

function card(title, topic) {
  const fontSize = title.length > 58 ? 60 : title.length > 40 ? 66 : 76;
  return box(
    {
      width: 1200,
      height: 630,
      boxSizing: 'border-box',
      backgroundColor: '#0b1422',
      color: '#e9eff7',
      fontFamily: 'Plus Jakarta Sans',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '64px 72px',
      position: 'relative',
    },
    [
      box({ position: 'absolute', right: -150, bottom: -70 }, [
        mark(23, ['#121f33', '#121f33', '#121f33']),
      ]),
      box({ fontSize: 32, fontWeight: 500, color: '#8dbbff' }, topic),
      box({ fontSize, fontWeight: 800, lineHeight: 1.14, letterSpacing: '-0.025em', maxWidth: 1010, textWrap: 'balance' }, title),
      box({ fontSize: 32, fontWeight: 500 }, 'Ravi Prakash | raviprakash.dev'),
    ],
  );
}

const notes = readNotes();
const topics = readTopicTitles();
fs.mkdirSync(OUT_DIR, { recursive: true });

const wanted = new Set(notes.map((note) => `${note.slug}.png`));
for (const file of fs.readdirSync(OUT_DIR)) {
  if (!wanted.has(file)) fs.rmSync(path.join(OUT_DIR, file));
}

for (const note of notes) {
  const svg = await satori(card(note.title, topics.get(note.topic) ?? note.topic), {
    width: 1200,
    height: 630,
    fonts,
  });
  fs.writeFileSync(path.join(OUT_DIR, `${note.slug}.png`), new Resvg(svg).render().asPng());
}
console.log(`Drew ${notes.length} share images -> public/og`);
