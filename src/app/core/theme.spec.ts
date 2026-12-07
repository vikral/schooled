import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ThemePreference } from './theme';

describe('ThemePreference', () => {
  beforeEach(() => {
    localStorage.removeItem('schooled-theme');
    TestBed.configureTestingModule({ providers: [ThemePreference] });
  });

  afterEach(() => {
    localStorage.removeItem('schooled-theme');
    TestBed.inject(DOCUMENT).documentElement.removeAttribute('data-theme');
  });

  it('applies and persists a selected theme', () => {
    const preference = TestBed.inject(ThemePreference);
    preference.set('vintage');

    expect(preference.current()).toBe('vintage');
    expect(localStorage.getItem('schooled-theme')).toBe('vintage');
    expect(TestBed.inject(DOCUMENT).documentElement.getAttribute('data-theme')).toBe('vintage');
  });
});
