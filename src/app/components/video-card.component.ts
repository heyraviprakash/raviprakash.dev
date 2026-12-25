import { Component, computed, input, signal } from '@angular/core';
import { getTopicBySlug } from '../data/topics';
import { getYouTubeThumbnailUrl, getYouTubeWatchUrl, type VideoItem } from '../data/videos';
import { formatDisplayDate } from '../lib/format';

@Component({
  selector: 'app-video-card',
  standalone: true,
  template: `
    <a
      [href]="watchUrl()"
      target="_blank"
      rel="noopener noreferrer"
      class="cn-card cn-card-interactive group flex h-full flex-col overflow-hidden"
    >
      <div class="relative aspect-video w-full overflow-hidden bg-surface-elevated">
        @if (!imgFailed()) {
          <img
            [src]="thumbnailUrl()"
            [alt]="video().title"
            loading="lazy"
            referrerpolicy="no-referrer"
            (error)="imgFailed.set(true)"
            class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        } @else {
          <div class="flex h-full w-full items-center justify-center bg-surface-elevated px-4 text-center text-sm text-muted">
            {{ video().title }}
          </div>
        }
        <div
          aria-hidden="true"
          class="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent"
        ></div>
        <span aria-hidden="true" class="absolute inset-0 flex items-center justify-center">
          <span class="inline-flex h-12 w-12 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-sm transition-transform group-hover:scale-105">
            <svg class="h-5 w-5 fill-current ml-0.5" viewBox="0 0 24 24">
              <polygon points="6 3 20 12 6 21 6 3" />
            </svg>
          </span>
        </span>
        @if (video().duration) {
          <span class="absolute bottom-3 right-3 rounded-md bg-black/75 px-2 py-0.5 font-mono text-xs tabular-nums text-white">
            {{ video().duration }}
          </span>
        }
      </div>

      <div class="flex flex-1 flex-col p-5">
        <div class="flex items-center gap-2 text-xs text-muted">
          <span class="font-medium text-accent">{{ topicLabel() }}</span>
          <span aria-hidden="true">·</span>
          <time [attr.datetime]="video().date">{{ formattedDate() }}</time>
        </div>
        <h3 class="mt-2.5 text-lg font-semibold leading-snug tracking-[-0.015em] text-fg group-hover:text-accent transition-colors">
          {{ video().title }}
        </h3>
        <p class="mt-2 text-sm leading-relaxed text-muted">{{ video().summary }}</p>
      </div>
    </a>
  `,
})
export class VideoCardComponent {
  readonly video = input.required<VideoItem>();
  readonly imgFailed = signal(false);

  readonly watchUrl = computed(() => getYouTubeWatchUrl(this.video().id));
  readonly thumbnailUrl = computed(() => getYouTubeThumbnailUrl(this.video().id));
  readonly topicLabel = computed(
    () => getTopicBySlug(this.video().topic)?.shortTitle ?? this.video().topic,
  );
  readonly formattedDate = computed(() => formatDisplayDate(this.video().date));
}
