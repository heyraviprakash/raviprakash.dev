import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyVideosComponent } from '../components/empty-videos.component';
import { NoteRowComponent } from '../components/note-row.component';
import { TopicRowComponent } from '../components/topic-row.component';
import { VideoCardComponent } from '../components/video-card.component';
import { getSortedNotes } from '../data/notes';
import { LEARNING_PATHS } from '../data/paths';
import { SITE_CONFIG } from '../data/site';
import { TOPICS } from '../data/topics';
import { VIDEOS } from '../data/videos';
import { RevealDirective } from '../lib/reveal.directive';
import { SeoService } from '../services/seo.service';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    RouterLink,
    TopicRowComponent,
    NoteRowComponent,
    VideoCardComponent,
    EmptyVideosComponent,
    RevealDirective,
  ],
  template: `
    <div>
      <!-- Hero: the promise at full size, coming into focus -->
      <section class="border-b border-border">
        <div class="mx-auto max-w-6xl px-5 pb-10 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
          <div class="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div class="lg:col-span-8">
              <p class="text-sm font-medium text-muted">{{ site.creator.name }}, {{ site.creator.role }}</p>

              <h1 class="mt-3.5 max-w-xl text-[clamp(2.15rem,3.8vw,3.35rem)] font-bold leading-[1.09] tracking-[-0.032em] text-fg">
                {{ site.taglinePrefix }}
                <span class="cn-clear block text-accent">{{ site.taglineHighlight }}</span>
              </h1>

              <p class="mt-5 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
                {{ site.heroIntro }}
              </p>

              <div class="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  routerLink="/notes"
                  class="inline-flex min-h-[50px] items-center justify-center rounded-lg bg-accent px-7 py-3 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover whitespace-nowrap"
                >
                  Explore notes
                </a>
                @if (site.showYouTube) {
                  <a
                    [href]="site.youtubeUrl"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex min-h-[50px] items-center justify-center rounded-lg border border-border px-6 py-3 text-sm font-medium text-fg transition-colors hover:border-accent hover:text-accent whitespace-nowrap"
                  >
                    YouTube
                  </a>
                }
              </div>
            </div>

            <div class="lg:col-span-4">
              <div class="aspect-[4/3] w-full overflow-hidden rounded-xl bg-surface-elevated sm:max-w-md lg:aspect-[4/5] lg:max-w-none">
                @if (!heroImgFailed()) {
                  <img
                    [src]="site.assets.heroVisual"
                    [alt]="site.creator.name + ' at his engineering desk with laptop, notebook, coffee mug, and code editor monitor behind him'"
                    width="1200"
                    height="896"
                    fetchpriority="high"
                    referrerpolicy="no-referrer"
                    (error)="heroImgFailed.set(true)"
                    class="h-full w-full object-cover object-[52%_50%]"
                  />
                } @else {
                  <div class="flex h-full w-full items-center justify-center p-8 text-center text-lg font-medium text-muted">
                    {{ site.creator.name }}
                  </div>
                }
              </div>
            </div>
          </div>

          <div class="mt-12 flex flex-wrap items-center gap-x-8 gap-y-2 text-xs text-muted sm:text-sm">
            <span>{{ sortedNotes.length }} working notes</span>
            <span>{{ topics.length }} topics</span>
          </div>
        </div>
      </section>

      <!-- Recent notes (leads the showcase) -->
      <section class="mx-auto max-w-6xl px-5 pt-20 sm:px-6 sm:pt-24 lg:px-8">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="text-3xl font-bold tracking-[-0.025em] text-fg sm:text-[2.15rem]">
              Recent notes
            </h2>
            <p class="mt-2 max-w-xl text-sm text-muted sm:text-base">
              Working notes, design trade-offs, and examples I build myself.
            </p>
          </div>
          <a
            routerLink="/notes"
            class="group inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover whitespace-nowrap shrink-0"
          >
            Browse all notes
            <svg class="h-4 w-4 transition-transform group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
            </svg>
          </a>
        </div>

        <div cnReveal class="mt-10 grid gap-x-12 gap-y-6 lg:grid-cols-12">
          <a
            [routerLink]="['/notes', featuredNote.slug]"
            class="group block border-t border-fg pt-6 lg:col-span-5"
          >
            <p class="text-sm text-muted">
              Newest, {{ featuredNote.readTime }} min read
            </p>
            <h3 class="mt-3 text-2xl font-bold leading-snug tracking-[-0.02em] text-fg underline-offset-4 decoration-1 group-hover:text-accent group-hover:underline">
              {{ featuredNote.title }}
            </h3>
            <p class="mt-3 text-base leading-relaxed text-muted">{{ featuredNote.summary }}</p>
          </a>
          <div class="lg:col-span-7 lg:border-t lg:border-fg">
            @for (note of latestNotes; track note.slug) {
              <app-note-row [note]="note" [compact]="true" />
            }
          </div>
        </div>
      </section>

      <!-- Topics I explore -->
      <section class="mx-auto max-w-6xl px-5 pt-20 sm:px-6 sm:pt-24 lg:px-8">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="text-3xl font-bold tracking-[-0.025em] text-fg sm:text-[2.15rem]">
              Topics I explore
            </h2>
            <p class="mt-2 max-w-xl text-sm text-muted sm:text-base">
              Seven areas I work with, study, and jot notes down on as I learn.
            </p>
          </div>
          <a
            routerLink="/topics"
            class="group inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover whitespace-nowrap shrink-0"
          >
            View all topics
            <svg class="h-4 w-4 transition-transform group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
            </svg>
          </a>
        </div>

        <div cnReveal class="mt-10 border-t border-fg">
          @for (topic of topics; track topic.slug) {
            <app-topic-row [topic]="topic" [noteCount]="countNotesForTopic(topic.slug)" />
          }
        </div>
      </section>

      <!-- Reading order -->
      <section class="mx-auto max-w-6xl px-5 pt-20 sm:px-6 sm:pt-24 lg:px-8">
        <div>
          <h2 class="text-3xl font-bold tracking-[-0.025em] text-fg sm:text-[2.15rem]">
            Reading order
          </h2>
          <p class="mt-2 max-w-2xl text-sm text-muted sm:text-base">
            Most notes stand on their own, but if you want to browse by theme, here is a loose order for how they connect.
          </p>
        </div>

        <div cnReveal class="mt-10 grid gap-10 lg:grid-cols-3">
          @for (path of learningPaths; track path.id) {
            <div class="flex h-full flex-col border-t border-fg pt-6">
              <h3 class="text-xl font-semibold tracking-[-0.02em] text-fg">
                {{ path.title }}
              </h3>
              <p class="mt-2 text-sm leading-relaxed text-muted">{{ path.subtitle }}</p>

              <ol class="mt-6 flex-1 space-y-4">
                @for (step of path.steps; track step.id; let i = $index) {
                  <li class="flex items-start gap-3">
                    <span
                      class="mt-0.5 font-mono text-xs tabular-nums shrink-0 text-accent"
                    >
                      {{ formatStepNumber(i + 1) }}
                    </span>
                    <div class="min-w-0 flex-1">
                      <a
                        [routerLink]="step.noteSlug ? ['/notes', step.noteSlug] : ['/topics', step.topicSlug]"
                        class="text-sm font-medium text-fg transition-colors hover:text-accent"
                      >
                        {{ step.title }}
                      </a>
                      <p class="mt-0.5 text-xs leading-relaxed text-muted">{{ step.detail }}</p>
                    </div>
                  </li>
                }
              </ol>
            </div>
          }
        </div>
      </section>

      <!-- Videos (quietly below written notes) -->
      <section class="mx-auto max-w-6xl px-5 pt-20 sm:px-6 sm:pt-24 lg:px-8">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 class="text-3xl font-bold tracking-[-0.025em] text-fg sm:text-[2.15rem]">
              Videos
            </h2>
            <p class="mt-2 max-w-xl text-sm text-muted sm:text-base">
              Visual walkthroughs will live here alongside the written notes when recorded.
            </p>
          </div>
          @if (latestVideos.length > 0) {
            <a
              routerLink="/videos"
              class="group inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover whitespace-nowrap shrink-0"
            >
              All videos
              <svg class="h-4 w-4 transition-transform group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
              </svg>
            </a>
          }
        </div>

        <div class="mt-10">
          @if (latestVideos.length > 0) {
            <div class="grid gap-6 md:grid-cols-3">
              @for (video of latestVideos; track video.id) {
                <app-video-card [video]="video" />
              }
            </div>
          } @else {
            <app-empty-videos />
          }
        </div>
      </section>

      <!-- About strip -->
      <section cnReveal class="mx-auto max-w-6xl px-5 pt-16 sm:px-6 sm:pt-20 lg:px-8">
        <div class="flex flex-col items-start gap-7 border-t border-fg pb-20 pt-10 sm:flex-row sm:items-center lg:gap-10">
          <div class="h-24 w-24 shrink-0 overflow-hidden rounded-full border border-border bg-surface-elevated sm:h-28 sm:w-28">
            @if (!avatarFailed()) {
              <img
                [src]="site.creator.avatar"
                [alt]="'Portrait of ' + site.creator.name"
                loading="lazy"
                referrerpolicy="no-referrer"
                (error)="avatarFailed.set(true)"
                class="h-full w-full object-cover object-top"
              />
            } @else {
              <div class="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-accent">
                RP
              </div>
            }
          </div>

          <div class="flex-1">
            <h2 class="text-2xl font-bold tracking-[-0.02em] text-fg sm:text-3xl">
              Hi, I'm Ravi.
            </h2>
            <p class="mt-2.5 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              {{ site.creator.shortBio }}
            </p>
            <div class="mt-5">
              <a
                routerLink="/about"
                class="group inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:text-accent-hover"
              >
                More about me
                <svg class="h-4 w-4 transition-transform group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class HomeComponent {
  private readonly seo = inject(SeoService);

  readonly site = SITE_CONFIG;
  readonly topics = TOPICS;
  readonly learningPaths = LEARNING_PATHS;
  readonly sortedNotes = getSortedNotes();
  readonly featuredNote = this.sortedNotes[0];
  readonly latestNotes = this.sortedNotes.slice(1, 6);
  readonly latestVideos = [...VIDEOS].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 3);

  readonly heroImgFailed = signal(false);
  readonly avatarFailed = signal(false);

  constructor() {
    this.seo.update({
      title: SITE_CONFIG.seoTitle,
      description: SITE_CONFIG.seoDescription,
    });
  }

  countNotesForTopic(slug: string): number {
    return this.sortedNotes.filter((note) => note.topic === slug).length;
  }

  formatStepNumber(num: number): string {
    return String(num).padStart(2, '0');
  }
}
