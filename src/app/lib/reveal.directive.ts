import { Directive, ElementRef, OnDestroy, afterNextRender, inject } from '@angular/core';

/**
 * Fades the direct children of a container in, one after another, the first
 * time the container scrolls into view. Without IntersectionObserver, or when
 * the visitor prefers reduced motion, the content simply stays visible.
 */
@Directive({
  selector: '[cnReveal]',
  standalone: true,
})
export class RevealDirective implements OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observer?: IntersectionObserver;

  constructor() {
    afterNextRender(() => {
      if (
        typeof IntersectionObserver === 'undefined' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }

      // Prerendered content the visitor can already see must not blink out.
      if (this.host.getBoundingClientRect().top < window.innerHeight) return;

      this.host.classList.add('cn-reveal');
      this.observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            this.host.classList.add('cn-reveal-in');
            this.observer?.disconnect();
          }
        },
        // The tall top margin also catches content that a fast jump scrolls past.
        { rootMargin: '100000px 0px -10% 0px' },
      );
      this.observer.observe(this.host);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
