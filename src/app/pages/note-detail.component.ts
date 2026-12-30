import {
  Component,
  ElementRef,
  HostListener,
  PendingTasks,
  TransferState,
  computed,
  effect,
  inject,
  makeStateKey,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DomSanitizer } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import DOMPurify from 'dompurify';
import { map } from 'rxjs';
import { ModuleNotesNavComponent } from '../components/module-notes-nav.component';
import { NoteRowComponent } from '../components/note-row.component';
import { getModuleBySlug } from '../data/modules';
import { getModuleNotes, getNoteBySlug, getSortedNotes, loadNoteMarkdown } from '../data/notes';
import { SITE_CONFIG } from '../data/site';
import { getTopicBySlug } from '../data/topics';
import { formatDisplayDate } from '../lib/format';
import { parseMarkdown } from '../lib/markdown';
import { SeoService } from '../services/seo.service';
import { ThemeService } from '../services/theme.service';
import { NotFoundComponent } from './not-found.component';

@Component({
  selector: 'app-note-detail-page',
  standalone: true,
  imports: [RouterLink, ModuleNotesNavComponent, NoteRowComponent, NotFoundComponent],
  template: `
    @if (displayNote(); as current) {
      <div
        aria-hidden="true"
        class="fixed left-0 right-0 top-16 z-40 h-[2px] bg-transparent pointer-events-none"
      >
        <div
          class="h-full bg-accent transition-[width] duration-100"
          [style.width.%]="readProgress()"
        ></div>
      </div>

      <article #articleEl class="mx-auto max-w-6xl px-5 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div class="max-w-3xl">
          <a
            routerLink="/notes"
            class="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-fg transition-colors"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m12 19-7-7 7-7" /><path d="M19 12H5" />
            </svg>
            All notes
          </a>

          <div class="mt-7 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted">
            @if (topic(); as currentTopic) {
              <a
                [routerLink]="['/topics', currentTopic.slug]"
                class="font-medium text-accent hover:text-accent-hover"
              >
                {{ currentTopic.title }}
              </a>
              @if (module(); as currentModule) {
                <span aria-hidden="true">·</span>
                <a
                  [routerLink]="['/topics', currentTopic.slug]"
                  [fragment]="currentModule.slug"
                  class="font-medium text-accent hover:text-accent-hover"
                >
                  Module {{ currentModule.number }}: {{ currentModule.title }}
                </a>
              }
            }
            <span aria-hidden="true">·</span>
            <time [attr.datetime]="current.date">{{ formattedDate() }}</time>
            <span aria-hidden="true">·</span>
            <span class="tabular-nums">{{ current.readTime }} min read</span>
          </div>

          <h1 class="mt-4 text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-fg sm:text-5xl">
            {{ current.title }}
          </h1>

          <p class="mt-5 text-lg leading-relaxed text-muted">{{ current.summary }}</p>

          <p class="mt-5 text-sm text-muted">
            By
            <a
              routerLink="/about"
              class="font-medium text-fg transition-colors hover:text-accent"
            >
              {{ site.creator.name }}
            </a>
          </p>
        </div>

        <div class="mt-12 grid gap-12 lg:grid-cols-12">
          <div class="min-w-0 lg:col-span-8">
            @if (moduleEntry(); as entry) {
              <!-- Keyed by note, so the list is closed again on the next note. -->
              @for (slug of [current.slug]; track slug) {
                <details class="mb-10 border-t border-border pt-5 lg:hidden">
                  <summary class="cursor-pointer text-sm font-medium text-fg">
                    In this module
                    <span class="font-normal text-muted">
                      ({{ current.order }} of {{ entry.notes.length }})
                    </span>
                  </summary>
                  <app-module-notes-nav class="mt-4" [entry]="entry" [currentSlug]="slug" />
                </details>
              }
            }
            <div class="border-t border-border pt-10">
              @if (loading()) {
                <div class="space-y-4" aria-label="Loading note content">
                  <div class="h-4 w-5/6 rounded-md bg-surface-elevated"></div>
                  <div class="h-4 w-full rounded-md bg-surface-elevated"></div>
                  <div class="h-4 w-4/6 rounded-md bg-surface-elevated"></div>
                  <div class="mt-8 h-6 w-2/5 rounded-md bg-surface-elevated"></div>
                  <div class="h-4 w-full rounded-md bg-surface-elevated"></div>
                  <div class="h-4 w-11/12 rounded-md bg-surface-elevated"></div>
                  <div class="h-28 w-full rounded-xl bg-surface-elevated"></div>
                </div>
              } @else if (loadError()) {
                <div class="cn-card p-6 sm:p-8">
                  <h2 class="text-lg font-semibold text-fg">Could not load this note</h2>
                  <p class="mt-1.5 text-sm text-muted">
                    The Markdown file <code class="font-mono text-xs text-accent">{{ current.file }}</code> could not be fetched right now.
                  </p>
                  <button
                    type="button"
                    (click)="retryLoad()"
                    class="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-lg border border-border bg-surface-elevated px-5 py-2 text-sm font-medium text-fg transition-colors hover:border-accent/60 hover:text-accent cursor-pointer"
                  >
                    Try again
                  </button>
                </div>
              } @else {
                <div
                  #proseEl
                  class="cn-prose"
                  (click)="onProseClick($event)"
                  [innerHTML]="safeHtml()"
                ></div>
              }
            </div>

            @if (current.tags.length > 0) {
              <div class="mt-12 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-7 text-sm">
                <span class="font-medium text-fg">Tags</span>
                @for (tag of current.tags; track tag) {
                  <a
                    routerLink="/notes"
                    [queryParams]="{ q: tag }"
                    class="text-muted hover:text-accent transition-colors"
                  >
                    #{{ tag }}
                  </a>
                }
              </div>
            }

            @if (showPreferWatching) {
              <div class="cn-card mt-12 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
                <div>
                  <h2 class="text-xl font-semibold tracking-[-0.015em] text-fg">
                    Prefer watching?
                  </h2>
                  <p class="mt-1.5 max-w-md text-sm leading-relaxed text-muted">
                    Video walkthroughs for these guides will be shared on my YouTube channel.
                  </p>
                </div>
                <a
                  [href]="site.youtubeUrl"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border bg-surface-elevated px-6 py-2.5 text-sm font-semibold text-fg transition-colors hover:border-accent/60 hover:text-accent whitespace-nowrap shrink-0"
                >
                  <svg class="h-4 w-4 fill-current shrink-0 text-accent" viewBox="0 0 24 24" aria-hidden="true">
                    <polygon points="6 3 20 12 6 21 6 3" />
                  </svg>
                  <span>YouTube</span>
                </a>
              </div>
            }

            @if (prevNote() || nextNote()) {
              <nav
                aria-label="Adjacent notes"
                class="mt-12 grid gap-4 border-t border-border pt-10 sm:grid-cols-2"
              >
                <div>
                  @if (prevNote(); as prev) {
                    <a
                      [routerLink]="['/notes', prev.slug]"
                      class="cn-card cn-card-interactive flex h-full flex-col p-5"
                    >
                      <span class="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="m12 19-7-7 7-7" /><path d="M19 12H5" />
                        </svg>
                        Previous note
                      </span>
                      <span class="mt-2 font-display text-base font-semibold leading-snug text-fg">
                        {{ prev.title }}
                      </span>
                    </a>
                  }
                </div>
                <div>
                  @if (nextNote(); as next) {
                    <a
                      [routerLink]="['/notes', next.slug]"
                      class="cn-card cn-card-interactive flex h-full flex-col items-end p-5 text-right"
                    >
                      <span class="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
                        Next note
                        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
                        </svg>
                      </span>
                      <span class="mt-2 font-display text-base font-semibold leading-snug text-fg">
                        {{ next.title }}
                      </span>
                    </a>
                  }
                </div>
              </nav>
            }
          </div>

          @if (!loading() && !loadError() && headings().length > 0) {
            <aside class="hidden lg:block lg:col-span-4">
              <div
                class="sticky top-28 border-t border-border pt-5"
                [class]="moduleEntry() ? 'max-h-[calc(100vh-8rem)] overflow-y-auto' : ''"
              >
                <h2 class="text-xs font-semibold text-fg">On this page</h2>
                <ul
                  class="mt-4 space-y-2.5 text-sm"
                  [class]="moduleEntry() ? '' : 'max-h-[calc(100vh-12rem)] overflow-y-auto'"
                >
                  @for (heading of headings(); track heading.id) {
                    <li [class.pl-4]="heading.level === 3">
                      <a
                        [href]="pagePath() + '#' + heading.id"
                        (click)="scrollToHeading($event, heading.id)"
                        [attr.aria-current]="activeHeading() === heading.id ? 'true' : null"
                        class="block border-l-2 border-transparent pl-3 leading-snug text-muted transition-colors hover:text-accent aria-[current]:border-accent aria-[current]:font-medium aria-[current]:text-fg"
                      >
                        {{ heading.text }}
                      </a>
                    </li>
                  }
                </ul>
                @if (moduleEntry(); as entry) {
                  <nav aria-labelledby="module-notes-title" class="mt-7 border-t border-border pt-5">
                    <h2 id="module-notes-title" class="text-xs font-semibold text-fg">
                      In this module
                    </h2>
                    <app-module-notes-nav
                      class="mt-4"
                      [entry]="entry"
                      [currentSlug]="current.slug"
                    />
                  </nav>
                }
              </div>
            </aside>
          }
        </div>

        @if (relatedNotes().length > 0) {
          <section class="mt-20 border-t border-border pt-14">
            <div class="flex items-end justify-between gap-4">
              <div>
                <h2 class="text-2xl font-bold tracking-[-0.02em] text-fg">Keep reading</h2>
                <p class="mt-1 text-sm text-muted">
                  Related notes from the same topic and overlapping tags.
                </p>
              </div>
              <a
                routerLink="/notes"
                class="text-sm font-medium text-accent hover:text-accent-hover whitespace-nowrap shrink-0"
              >
                All notes
              </a>
            </div>
            <div class="mt-7 border-t border-fg">
              @for (related of relatedNotes(); track related.slug) {
                <app-note-row [note]="related" />
              }
            </div>
          </section>
        }
      </article>
    } @else {
      <app-not-found-page />
    }
  `,
})
export class NoteDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly seo = inject(SeoService);
  private readonly themeService = inject(ThemeService);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly transferState = inject(TransferState);

  readonly site = SITE_CONFIG;
  readonly showPreferWatching = SITE_CONFIG.showYouTube;
  readonly articleEl = viewChild<ElementRef<HTMLElement>>('articleEl');
  readonly proseEl = viewChild<ElementRef<HTMLElement>>('proseEl');
  readonly readProgress = signal(0);
  readonly activeHeading = signal('');

  private readonly allNotes = getSortedNotes();
  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')),
    { initialValue: '' },
  );

  readonly note = computed(() => getNoteBySlug(this.slug()));
  readonly loading = signal(false);
  readonly loadError = signal(false);
  // On a prerendered page the Markdown arrives inside the HTML.
  private readonly markdown = signal(this.transferState.get(this.markdownKey(this.slug()), ''));
  private readonly reloadTick = signal(0);

  private readonly parsed = computed(() => {
    const content = this.markdown();
    return content
      ? parseMarkdown(content)
      : { html: '', headings: [], frontmatter: {}, hasMermaid: false };
  });

  readonly displayNote = computed(() => {
    const base = this.note();
    if (!base) return undefined;
    const fm = this.parsed().frontmatter;
    return {
      ...base,
      title: fm.title || base.title,
      summary: fm.summary || base.summary,
      date: fm.date || base.date,
      readTime: fm.readTime ?? base.readTime,
      tags: fm.tags ?? base.tags,
    };
  });

  readonly topic = computed(() => {
    const current = this.note();
    return current ? getTopicBySlug(current.topic) : undefined;
  });
  readonly module = computed(() => getModuleBySlug(this.note()?.module));
  readonly moduleEntry = computed(() => {
    const current = this.note();
    if (!current?.module) return undefined;
    return getModuleNotes(current.topic).find((entry) => entry.module.slug === current.module);
  });
  readonly formattedDate = computed(() => {
    const current = this.displayNote();
    return current ? formatDisplayDate(current.date) : '';
  });

  // With <base href="/">, a bare "#id" link would point at the home page.
  readonly pagePath = computed(() => `/notes/${this.slug()}`);
  readonly headings = computed(() => this.parsed().headings);
  readonly safeHtml = computed(() =>
    // HTML has already been sanitized by DOMPurify inside parseMarkdown().
    this.sanitizer.bypassSecurityTrustHtml(
      this.parsed().html.replaceAll('href="#', `href="${this.pagePath()}#`),
    ),
  );

  /** Oldest to newest, or the modules in reading order for a note that is in one. */
  private readonly sequence = computed(() => {
    const current = this.note();
    if (!current) return [];
    return current.module
      ? getModuleNotes(current.topic).flatMap((entry) => entry.notes)
      : this.allNotes.filter((item) => !item.module).reverse();
  });
  private readonly position = computed(() =>
    this.sequence().findIndex((item) => item.slug === this.slug()),
  );

  readonly prevNote = computed(() => {
    const position = this.position();
    return position > 0 ? this.sequence()[position - 1] : undefined;
  });

  readonly nextNote = computed(() => {
    const position = this.position();
    return position >= 0 ? this.sequence()[position + 1] : undefined;
  });

  readonly relatedNotes = computed(() => {
    const current = this.displayNote();
    if (!current) return [];
    const currentTags = new Set(current.tags);

    return this.allNotes
      .filter((candidate) => candidate.slug !== current.slug)
      .map((candidate) => {
        const sameTopic = candidate.topic === current.topic ? 3 : 0;
        const sharedTags = candidate.tags.filter((tag) => currentTags.has(tag)).length;
        const sameModule = current.module && candidate.module === current.module ? 5 : 0;
        return { candidate, score: sameTopic + sameModule + sharedTags };
      })
      // Equal scores keep the order of allNotes: newest first.
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((entry) => entry.candidate);
  });

  constructor() {
    effect((onCleanup) => {
      const current = this.note();
      this.reloadTick();
      this.readProgress.set(0);

      if (!current) {
        this.markdown.set('');
        this.loading.set(false);
        this.loadError.set(false);
        return;
      }

      const key = this.markdownKey(current.slug);
      const embedded = this.transferState.get(key, '');
      if (embedded) {
        this.markdown.set(embedded);
        this.loading.set(false);
        this.loadError.set(false);
        return;
      }

      let cancelled = false;
      this.markdown.set('');
      this.loading.set(true);
      this.loadError.set(false);
      const done = this.pendingTasks.add();

      loadNoteMarkdown(current)
        .then((content) => {
          if (cancelled) return;
          if (typeof window === 'undefined') this.transferState.set(key, content);
          this.markdown.set(content);
          this.loading.set(false);
        })
        .catch(() => {
          if (cancelled) return;
          this.markdown.set('');
          this.loading.set(false);
          this.loadError.set(true);
        })
        .finally(done);

      onCleanup(() => {
        cancelled = true;
      });
    });

    effect(() => {
      const current = this.displayNote();
      this.seo.update({
        title: current ? current.title : 'Note Not Found',
        description: current
          ? current.summary
          : 'The requested note could not be found on this site.',
        type: current ? 'article' : 'website',
        ...(current && {
          image: `/og/${current.slug}.png`,
          imageAlt: `${current.title}, a note by ${SITE_CONFIG.creator.name}`,
          imageWidth: 1200,
          imageHeight: 630,
        }),
        publishedTime: current?.date,
        tags: current?.tags,
        breadcrumbs: current
          ? [
              { name: 'Notes', path: '/notes' },
              { name: current.title, path: `/notes/${current.slug}` },
            ]
          : [],
        robots: current ? 'index, follow, max-image-preview:large' : 'noindex, nofollow',
      });
    });

    // A shared "#section" link has to wait for the note text before it can scroll.
    let landed = false;
    effect(() => {
      if (typeof window === 'undefined' || landed || !this.proseEl() || this.headings().length === 0) return;
      landed = true;
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      window.setTimeout(() =>
        document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' }),
      );
    });

    effect((onCleanup) => {
      const container = this.proseEl()?.nativeElement;
      const { hasMermaid } = this.parsed();
      const theme = this.themeService.theme();
      if (typeof window === 'undefined') return;
      if (!container || !hasMermaid || this.loading()) return;

      let cancelled = false;
      void this.renderMermaidDiagrams(container, theme, () => cancelled);

      onCleanup(() => {
        cancelled = true;
      });
    });
  }

  private markdownKey(slug: string) {
    return makeStateKey<string>(`note:${slug}`);
  }

  private async renderMermaidDiagrams(
    container: HTMLElement,
    theme: 'light' | 'dark',
    isCancelled: () => boolean,
  ): Promise<void> {
    const nodes = Array.from(container.querySelectorAll<HTMLElement>('.cn-mermaid[data-mermaid]'));
    if (nodes.length === 0) return;

    const { default: mermaid } = await import('mermaid');
    if (isCancelled()) return;

    const isDark = theme === 'dark';
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      flowchart: { curve: 'basis' },
      theme: 'base',
      themeVariables: {
        background: 'transparent',
        fontFamily: '"DM Sans Variable", ui-sans-serif, system-ui, sans-serif',
        fontSize: '17px',
        ...(isDark
          ? {
              primaryColor: '#18273d',
              primaryTextColor: '#e9eff7',
              primaryBorderColor: '#8dbbff',
              lineColor: '#a0afc3',
              secondaryColor: '#111d2f',
              tertiaryColor: '#0b1422',
              edgeLabelBackground: '#0b1422',
            }
          : {
              primaryColor: '#ebf0f6',
              primaryTextColor: '#0b1a2b',
              primaryBorderColor: '#0b50b8',
              lineColor: '#4a5b70',
              secondaryColor: '#f8fafc',
              tertiaryColor: '#ffffff',
              edgeLabelBackground: '#f8fafc',
            }),
      },
    });

    for (let i = 0; i < nodes.length; i++) {
      if (isCancelled()) return;
      const node = nodes[i];
      const encoded = node.getAttribute('data-mermaid');
      if (!encoded) continue;

      try {
        const definition = decodeURIComponent(encoded);
        const renderId = `cn-mermaid-${Date.now()}-${i}`;
        const { svg } = await mermaid.render(renderId, definition);
        if (isCancelled()) return;
        node.innerHTML = DOMPurify.sanitize(svg, {
          USE_PROFILES: { svg: true, svgFilters: true, html: true },
          ADD_TAGS: ['foreignObject'],
        });
        this.sizeDiagram(node.querySelector('svg'));
      } catch {
        // Keep the readable preformatted fallback if a diagram has a syntax typo.
      }
    }
  }

  /**
   * Narrow diagrams stay at their natural width instead of growing very tall, and
   * very wide ones scroll sideways instead of shrinking until the text is unreadable.
   */
  private sizeDiagram(svg: SVGSVGElement | null): void {
    const width = svg?.viewBox.baseVal?.width;
    if (!svg || !width) return;
    if (width < 704) svg.style.minWidth = `min(${Math.round(width)}px, 100%)`;
    else if (width > 1300) svg.style.minWidth = `${Math.round(width * 0.65)}px`;
  }

  retryLoad(): void {
    this.reloadTick.update((count) => count + 1);
  }

  @HostListener('window:scroll')
  updateReadProgress(): void {
    const el = this.articleEl()?.nativeElement;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const totalScrollable = Math.max(rect.height - window.innerHeight * 0.65, 1);
    const progressed = Math.min(Math.max(-rect.top, 0), totalScrollable);
    this.readProgress.set(Math.round((progressed / totalScrollable) * 100));

    // The last heading that has passed under the header is the one being read.
    let active = '';
    for (const { id } of this.headings()) {
      const top = document.getElementById(id)?.getBoundingClientRect().top;
      if (top === undefined || top > 140) break;
      active = id;
    }
    this.activeHeading.set(active);
  }

  scrollToHeading(event: Event, id: string): void {
    event.preventDefault();
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }

  async onProseClick(event: Event): Promise<void> {
    const target = event.target as HTMLElement | null;
    const button = target?.closest<HTMLButtonElement>('[data-copy-code]');
    if (!button) return;

    const encoded = button.getAttribute('data-copy-code');
    if (!encoded) return;

    try {
      await navigator.clipboard.writeText(decodeURIComponent(encoded));
      button.setAttribute('data-copied', 'true');
      button.textContent = 'Copied';
      window.setTimeout(() => {
        button.setAttribute('data-copied', 'false');
        button.textContent = 'Copy';
      }, 1800);
    } catch {
      button.textContent = 'Failed';
      window.setTimeout(() => {
        button.textContent = 'Copy';
      }, 1800);
    }
  }
}
