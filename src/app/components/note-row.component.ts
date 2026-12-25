import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { NoteItem } from '../data/notes';
import { getTopicBySlug } from '../data/topics';
import { formatDisplayDate } from '../lib/format';

/** One note in a list. The compact form leaves out the summary. */
@Component({
  selector: 'app-note-row',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'block border-b border-border' },
  template: `
    <a
      [routerLink]="['/notes', note().slug]"
      class="group grid gap-x-10 gap-y-2 py-5 sm:grid-cols-[minmax(0,1fr)_auto]"
    >
      <div class="max-w-2xl">
        <h3
          class="font-semibold leading-snug tracking-[-0.01em] text-fg underline-offset-4 decoration-1 group-hover:text-accent group-hover:underline"
          [class]="compact() ? 'text-base' : 'text-lg'"
        >
          {{ note().title }}
        </h3>
        @if (!compact()) {
          <p class="mt-1.5 text-sm leading-relaxed text-muted">{{ note().summary }}</p>
        }
      </div>
      <p class="flex gap-x-4 text-xs text-muted sm:flex-col sm:items-end sm:gap-y-1 sm:pt-1 sm:text-right">
        <span>{{ topicLabel() }}</span>
        <span>
          <time [attr.datetime]="note().date">{{ formattedDate() }}</time>, {{ note().readTime }} min
        </span>
      </p>
    </a>
  `,
})
export class NoteRowComponent {
  readonly note = input.required<NoteItem>();
  readonly compact = input(false);

  readonly topicLabel = computed(
    () => getTopicBySlug(this.note().topic)?.shortTitle ?? this.note().topic,
  );
  readonly formattedDate = computed(() => formatDisplayDate(this.note().date));
}
