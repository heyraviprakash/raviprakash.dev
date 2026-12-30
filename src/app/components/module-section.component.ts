import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { NoteModule } from '../data/modules';
import type { NoteItem } from '../data/notes';

/** One module of a topic, with its notes in reading order. */
@Component({
  selector: 'app-module-section',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'block' },
  template: `
    <section
      [id]="module().slug"
      [attr.aria-labelledby]="module().slug + '-title'"
      class="grid scroll-mt-20 gap-x-12 gap-y-5 border-t border-fg pt-6 lg:grid-cols-12"
    >
      <div class="lg:col-span-4">
        <p class="text-xs font-medium text-accent">Module {{ module().number }}</p>
        <h3
          [id]="module().slug + '-title'"
          class="mt-2 text-xl font-semibold leading-snug tracking-[-0.02em] text-fg"
        >
          {{ module().title }}
        </h3>
        <p class="mt-2 text-sm leading-relaxed text-muted">{{ module().description }}</p>
      </div>

      <ol class="lg:col-span-8 lg:-mt-3">
        @for (note of notes(); track note.slug) {
          <li class="border-b border-border">
            <a [routerLink]="['/notes', note.slug]" class="group flex items-baseline gap-4 py-3.5">
              <span class="w-7 shrink-0 font-mono text-xs tabular-nums text-accent">
                {{ module().number }}.{{ note.order }}
              </span>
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
  readonly module = input.required<NoteModule>();
  readonly notes = input.required<NoteItem[]>();
}
