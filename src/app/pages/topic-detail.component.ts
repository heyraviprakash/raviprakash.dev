import { Location } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { EmptyVideosComponent } from '../components/empty-videos.component';
import { ModuleSectionComponent } from '../components/module-section.component';
import { TopicIconComponent } from '../components/topic-icon.component';
import { VideoCardComponent } from '../components/video-card.component';
import { getModuleNotes, getNoteBySlug, getNotesByTopic, type NoteItem } from '../data/notes';
import { getTopicBySlug } from '../data/topics';
import { VIDEOS } from '../data/videos';
import { SeoService } from '../services/seo.service';
import { NotFoundComponent } from './not-found.component';

interface NoteGroup {
  anchor: string;
  number?: number;
  heading: string;
  description: string;
  notes: NoteItem[];
}

@Component({
  selector: 'app-topic-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    TopicIconComponent,
    ModuleSectionComponent,
    VideoCardComponent,
    EmptyVideosComponent,
    NotFoundComponent,
  ],
  template: `
    @if (topic(); as current) {
      <div class="mx-auto max-w-6xl px-5 py-14 sm:px-6 sm:py-20 lg:px-8">
        <a
          routerLink="/topics"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-fg transition-colors"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m12 19-7-7 7-7" /><path d="M19 12H5" />
          </svg>
          All topics
        </a>

        <div class="mt-8 grid gap-10 lg:grid-cols-12 lg:items-start">
          <div class="lg:col-span-8">
            <div class="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-elevated text-accent">
              <app-topic-icon [name]="current.icon" iconClass="h-6 w-6" />
            </div>
            <h1 class="mt-5 text-4xl font-bold tracking-[-0.03em] text-fg sm:text-[2.75rem] leading-[1.1]">
              {{ current.title }}
            </h1>
            <p class="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              {{ current.overview }}
            </p>

            <div class="mt-8">
              <h2 class="text-sm font-semibold text-fg">Things I write about here</h2>
              <ul class="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
                @for (item of current.covers; track item) {
                  <li class="inline-flex items-center gap-2">
                    <span aria-hidden="true" class="text-accent">·</span>
                    <span>{{ item }}</span>
                  </li>
                }
              </ul>
            </div>
          </div>

          @if (startHereNote(); as firstNote) {
            <div class="border-t border-fg pt-6 lg:col-span-4">
              <p class="text-xs font-medium text-accent">Good place to start</p>
              <h2 class="mt-2.5 text-lg font-semibold leading-snug tracking-[-0.015em] text-fg">
                {{ firstNote.title }}
              </h2>
              <p class="mt-2 text-sm leading-relaxed text-muted">{{ firstNote.summary }}</p>
              <p class="mt-4 text-xs text-muted tabular-nums">{{ firstNote.readTime }} min read</p>
              <a
                [routerLink]="['/notes', firstNote.slug]"
                class="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
              >
                <span>Read note</span>
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
                </svg>
              </a>
            </div>
          }
        </div>

        <section class="mt-16 pt-12 border-t border-border">
          <div class="flex items-end justify-between gap-4">
            <h2 class="text-2xl font-bold tracking-[-0.02em] text-fg">Notes</h2>
            <a
              routerLink="/notes"
              [queryParams]="{ topic: current.slug }"
              class="text-sm font-medium text-accent hover:text-accent-hover whitespace-nowrap"
            >
              Filter in all notes
            </a>
          </div>

          <div class="mt-6">
            @if (groups().length > 0) {
              <div class="border-t border-fg">
                @for (group of groups(); track group.anchor) {
                  <app-module-section
                    [anchor]="group.anchor"
                    [number]="group.number"
                    [heading]="group.heading"
                    [description]="group.description"
                    [notes]="group.notes"
                    [open]="openGroups().has(group.anchor)"
                    (openChange)="setOpen(group.anchor, $event)"
                  />
                }
              </div>
            } @else {
              <div class="border-y border-border py-12">
                <p class="text-base font-medium text-fg">
                  New notes for {{ current.title }} are coming soon.
                </p>
                <p class="mt-2 text-sm text-muted">
                  In the meantime, check out the note above or browse all published notes.
                </p>
                <a
                  routerLink="/notes"
                  class="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-lg border border-border px-5 py-2 text-sm font-medium text-fg hover:border-accent/50"
                >
                  Browse all notes
                </a>
              </div>
            }
          </div>
        </section>

        <section class="mt-16 pt-12 border-t border-border">
          <h2 class="text-2xl font-bold tracking-[-0.02em] text-fg">Videos</h2>
          <div class="mt-6">
            @if (relatedVideos().length > 0) {
              <div class="grid gap-6 md:grid-cols-3">
                @for (video of relatedVideos(); track video.id) {
                  <app-video-card [video]="video" />
                }
              </div>
            } @else {
              <app-empty-videos
                title="No videos in this topic yet"
                [description]="'The first ' + current.shortTitle + ' video is not recorded yet. Start with the written notes above.'"
              />
            }
          </div>
        </section>
      </div>
    } @else {
      <app-not-found-page />
    }
  `,
})
export class TopicDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly seo = inject(SeoService);

  private readonly location = inject(Location);
  private readonly fragment = toSignal(this.route.fragment, { initialValue: null });
  private readonly slug = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('slug') ?? '')),
    { initialValue: '' },
  );

  readonly topic = computed(() => getTopicBySlug(this.slug()));
  readonly relatedNotes = computed(() => {
    const current = this.topic();
    return current ? getNotesByTopic(current.slug) : [];
  });
  /**
   * The modules of the topic, then its other notes. A topic without modules is
   * one group of its own.
   */
  readonly groups = computed((): NoteGroup[] => {
    const current = this.topic();
    if (!current) return [];
    const modules = getModuleNotes(current.slug).map(({ module, notes }) => ({
      anchor: module.slug,
      number: module.number,
      heading: module.title,
      description: module.description,
      notes,
    }));
    const others = this.relatedNotes().filter((note) => !note.module);
    if (others.length === 0) return modules;
    return modules.length === 0
      ? [
          {
            anchor: current.slug,
            heading: current.title,
            description: current.description,
            notes: others,
          },
        ]
      : [
          ...modules,
          {
            anchor: 'more-notes',
            heading: 'More notes',
            description: 'Other notes on this topic.',
            notes: others,
          },
        ];
  });
  readonly openGroups = signal<ReadonlySet<string>>(new Set());
  readonly relatedVideos = computed(() => {
    const current = this.topic();
    return current ? VIDEOS.filter((video) => video.topic === current.slug) : [];
  });
  readonly startHereNote = computed(() => {
    const current = this.topic();
    if (!current) return undefined;
    return current.startHereNoteSlug
      ? getNoteBySlug(current.startHereNoteSlug)
      : this.relatedNotes()[0];
  });

  constructor() {
    // Open the module named in the address. A group on its own needs no click.
    effect(() => {
      const groups = this.groups();
      const fragment = this.fragment();
      this.openGroups.set(
        new Set(
          groups.length === 1
            ? [groups[0].anchor]
            : groups.filter(({ anchor }) => anchor === fragment).map(({ anchor }) => anchor),
        ),
      );
    });

    effect(() => {
      const current = this.topic();
      this.seo.update({
        title: current ? `Notes on ${current.title}` : 'Topic Not Found',
        description: current
          ? current.overview
          : 'The requested topic could not be found on this site.',
        breadcrumbs: current
          ? [
              { name: 'Topics', path: '/topics' },
              { name: current.title, path: `/topics/${current.slug}` },
            ]
          : [],
        // A topic page is worth listing once it has at least one note.
        robots: !current
          ? 'noindex, nofollow'
          : this.relatedNotes().length === 0
            ? 'noindex, follow'
            : undefined,
      });
    });
  }

  setOpen(anchor: string, open: boolean): void {
    this.openGroups.update((current) => {
      const next = new Set(current);
      if (open) next.add(anchor);
      else next.delete(anchor);
      return next;
    });
    // Keep the open module in the address, so that Back from a note returns to it.
    if (open && this.groups().length > 1) {
      this.location.replaceState(
        `/topics/${this.slug()}#${anchor}`,
        '',
        this.location.getState(),
      );
    }
  }
}
