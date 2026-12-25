import { Component, HostListener, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter } from 'rxjs';
import { SITE_CONFIG } from '../data/site';
import { SearchService } from '../services/search.service';
import { ThemeService } from '../services/theme.service';
import { LogoComponent } from './logo.component';

@Component({
  selector: 'app-header',
  standalone: true,
  // Without a box of its own, so the header sticks to the page and not to its host.
  host: { class: 'contents' },
  imports: [RouterLink, RouterLinkActive, LogoComponent],
  template: `
    <a
      href="#main-content"
      (click)="skipToContent($event)"
      class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[60] focus:rounded-lg focus:bg-accent focus:px-5 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-accent-ink"
    >
      Skip to content
    </a>

    <header class="sticky top-0 z-50 border-b border-border bg-bg/85 backdrop-blur-md">
      <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-6 lg:px-8">
        <a routerLink="/" [attr.aria-label]="site.brandName + ' home'" class="shrink-0">
          <app-logo />
        </a>

        <nav aria-label="Primary" class="hidden md:flex items-center gap-7 text-sm font-medium">
          @for (item of navItems; track item.to) {
            <a
              [routerLink]="item.to"
              routerLinkActive="text-fg font-semibold cn-nav-active"
              [routerLinkActiveOptions]="{ exact: false }"
              class="relative py-1 text-muted hover:text-fg whitespace-nowrap shrink-0 transition-colors"
            >
              {{ item.label }}
              <span
                aria-hidden="true"
                class="cn-nav-indicator absolute inset-x-0 -bottom-[21px] h-[2px] rounded-lg bg-accent opacity-0 transition-opacity"
              ></span>
            </a>
          }
        </nav>

        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            (click)="searchService.open()"
            aria-label="Quick search (Ctrl+K)"
            title="Quick search (Ctrl+K)"
            class="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 sm:px-3.5 text-xs text-muted transition-colors hover:border-accent/50 hover:text-fg cursor-pointer shrink-0 whitespace-nowrap"
          >
            <svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
            </svg>
            <span class="hidden lg:inline">Search</span>
            <kbd class="hidden lg:inline font-mono text-[10px] text-muted/80">Ctrl K</kbd>
          </button>

          <button
            type="button"
            (click)="themeService.toggle()"
            [attr.aria-label]="themeService.theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
            [attr.title]="themeService.theme() === 'dark' ? 'Light theme' : 'Dark theme'"
            class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:border-accent/50 hover:text-fg cursor-pointer shrink-0"
          >
            @if (themeService.theme() === 'dark') {
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2" /><path d="M12 20v2" />
                <path d="m4.93 4.93 1.41 1.41" /><path d="m17.66 17.66 1.41 1.41" />
                <path d="M2 12h2" /><path d="M20 12h2" />
                <path d="m6.34 17.66-1.41 1.41" /><path d="m19.07 4.93-1.41 1.41" />
              </svg>
            } @else {
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
            }
          </button>

          @if (site.showYouTube) {
            <a
              [href]="site.youtubeUrl"
              target="_blank"
              rel="noopener noreferrer"
              class="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <svg class="h-3.5 w-3.5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
              <span>YouTube</span>
            </a>
          }

          <button
            type="button"
            (click)="toggleMobile()"
            [attr.aria-expanded]="mobileOpen()"
            aria-controls="mobile-menu"
            [attr.aria-label]="mobileOpen() ? 'Close navigation menu' : 'Open navigation menu'"
            class="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-fg transition-colors hover:border-accent/50 cursor-pointer shrink-0"
          >
            @if (mobileOpen()) {
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 6 6 18" /><path d="m6 6 12 12" />
              </svg>
            } @else {
              <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <line x1="4" x2="20" y1="12" y2="12" />
                <line x1="4" x2="20" y1="6" y2="6" />
                <line x1="4" x2="20" y1="18" y2="18" />
              </svg>
            }
          </button>
        </div>
      </div>

      @if (mobileOpen()) {
        <div id="mobile-menu" class="md:hidden border-t border-border bg-surface px-5 pb-6 pt-4">
          <nav aria-label="Mobile" class="flex flex-col gap-1">
            @for (item of navItems; track item.to) {
              <a
                [routerLink]="item.to"
                routerLinkActive="bg-surface-elevated text-accent font-semibold"
                class="flex min-h-[44px] items-center rounded-xl px-3.5 text-base font-medium text-fg hover:bg-surface-elevated transition-colors"
              >
                {{ item.label }}
              </a>
            }
          </nav>
          @if (site.showYouTube) {
            <div class="mt-4 pt-4 border-t border-border">
              <a
                [href]="site.youtubeUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover"
              >
                <svg class="h-4 w-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <polygon points="6 3 20 12 6 21 6 3" />
                </svg>
                <span>Visit YouTube</span>
              </a>
            </div>
          }
        </div>
      }
    </header>
  `,
  styles: [
    `
      .cn-nav-active .cn-nav-indicator {
        opacity: 1;
      }
    `,
  ],
})
export class HeaderComponent {
  readonly site = SITE_CONFIG;
  readonly searchService = inject(SearchService);
  readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);

  readonly mobileOpen = signal(false);

  readonly navItems = [
    { label: 'Topics', to: '/topics' },
    { label: 'Videos', to: '/videos' },
    { label: 'Notes', to: '/notes' },
    { label: 'About', to: '/about' },
  ];

  constructor() {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.mobileOpen.set(false));
  }

  toggleMobile(): void {
    this.mobileOpen.update((open) => !open);
  }

  /** With <base href="/">, following the bare "#main-content" link would open the home page. */
  skipToContent(event: Event): void {
    event.preventDefault();
    document.getElementById('main-content')?.focus();
  }

  @HostListener('window:keydown.escape')
  closeOnEscape(): void {
    this.mobileOpen.set(false);
  }
}
