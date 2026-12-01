import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { sections } from './core/access';
import { SESSION_API } from './core/api/session';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  template: `
    @if (session(); as user) {
      <div class="workspace">
        <aside [class.open]="menuOpen()">
          <div class="brand"><span aria-hidden="true">S</span><div>Schooled<small>{{ user.schoolName }}</small></div></div>
          <nav aria-label="Modules">
            @for (item of navigation(); track item.path) {
              <a [routerLink]="['/', item.path]" routerLinkActive="selected" ariaCurrentWhenActive="page" (click)="menuOpen.set(false)">
                <span aria-hidden="true">{{ item.icon }}</span>{{ item.title }}
              </a>
            }
          </nav>
        </aside>
        <div class="workspace-body">
          <header class="topbar">
            <button class="menu" type="button" [attr.aria-expanded]="menuOpen()" (click)="menuOpen.update(open => !open)">Menu</button>
            <span>{{ user.schoolName }}</span>
            <button type="button" (click)="logout()">Sign out</button>
          </header>
          <main class="page"><router-outlet /></main>
        </div>
      </div>
    } @else {
      <main class="public"><router-outlet /></main>
    }
  `,
})
export class App {
  private readonly api = inject(SESSION_API);
  private readonly router = inject(Router);
  protected readonly session = this.api.current;
  protected readonly menuOpen = signal(false);
  protected readonly navigation = computed(() => {
    const user = this.session();
    return user ? sections.filter(item => item.roles.some(role => role === user.role)) : [];
  });

  protected logout(): void {
    this.menuOpen.set(false);
    this.api.logout();
    void this.router.navigate(['/login']);
  }
}
