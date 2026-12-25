import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SeoService } from '../services/seo.service';

@Component({
  selector: 'app-not-found-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-5 py-20 text-center">
      <p class="font-mono text-sm font-medium text-accent tabular-nums">404</p>
      <h1 class="mt-3 text-4xl font-bold tracking-[-0.03em] text-fg sm:text-5xl">
        This page does not exist.
      </h1>
      <p class="mt-4 max-w-md text-base leading-relaxed text-muted">
        We couldn't find the page you were looking for. It may have moved, or the URL might have a small typo.
      </p>
      <div class="mt-8 flex flex-wrap items-center justify-center gap-3.5">
        <a
          routerLink="/"
          class="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover whitespace-nowrap"
        >
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m12 19-7-7 7-7" /><path d="M19 12H5" />
          </svg>
          Back home
        </a>
        <a
          routerLink="/notes"
          class="inline-flex min-h-[46px] items-center justify-center rounded-lg border border-border bg-surface px-6 py-2.5 text-sm font-medium text-fg transition-colors hover:border-accent/50 whitespace-nowrap"
        >
          Browse notes
        </a>
      </div>
    </div>
  `,
})
export class NotFoundComponent {
  private readonly seo = inject(SeoService);

  constructor() {
    this.seo.update({
      title: 'Page Not Found',
      description: 'The page you requested does not exist on this site.',
      robots: 'noindex, nofollow',
    });
  }
}
