import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { getNoteGroups } from '../data/notes';
import type { TopicSlug } from '../data/topics';
import { ModuleSectionComponent } from './module-section.component';

/** All notes of a topic by module, with links that jump to each module. */
@Component({
  selector: 'app-topic-notes',
  standalone: true,
  imports: [RouterLink, ModuleSectionComponent],
  host: { class: 'block' },
  template: `
    @if (modules().length > 0) {
      <nav aria-label="Modules" class="mb-10 flex flex-wrap gap-2">
        @for (entry of modules(); track entry.anchor) {
          <a
            [routerLink]="[]"
            [fragment]="entry.anchor"
            queryParamsHandling="preserve"
            class="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-accent/50 hover:text-fg"
          >
            <span class="font-mono tabular-nums text-accent">{{ entry.number }}</span>
            {{ entry.title }}
          </a>
        }
      </nav>
    }
    <div class="space-y-14">
      @for (group of groups(); track group.anchor) {
        <app-module-section [group]="group" />
      }
    </div>
  `,
})
export class TopicNotesComponent {
  readonly topic = input.required<TopicSlug>();
  readonly groups = computed(() => getNoteGroups(this.topic()));
  readonly modules = computed(() => this.groups().filter((group) => group.number));
}
