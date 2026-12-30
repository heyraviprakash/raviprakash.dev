import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { NoteItem } from '../data/notes';

/** A titled group of notes. The notes show once the title is clicked. */
@Component({
  selector: 'app-module-section',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'block border-b border-border' },
  template: `
    <details
      [id]="anchor()"
      [open]="open()"
      (toggle)="onToggle($event)"
      class="group/module scroll-mt-20"
    >
      <summary
        class="group flex cursor-pointer list-none items-center gap-5 py-5 [&::-webkit-details-marker]:hidden"
      >
        <span class="min-w-0 flex-1">
          @if (number(); as value) {
            <span class="mb-1 block text-xs font-medium text-accent">Module {{ value }}</span>
          }
          <h3
            class="text-xl font-semibold leading-snug tracking-[-0.02em] text-fg group-hover:text-accent"
          >
            {{ heading() }}
          </h3>
          <span class="mt-1 block max-w-2xl text-sm leading-relaxed text-muted">
            {{ description() }}
          </span>
        </span>
        <span class="shrink-0 text-xs tabular-nums text-muted">{{ countLabel() }}</span>
        <svg
          class="h-5 w-5 shrink-0 text-muted transition-transform group-open/module:rotate-180 group-hover:text-accent"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>

      <ol class="mb-6 border-t border-border sm:ml-6">
        @for (note of notes(); track note.slug) {
          <li class="border-b border-border last:border-b-0">
            <a [routerLink]="['/notes', note.slug]" class="group flex items-baseline gap-4 py-3.5">
              @if (number(); as value) {
                <span class="w-7 shrink-0 font-mono text-xs tabular-nums text-accent">
                  {{ value }}.{{ note.order }}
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
    </details>
  `,
})
export class ModuleSectionComponent {
  readonly anchor = input.required<string>();
  readonly heading = input.required<string>();
  readonly description = input.required<string>();
  readonly notes = input.required<NoteItem[]>();
  /** Left out for a group that is not a numbered module. */
  readonly number = input<number>();
  readonly open = input(false);
  readonly openChange = output<boolean>();

  readonly countLabel = computed(() =>
    this.notes().length === 1 ? '1 note' : `${this.notes().length} notes`,
  );

  onToggle(event: Event): void {
    const isOpen = (event.target as HTMLDetailsElement).open;
    if (isOpen !== this.open()) this.openChange.emit(isOpen);
  }
}
