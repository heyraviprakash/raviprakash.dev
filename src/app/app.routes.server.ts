import { RenderMode, type ServerRoute } from '@angular/ssr';
import { NOTES } from './data/notes';
import { TOPICS } from './data/topics';

/**
 * Every page is rendered to its own HTML file at build time, so search engines
 * and link previews get the real title, description and content of that page.
 */
export const serverRoutes: ServerRoute[] = [
  {
    path: 'notes/:slug',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => NOTES.map(({ slug }) => ({ slug })),
  },
  {
    path: 'topics/:slug',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: async () => TOPICS.map(({ slug }) => ({ slug })),
  },
  { path: '**', renderMode: RenderMode.Prerender },
];
