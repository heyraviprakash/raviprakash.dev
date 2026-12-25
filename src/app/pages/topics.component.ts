import { Component, inject } from '@angular/core';
import { TopicRowComponent } from '../components/topic-row.component';
import { getSortedNotes } from '../data/notes';
import { TOPICS } from '../data/topics';
import { SeoService } from '../services/seo.service';

@Component({
  selector: 'app-topics-page',
  standalone: true,
  imports: [TopicRowComponent],
  template: `
    <div class="mx-auto max-w-6xl px-5 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div class="max-w-2xl">
        <p class="text-sm font-medium text-accent">Explore by category</p>
        <h1 class="mt-2.5 text-4xl font-bold tracking-[-0.03em] text-fg sm:text-5xl">
          Topics
        </h1>
        <p class="mt-4 text-base leading-relaxed text-muted sm:text-lg">
          My notes and walkthroughs grouped into seven areas I work with, study, and learn.
        </p>
      </div>

      <div class="mt-12 border-t border-fg">
        @for (topic of topics; track topic.slug) {
          <app-topic-row [topic]="topic" [noteCount]="countNotesForTopic(topic.slug)" />
        }
      </div>
    </div>
  `,
})
export class TopicsComponent {
  private readonly seo = inject(SeoService);
  readonly topics = TOPICS;
  readonly allNotes = getSortedNotes();

  constructor() {
    this.seo.update({
      title: 'Topics: Architecture, C# & .NET, Python, Cloud, Databases',
      description:
        'Browse all 7 topics: Software Engineering, Architecture & System Design, C# & .NET, Python, Cloud & DevOps, Databases, and Career & Tools.',
    });
  }

  countNotesForTopic(slug: string): number {
    return this.allNotes.filter((note) => note.topic === slug).length;
  }
}
