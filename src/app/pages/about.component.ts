import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SITE_CONFIG } from '../data/site';
import { TOPICS } from '../data/topics';
import { SeoService } from '../services/seo.service';

@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="mx-auto max-w-6xl px-5 py-14 sm:px-6 sm:py-20 lg:px-8">
      <section class="grid items-start gap-12 lg:grid-cols-12">
        <div class="lg:col-span-7">
          <p class="text-sm font-medium text-accent">About me</p>
          <h1 class="mt-2.5 text-4xl font-bold tracking-[-0.03em] text-fg sm:text-5xl">
            {{ site.creator.name }}
          </h1>
          <p class="mt-3 text-base font-medium text-muted">
            {{ site.creator.role }}, {{ site.creator.experience }} in software
          </p>

          <div class="mt-7 space-y-5 text-base leading-relaxed text-muted">
            @for (paragraph of site.creator.fullBio; track paragraph) {
              <p class="text-fg/90">{{ paragraph }}</p>
            }
            <p class="text-fg/90">
              Online I go by <strong class="font-semibold text-fg">{{ site.creator.onlineName }}</strong>
              ({{ site.creator.handle }}) on YouTube, GitHub, LinkedIn and X.
            </p>
          </div>

          <div class="mt-8 flex flex-wrap items-center gap-3.5">
            @if (site.showYouTube) {
              <a
                [href]="site.youtubeUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-semibold text-accent-ink transition-colors hover:bg-accent-hover whitespace-nowrap"
              >
                <svg class="h-4 w-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <polygon points="6 3 20 12 6 21 6 3" />
                </svg>
                <span>YouTube</span>
              </a>
            }
            <a
              [href]="'mailto:' + site.email"
              class="inline-flex min-h-[46px] items-center justify-center rounded-lg border border-border bg-surface px-6 py-2.5 text-sm font-medium text-fg transition-colors hover:border-accent/50 whitespace-nowrap"
            >
              {{ site.email }}
            </a>
          </div>
        </div>

        <div class="lg:col-span-5">
          <div class="mx-auto w-full max-w-sm overflow-hidden rounded-[22px] border border-border bg-surface aspect-square lg:ml-auto lg:mr-0">
            @if (!avatarFailed()) {
              <img
                [src]="site.creator.avatar"
                [alt]="site.creator.name + ', ' + site.creator.role"
                referrerpolicy="no-referrer"
                (error)="avatarFailed.set(true)"
                class="h-full w-full object-cover object-center"
              />
            } @else {
              <div class="flex h-full w-full items-center justify-center font-display text-5xl font-bold text-accent">
                RP
              </div>
            }
          </div>
        </div>
      </section>

      <section class="mt-20 border-t border-border pt-16">
        <div class="max-w-2xl">
          <h2 class="text-3xl font-bold tracking-[-0.025em] text-fg">
            What these notes stand for
          </h2>
          <p class="mt-3 text-base leading-relaxed text-muted">{{ site.mission }}</p>
        </div>

        <div class="mt-10 grid gap-6 md:grid-cols-3">
          @for (principle of site.creator.principles; track principle.title) {
            <div class="border-t border-fg pt-5">
              <h3 class="text-lg font-semibold text-fg">{{ principle.title }}</h3>
              <p class="mt-2 text-sm leading-relaxed text-muted">{{ principle.description }}</p>
            </div>
          }
        </div>

        <div class="mt-12">
          <h3 class="text-base font-semibold text-fg">Topics I write about</h3>
          <div class="mt-4 flex flex-wrap gap-x-6 gap-y-2.5 text-sm">
            @for (topic of topics; track topic.slug) {
              <a
                [routerLink]="['/topics', topic.slug]"
                class="inline-flex items-center gap-1.5 text-muted hover:text-accent transition-colors"
              >
                <span>{{ topic.title }}</span>
                <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M5 12h14" /><path d="m12 5 7 7-7 7" />
                </svg>
              </a>
            }
          </div>
        </div>
      </section>

      <section class="mt-20 border-t border-border pt-16">
        <h2 class="text-3xl font-bold tracking-[-0.025em] text-fg">Tools I work with and am learning</h2>
        <p class="mt-2 max-w-xl text-sm text-muted sm:text-base">
          C#, .NET and databases are my day-to-day. I also work with Angular. Cloud and DevOps are where I'm building depth.
        </p>

        <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          @for (group of site.techStack; track group.category) {
            <div class="border-t border-fg pt-5">
              <h3 class="text-sm font-semibold text-fg">{{ group.category }}</h3>
              <ul class="mt-4 space-y-2 text-sm text-muted">
                @for (item of group.items; track item) {
                  <li>{{ item }}</li>
                }
              </ul>
            </div>
          }
        </div>
      </section>

      <section class="mt-16 border-t border-border pt-10">
        <p class="max-w-2xl text-sm leading-relaxed text-muted">
          {{ site.creator.disclaimer }}
        </p>
      </section>
    </div>
  `,
})
export class AboutComponent {
  private readonly seo = inject(SeoService);

  readonly site = SITE_CONFIG;
  readonly topics = TOPICS;
  readonly avatarFailed = signal(false);

  constructor() {
    this.seo.update({
      title: 'About Ravi Prakash, Software & Cloud Engineer',
      description:
        'Ravi Prakash is a senior software engineer (C# & .NET, SQL Server, PostgreSQL, Angular, Google Cloud). Online he goes by Hey Ravi Prakash (@heyraviprakash).',
      image: SITE_CONFIG.creator.avatar,
      imageAlt: 'Ravi Prakash, Software & Cloud Engineer',
      profile: true,
      breadcrumbs: [{ name: 'About', path: '/about' }],
    });
  }
}
