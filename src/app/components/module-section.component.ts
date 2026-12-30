import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { NoteGroup } from '../data/notes';

/** One group of notes: its title on the left, its notes on the right. */
@Component({
  selector: 'app-module-section',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'block' },
  template: `
    <section
      [id]="group().anchor"
      [attr.aria-labelledby]="group().anchor + '-title'"
      class="grid scroll-mt-20 gap-x-12 gap-y-5 border-t border-fg pt-6 lg:grid-cols-12"
    >
      <div class="lg:col-span-4">
        <p class="text-xs font-medium text-accent">{{ group().label }}</p>
        <h3
          [id]="group().anchor + '-title'"
          class="mt-2 text-xl font-semibold leading-snug tracking-[-0.02em] text-fg"
        >
          {{ group().title }}
        </h3>
        <p class="mt-2 text-sm leading-relaxed text-muted">{{ group().description }}</p>
      </div>

      <ol class="lg:col-span-8 lg:-mt-3">
        @for (note of group().notes; track note.slug) {
          <li class="border-b border-border">
            <a [routerLink]="['/notes', note.slug]" class="group flex items-baseline gap-4 py-3.5">
              @if (group().number; as number) {
                <span class="w-7 shrink-0 font-mono text-xs tabular-nums text-accent">
                  {{ number }}.{{ note.order }}
                </span>
              }
              <span
                class="min-w-0 flex-1 font-display text-base font-semibold leading-snug tracking-[-0.01em] text-fg underline-offset-4 decoration-1 group-hover:text-accent group-hover:underline"
              >
                {{ note.title }}
              </span>
              <span class="shrink-0 text-xs tabular-nums text-muted">{{ note.readTime }} min</span>
            </a>
          </li>
        }
      </ol>
    </section>
  `,
})
export class ModuleSectionComponent {
  readonly group = input.required<NoteGroup>();
}
