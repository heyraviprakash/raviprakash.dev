import { Component } from '@angular/core';
import { SITE_CONFIG } from '../data/site';

/** The site's wordmark: the author's name, set in two weights. */
@Component({
  selector: 'app-logo',
  standalone: true,
  template: `
    <span class="font-display text-[1.15rem] tracking-[-0.03em] leading-none whitespace-nowrap text-fg">
      <span class="font-medium mr-[0.26em]">{{ site.brandFirst }}</span>
      <span class="font-bold text-accent">{{ site.brandSecond }}</span>
    </span>
  `,
})
export class LogoComponent {
  readonly site = SITE_CONFIG;
}
