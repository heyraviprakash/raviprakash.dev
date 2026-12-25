import { ViewportScroller } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { FooterComponent } from './components/footer.component';
import { HeaderComponent } from './components/header.component';
import { QuickSearchComponent } from './components/quick-search.component';
import { ThemeService } from './services/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, FooterComponent, QuickSearchComponent],
  template: `
    <div class="min-h-screen flex flex-col bg-bg text-fg">
      <app-header />
      <main id="main-content" tabindex="-1" class="flex-1 outline-none">
        <router-outlet />
      </main>
      <app-footer />
      <app-quick-search />
    </div>
  `,
})
export class AppComponent {
  // Eagerly initialize theme syncing on app boot
  private readonly _theme = inject(ThemeService);

  constructor() {
    // Keep "#section" targets clear of the sticky header.
    inject(ViewportScroller).setOffset([0, 96]);
  }
}
