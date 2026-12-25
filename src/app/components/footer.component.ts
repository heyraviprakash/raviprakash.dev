import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_CONFIG } from '../data/site';
import { TOPICS } from '../data/topics';
import { LogoComponent } from './logo.component';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, LogoComponent],
  template: `
    <footer class="mt-24 border-t border-border bg-surface/50">
      <div class="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:px-8">
        <div class="grid grid-cols-2 gap-10 sm:grid-cols-4 lg:gap-12">
          <div>
            <h3 class="text-sm font-semibold text-fg">Explore</h3>
            <ul class="mt-4 space-y-2.5 text-sm text-muted">
              <li><a routerLink="/" class="hover:text-fg transition-colors">Home</a></li>
              <li><a routerLink="/topics" class="hover:text-fg transition-colors">Topics</a></li>
              <li><a routerLink="/videos" class="hover:text-fg transition-colors">Videos</a></li>
              <li><a routerLink="/notes" class="hover:text-fg transition-colors">Notes</a></li>
              <li><a routerLink="/about" class="hover:text-fg transition-colors">About Ravi</a></li>
            </ul>
          </div>

          <div>
            <h3 class="text-sm font-semibold text-fg">Topics</h3>
            <ul class="mt-4 space-y-2.5 text-sm text-muted">
              @for (topic of topics; track topic.slug) {
                <li>
                  <a
                    [routerLink]="['/topics', topic.slug]"
                    class="hover:text-fg transition-colors"
                  >
                    {{ topic.shortTitle }}
                  </a>
                </li>
              }
            </ul>
          </div>

          <div>
            <h3 class="text-sm font-semibold text-fg">Follow</h3>
            <ul class="mt-4 space-y-2.5 text-sm text-muted">
              @for (social of socialLinks; track social.label) {
                <li>
                  @if (social.placeholder) {
                    <span class="inline-flex items-center gap-1.5 text-muted/70">
                      {{ social.label }}
                      <span class="text-xs">(soon)</span>
                    </span>
                  } @else {
                    <a
                      [href]="social.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="inline-flex items-center gap-1 hover:text-fg transition-colors"
                    >
                      {{ social.label }}
                    </a>
                  }
                </li>
              }
            </ul>
          </div>

          <div>
            <h3 class="text-sm font-semibold text-fg">Contact</h3>
            <ul class="mt-4 space-y-2.5 text-sm text-muted">
              <li>
                <a
                  [href]="'mailto:' + site.email"
                  class="hover:text-fg transition-colors break-all"
                >
                  {{ site.email }}
                </a>
              </li>
              <li class="pt-2 leading-relaxed">
                Questions, topic suggestions, or feedback are always welcome.
              </li>
            </ul>
          </div>
        </div>

        <div class="mt-14 flex flex-col gap-4 border-t border-border pt-7 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-center gap-3">
            <app-logo />
            <span aria-hidden="true" class="text-border">|</span>
            <span>© {{ currentYear }} {{ site.creator.handle }}</span>
          </div>
          <p class="text-xs text-muted">{{ site.tagline }}</p>
        </div>
        <p class="mt-4 text-xs text-muted/85">{{ site.creator.shortDisclaimer }}</p>
      </div>
    </footer>
  `,
})
export class FooterComponent {
  readonly site = SITE_CONFIG;
  readonly topics = TOPICS;
  readonly socialLinks = SITE_CONFIG.socialLinks.filter(
    (social) => social.label !== 'YouTube' || SITE_CONFIG.showYouTube,
  );
  readonly currentYear = new Date().getFullYear();
}
