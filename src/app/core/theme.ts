import { Injectable, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';

export const themes = ['modern', 'classic', 'vintage'] as const;
export type Theme = (typeof themes)[number];

function isTheme(value: string | null): value is Theme {
  return value !== null && themes.some(theme => theme === value);
}

@Injectable({ providedIn: 'root' })
export class ThemePreference {
  private readonly document = inject(DOCUMENT);
  private readonly state = signal<Theme>(this.readStoredTheme());
  readonly current = this.state.asReadonly();

  constructor() {
    this.apply(this.current());
  }

  set(theme: Theme): void {
    localStorage.setItem('schooled-theme', theme);
    this.state.set(theme);
    this.apply(theme);
  }

  private readStoredTheme(): Theme {
    const stored = localStorage.getItem('schooled-theme');
    return isTheme(stored) ? stored : 'modern';
  }

  private apply(theme: Theme): void {
    this.document.documentElement.setAttribute('data-theme', theme);
  }
}
