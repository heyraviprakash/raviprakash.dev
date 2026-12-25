import { Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_CONFIG } from '../data/site';

@Component({
  selector: 'app-empty-videos',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="cn-card overflow-hidden grid items-stretch md:grid-cols-12">
      <div class="relative md:col-span-5 min-h-[220px] bg-surface-elevated">
        @if (!imgFailed()) {
          <img
            [src]="site.assets.comingSoonVisual"
            alt="Quiet twilight desk setup with a studio microphone, open notebook, and laptop"
            loading="lazy"
            referrerpolicy="no-referrer"
            (error)="imgFailed.set(true)"
            class="h-full w-full object-cover"
          />
        } @else {
          <div class="flex h-full w-full items-center justify-center bg-surface-elevated">
            <svg class="h-10 w-10 text-accent/60" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <polygon points="6 3 20 12 6 21 6 3" />
            </svg>
          </div>
        }
      </div>
      <div class="flex flex-col justify-center p-7 sm:p-10 md:col-span-7">
        <h3 class="text-2xl font-semibold tracking-[-0.02em] text-fg">{{ title() }}</h3>
        <p class="mt-3 max-w-lg text-sm leading-relaxed text-muted sm:text-base">
          {{ description() }}
        </p>
        <div class="mt-6 flex flex-wrap items-center gap-3">
          <a
            routerLink="/notes"
            class="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-accent px-6 py-2.5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover whitespace-nowrap"
          >
            <span>Read the notes</span>
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
          </a>
          @if (site.showYouTube) {
            <a
              [href]="site.youtubeUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-border bg-transparent px-5 py-2.5 text-sm font-medium text-fg transition-colors hover:border-accent/50 whitespace-nowrap"
            >
              <svg class="h-3.5 w-3.5 fill-current shrink-0 text-accent" viewBox="0 0 24 24" aria-hidden="true">
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
              <span>YouTube</span>
            </a>
          }
        </div>
      </div>
    </div>
  `,
})
export class EmptyVideosComponent {
  readonly site = SITE_CONFIG;
  readonly imgFailed = signal(false);

  readonly title = input<string>('Written notes come first');
  readonly description = input<string>(
    'For now, I am sharing what I learn as written notes. Videos will come later, when I record them.',
  );
}
