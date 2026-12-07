import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { sections } from './core/access';
import { SESSION_API } from './core/api/session';
import { ThemePreference } from './core/theme';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  selector: 'app-root',
  template: `
    @if (session(); as user) {
      <div class="workspace">
        <aside [class.open]="menuOpen()">
          <div class="brand"><span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 8.5 12 4l9 4.5-9 4.5L3 8.5Z"/><path d="M7 10.5v5.2c2.7 2.2 7.3 2.2 10 0v-5.2M21 9v6"/></svg></span><div>Schooled</div></div>
          <nav aria-label="Modules">
            @for (item of navigation(); track item.path) {
              <a [routerLink]="['/', item.path]" routerLinkActive="selected" ariaCurrentWhenActive="page" (click)="menuOpen.set(false)">
                <span class="nav-icon" aria-hidden="true">
                  @if (item.path === 'notifications') {
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>
                  } @else if (item.path === 'transport') {
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 16V6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5V16"/><path d="M4 11h16M7 16h10M7 20h.01M17 20h.01M6 16l-2 2v2h3m11-4 2 2v2h-3"/></svg>
                  } @else { {{ item.icon }} }
                </span>{{ item.title }}
              </a>
            }
          </nav>
          <div class="school-context"><strong>{{ user.schoolName }}</strong><span>Academic year 2026–27</span></div>
          <footer class="sidebar-user">
            <span class="user-avatar" aria-label="Profile avatar">{{ initials(user.displayName) }}</span>
            <span class="user-details"><strong>{{ user.displayName }}</strong><small>{{ roleLabel(user.role) }}</small></span>
            <button type="button" class="sign-out" (click)="logout()"><span aria-hidden="true">↪</span><span>Sign out</span></button>
          </footer>
        </aside>
        <div class="workspace-body">
          <header class="topbar">
            <button class="menu" type="button" [attr.aria-expanded]="menuOpen()" (click)="menuOpen.update(open => !open)">
              <span aria-hidden="true">☰</span><span>Menu</span>
            </button>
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

  constructor() {
    inject(ThemePreference);
  }

  protected initials(name: string): string {
    return name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase();
  }

  protected roleLabel(role: string): string {
    return role.charAt(0).toUpperCase() + role.slice(1);
  }

  protected logout(): void {
    this.menuOpen.set(false);
    this.api.logout();
    void this.router.navigate(['/login']);
  }
}
