import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NoteRowComponent } from '../components/note-row.component';
import { TopicNotesComponent } from '../components/topic-notes.component';
import { getSortedNotes } from '../data/notes';
import { getTopicBySlug, TOPICS, type TopicSlug } from '../data/topics';
import { SeoService } from '../services/seo.service';

@Component({
  selector: 'app-notes-page',
  standalone: true,
  imports: [NoteRowComponent, TopicNotesComponent],
  template: `
    <div class="mx-auto max-w-6xl px-5 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div class="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div class="max-w-2xl">
          <p class="text-sm font-medium text-accent">Written guides</p>
          <h1 class="mt-2.5 text-4xl font-bold tracking-[-0.03em] text-fg sm:text-5xl">
            Notes
          </h1>
          <p class="mt-4 text-base leading-relaxed text-muted sm:text-lg">
            Working notes written in plain English with code examples you can bookmark and revisit.
          </p>
        </div>

        <div class="relative w-full max-w-sm">
          <label for="notes-search" class="sr-only">Search notes</label>
          <svg
            class="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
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
            id="notes-search"
            type="search"
            [value]="query()"
            (input)="onSearchInput($event)"
            placeholder="Search notes, topics, or tags…"
            class="h-11 w-full rounded-lg border border-border bg-surface pl-11 pr-10 text-sm text-fg placeholder:text-muted/80 transition-colors focus:border-accent focus:outline-none"
          />
          @if (query()) {
            <button
              type="button"
              (click)="query.set('')"
              aria-label="Clear search"
              class="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:text-fg cursor-pointer"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 6 6 18" /><path d="m6 6 12 12" />
              </svg>
            </button>
          }
        </div>
      </div>

      <div
        role="group"
        aria-label="Filter notes by topic"
        class="mt-9 flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          (click)="activeTopic.set('all')"
          class="min-h-[38px] rounded-lg border px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          [class]="filterButtonClass(activeTopic() === 'all')"
        >
          All ({{ allNotes.length }})
        </button>
        @for (topic of topics; track topic.slug) {
          <button
            type="button"
            (click)="activeTopic.set(topic.slug)"
            class="min-h-[38px] rounded-lg border px-4 py-1.5 text-xs font-medium tabular-nums transition-colors whitespace-nowrap cursor-pointer"
            [class]="filterButtonClass(activeTopic() === topic.slug)"
          >
            {{ topic.shortTitle }}
            @if (countForTopic(topic.slug) > 0) {
              ({{ countForTopic(topic.slug) }})
            }
          </button>
        }
      </div>

      <p class="mt-6 text-xs text-muted tabular-nums">
        Showing {{ filteredNotes().length }} of {{ allNotes.length }}
        {{ allNotes.length === 1 ? 'note' : 'notes' }}
      </p>

      <div class="mt-6">
        @if (groupedTopic(); as topicSlug) {
          <app-topic-notes class="mt-9" [topic]="topicSlug" />
        } @else if (filteredNotes().length > 0) {
          <div class="border-t border-fg">
            @for (note of filteredNotes(); track note.slug) {
              <app-note-row [note]="note" />
            }
          </div>
        } @else {
          <div class="border-y border-border py-14">
            <h2 class="text-xl font-semibold text-fg">No notes found</h2>
            <p class="mt-2 text-sm text-muted">
              Nothing matched your current search and topic filter.
            </p>
            @if (hasActiveFilters()) {
              <button
                type="button"
                (click)="clearFilters()"
                class="mt-5 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-border px-5 py-2 text-sm font-medium text-fg hover:border-accent/50 cursor-pointer"
              >
                Clear filters
              </button>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class NotesComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  readonly topics = TOPICS;
  readonly allNotes = getSortedNotes();
  readonly activeTopic = signal<'all' | TopicSlug>('all');
  readonly query = signal('');

  readonly filteredNotes = computed(() => {
    const topicFilter = this.activeTopic();
    const normalized = this.query().trim().toLowerCase();

    return this.allNotes.filter((note) => {
      if (topicFilter !== 'all' && note.topic !== topicFilter) return false;
      if (!normalized) return true;
      const topicTitle = getTopicBySlug(note.topic)?.title.toLowerCase() ?? '';
      return (
        note.title.toLowerCase().includes(normalized) ||
        note.summary.toLowerCase().includes(normalized) ||
        note.tags.some((tag) => tag.toLowerCase().includes(normalized)) ||
        topicTitle.includes(normalized)
      );
    });
  });

  /** A chosen topic is shown by module. A search shows a plain list of matches. */
  readonly groupedTopic = computed(() => {
    const topic = this.activeTopic();
    const searching = this.query().trim().length > 0;
    return topic !== 'all' && !searching && this.filteredNotes().length > 0 ? topic : undefined;
  });

  readonly hasActiveFilters = computed(
    () => this.activeTopic() !== 'all' || this.query().trim().length > 0,
  );

  constructor() {
    this.seo.update({
      title: 'Notes on Software Architecture, .NET, Cloud & DevOps',
      description:
        'Search and filter practical technical notes on C# & .NET, Python, system design, Docker, CI/CD pipelines, and SQL indexing.',
    });

    this.route.queryParamMap.subscribe((params) => {
      const topicParam = params.get('topic');
      if (topicParam && TOPICS.some((topic) => topic.slug === topicParam)) {
        this.activeTopic.set(topicParam as TopicSlug);
      }
      const qParam = params.get('q');
      if (qParam !== null) {
        this.query.set(qParam);
      }
    });
  }

  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.query.set(input.value);
  }

  countForTopic(slug: TopicSlug): number {
    return this.allNotes.filter((note) => note.topic === slug).length;
  }

  clearFilters(): void {
    this.query.set('');
    this.activeTopic.set('all');
  }

  filterButtonClass(active: boolean): string {
    return active
      ? 'border-accent bg-accent text-accent-ink'
      : 'border-border bg-surface text-muted hover:border-accent/50 hover:text-fg';
  }
}
