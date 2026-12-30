import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ModuleWithNotes } from '../data/notes';

/** The notes of one module as short links, with the open note marked. */
@Component({
  selector: 'app-module-notes-nav',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'block' },
  template: `
    <ol class="space-y-2.5 text-sm">
      @for (note of entry().notes; track note.slug) {
        <li>
          <a
            [routerLink]="['/notes', note.slug]"
            [attr.aria-current]="note.slug === currentSlug() ? 'page' : null"
            class="flex items-baseline gap-2.5 border-l-2 border-transparent pl-3 leading-snug text-muted transition-colors hover:text-accent aria-[current]:border-accent aria-[current]:font-medium aria-[current]:text-fg"
          >
            <span class="shrink-0 font-mono text-xs tabular-nums text-accent">
              {{ entry().module.number }}.{{ note.order }}
            </span>
            <span class="min-w-0">{{ note.title }}</span>
          </a>
        </li>
      }
    </ol>
  `,
})
export class ModuleNotesNavComponent {
  readonly entry = input.required<ModuleWithNotes>();
  readonly currentSlug = input.required<string>();
}
