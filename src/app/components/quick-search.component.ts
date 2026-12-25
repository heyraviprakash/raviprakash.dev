import {
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { getSortedNotes } from '../data/notes';
import { getTopicBySlug, TOPICS } from '../data/topics';
import { VIDEOS } from '../data/videos';
import { SearchService } from '../services/search.service';

interface SearchResult {
  id: string;
  kind: 'Topic' | 'Note' | 'Video';
  title: string;
  subtitle: string;
  route: string[];
  meta: string;
}

@Component({
  selector: 'app-quick-search',
  standalone: true,
  template: `
    @if (searchService.isOpen()) {
      <div
        class="fixed inset-0 z-[70] flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-sm"
        (click)="searchService.close()"
        role="presentation"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick search"
          class="w-full max-w-xl overflow-hidden rounded-[20px] border border-border bg-surface shadow-2xl"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-center gap-3 border-b border-border px-5 py-3.5">
            <svg
              class="h-4 w-4 shrink-0 text-muted"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
            </svg>
            <input
              #searchInput
              type="search"
              [value]="query()"
              (input)="onInput($event)"
              placeholder="Search notes, topics, or tags…"
              aria-label="Search notes and topics"
              class="w-full bg-transparent text-sm text-fg placeholder:text-muted/80 focus:outline-none sm:text-base"
            />
            <button
              type="button"
              (click)="searchService.close()"
              class="rounded-md border border-border px-2 py-0.5 font-mono text-[11px] text-muted hover:text-fg cursor-pointer shrink-0"
            >
              Esc
            </button>
          </div>

          <div class="max-h-[58vh] overflow-y-auto p-2">
            @if (results().length > 0) {
              <ul role="listbox" class="space-y-0.5">
                @for (item of results(); track item.id; let idx = $index) {
                  <li role="option" [attr.aria-selected]="activeIndex() === idx">
                    <button
                      type="button"
                      (mouseenter)="activeIndex.set(idx)"
                      (click)="selectItem(item)"
                      class="flex w-full items-start justify-between gap-4 rounded-xl px-3.5 py-3 text-left transition-colors cursor-pointer"
                      [class.bg-surface-elevated]="activeIndex() === idx"
                    >
                      <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-2 text-xs text-muted">
                          <span
                            class="font-medium"
                            [class.text-accent]="item.kind === 'Note'"
                            [class.text-fg]="item.kind === 'Topic'"
                          >
                            {{ item.kind }}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span class="truncate">{{ item.meta }}</span>
                        </div>
                        <p class="mt-0.5 truncate text-sm font-semibold text-fg">
                          {{ item.title }}
                        </p>
                        <p class="mt-0.5 line-clamp-1 text-xs text-muted">
                          {{ item.subtitle }}
                        </p>
                      </div>
                      <svg
                        class="mt-2 h-4 w-4 shrink-0 text-muted"
                        [class.text-accent]="activeIndex() === idx"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
                      </svg>
                    </button>
                  </li>
                }
              </ul>
            } @else {
              <div class="px-6 py-12 text-center">
                <p class="text-sm font-medium text-fg">No matches for "{{ query() }}"</p>
                <p class="mt-1 text-xs text-muted">
                  Try searching for Pub/Sub, Docker, SQL, Python, or Architecture.
                </p>
              </div>
            }
          </div>

          <div class="flex items-center justify-between border-t border-border bg-bg/50 px-5 py-2.5 text-[11px] text-muted">
            <span>Use ↑ ↓ to navigate, Enter to open</span>
            <span class="tabular-nums">{{ results().length }} results</span>
          </div>
        </div>
      </div>
    }
  `,
})
export class QuickSearchComponent {
  readonly searchService = inject(SearchService);
  private readonly router = inject(Router);
  private readonly inputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly query = signal('');
  readonly activeIndex = signal(0);

  private readonly index: SearchResult[] = [
    ...getSortedNotes().map((note) => ({
      id: `note:${note.slug}`,
      kind: 'Note' as const,
      title: note.title,
      subtitle: note.summary,
      route: ['/notes', note.slug],
      meta: `${getTopicBySlug(note.topic)?.shortTitle ?? note.topic} · ${note.readTime} min read`,
    })),
    ...TOPICS.map((topic) => ({
      id: `topic:${topic.slug}`,
      kind: 'Topic' as const,
      title: topic.title,
      subtitle: topic.description,
      route: ['/topics', topic.slug],
      meta: 'Category',
    })),
    ...VIDEOS.map((video) => ({
      id: `video:${video.id}`,
      kind: 'Video' as const,
      title: video.title,
      subtitle: video.summary,
      route: ['/videos'],
      meta: getTopicBySlug(video.topic)?.shortTitle ?? video.topic,
    })),
  ];

  private readonly searchableTags = new Map<string, string>([
    ...getSortedNotes().map((note): [string, string] => [
      `note:${note.slug}`,
      note.tags.join(' '),
    ]),
    ...TOPICS.map((topic): [string, string] => [
      `topic:${topic.slug}`,
      topic.covers.join(' '),
    ]),
  ]);

  readonly results = computed(() => {
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.index.slice(0, 8);
    }

    return this.index
      .filter((item) => {
        const extra = (this.searchableTags.get(item.id) ?? '').toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.meta.toLowerCase().includes(q) ||
          extra.includes(q)
        );
      })
      .slice(0, 12);
  });

  constructor() {
    effect(() => {
      if (this.searchService.isOpen()) {
        this.query.set('');
        this.activeIndex.set(0);
        window.setTimeout(() => {
          this.inputRef()?.nativeElement.focus();
        }, 0);
      }
    });
  }

  onInput(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.query.set(target.value);
    this.activeIndex.set(0);
  }

  selectItem(item: SearchResult): void {
    this.searchService.close();
    void this.router.navigate(item.route);
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeydown(event: KeyboardEvent): void {
    const isModK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    if (isModK) {
      event.preventDefault();
      this.searchService.toggle();
      return;
    }

    if (!this.searchService.isOpen()) return;

    const list = this.results();
    if (event.key === 'Escape') {
      event.preventDefault();
      this.searchService.close();
    } else if (event.key === 'ArrowDown' && list.length > 0) {
      event.preventDefault();
      this.activeIndex.update((i) => (i + 1) % list.length);
    } else if (event.key === 'ArrowUp' && list.length > 0) {
      event.preventDefault();
      this.activeIndex.update((i) => (i - 1 + list.length) % list.length);
    } else if (event.key === 'Enter' && list.length > 0) {
      event.preventDefault();
      const chosen = list[this.activeIndex()] ?? list[0];
      if (chosen) {
        this.selectItem(chosen);
      }
    }
  }
}
