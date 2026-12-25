import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Topic } from '../data/topics';

/** One topic in a list, with its number of notes. */
@Component({
  selector: 'app-topic-row',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'block border-b border-border' },
  template: `
    <a
      [routerLink]="['/topics', topic().slug]"
      class="group flex items-baseline justify-between gap-6 py-4"
    >
      <span class="min-w-0">
        <span
          class="block font-display text-base font-semibold tracking-[-0.01em] text-fg underline-offset-4 decoration-1 group-hover:text-accent group-hover:underline"
        >
          {{ topic().title }}
        </span>
        <span class="mt-1 block max-w-xl text-sm leading-relaxed text-muted">
          {{ topic().description }}
        </span>
      </span>
      <span class="shrink-0 text-xs text-muted">{{ countLabel() }}</span>
    </a>
  `,
})
export class TopicRowComponent {
  readonly topic = input.required<Topic>();
  readonly noteCount = input.required<number>();

  readonly countLabel = computed(() =>
    this.noteCount() === 1 ? '1 note' : `${this.noteCount()} notes`,
  );
}
