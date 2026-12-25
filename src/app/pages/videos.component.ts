import { Component, computed, inject, signal } from '@angular/core';
import { EmptyVideosComponent } from '../components/empty-videos.component';
import { VideoCardComponent } from '../components/video-card.component';
import { TOPICS, type TopicSlug } from '../data/topics';
import { VIDEOS } from '../data/videos';
import { SeoService } from '../services/seo.service';

@Component({
  selector: 'app-videos-page',
  standalone: true,
  imports: [VideoCardComponent, EmptyVideosComponent],
  template: `
    <div class="mx-auto max-w-6xl px-5 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div class="max-w-2xl">
        <p class="text-sm font-medium text-accent">Walkthroughs</p>
        <h1 class="mt-2.5 text-4xl font-bold tracking-[-0.03em] text-fg sm:text-5xl">
          Videos
        </h1>
        <p class="mt-4 text-base leading-relaxed text-muted sm:text-lg">
          Visual walkthroughs will live here alongside the written notes when recorded.
        </p>
      </div>

      <div
        role="group"
        aria-label="Filter videos by topic"
        class="mt-10 flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          (click)="activeTopic.set('all')"
          class="min-h-[38px] rounded-lg border px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
          [class]="filterButtonClass(activeTopic() === 'all')"
        >
          All topics
        </button>
        @for (topic of topics; track topic.slug) {
          <button
            type="button"
            (click)="activeTopic.set(topic.slug)"
            class="min-h-[38px] rounded-lg border px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
            [class]="filterButtonClass(activeTopic() === topic.slug)"
          >
            {{ topic.shortTitle }}
          </button>
        }
      </div>

      <div class="mt-10">
        @if (filteredVideos().length > 0) {
          <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            @for (video of filteredVideos(); track video.id) {
              <app-video-card [video]="video" />
            }
          </div>
        } @else if (sortedVideos.length === 0) {
          <app-empty-videos />
        } @else {
          <div class="cn-card p-10 text-center">
            <h2 class="text-xl font-semibold text-fg">No videos match this topic yet</h2>
            <p class="mt-2 text-sm text-muted">
              Try another category or view all published episodes.
            </p>
            <button
              type="button"
              (click)="activeTopic.set('all')"
              class="mt-5 inline-flex min-h-[40px] items-center justify-center rounded-lg border border-border px-5 py-2 text-sm font-medium text-fg hover:border-accent/50 cursor-pointer"
            >
              Show all topics
            </button>
          </div>
        }
      </div>
    </div>
  `,
})
export class VideosComponent {
  private readonly seo = inject(SeoService);

  readonly topics = TOPICS;
  readonly sortedVideos = [...VIDEOS].sort((a, b) => (a.date < b.date ? 1 : -1));
  readonly activeTopic = signal<'all' | TopicSlug>('all');

  readonly filteredVideos = computed(() => {
    const filter = this.activeTopic();
    return filter === 'all'
      ? this.sortedVideos
      : this.sortedVideos.filter((video) => video.topic === filter);
  });

  constructor() {
    this.seo.update({
      title: 'Videos',
      description:
        'Video walkthroughs, planned alongside the written notes on software architecture, C# & .NET, Python, Cloud & DevOps, and databases by Ravi Prakash.',
      // Nothing to index until the first video is published.
      robots: VIDEOS.length === 0 ? 'noindex, follow' : undefined,
    });
  }

  filterButtonClass(active: boolean): string {
    return active
      ? 'border-accent bg-accent text-accent-ink'
      : 'border-border bg-surface text-muted hover:border-accent/50 hover:text-fg';
  }
}
