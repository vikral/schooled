import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { App } from './app';
import { SchooledTitleStrategy } from './app.config';
import { routes } from './app.routes';
import { safeInternalUrl } from './core/access';
import { ACADEMICS_API, MockAcademicsApi } from './core/api/academics';
import { MockSessionApi, SESSION_API } from './core/api/session';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter(routes),
        { provide: TitleStrategy, useClass: SchooledTitleStrategy },
        { provide: SESSION_API, useClass: MockSessionApi },
        { provide: ACADEMICS_API, useClass: MockAcademicsApi },
      ],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('redirects an unsigned visitor to sign-in with returnUrl and rejects unsafe return URLs', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/dashboard');
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(router.url).toBe('/login?returnUrl=%2Fdashboard');
    expect(compiled.querySelector('main h1')?.textContent).toContain('Sign in');
    expect(TestBed.inject(Title).getTitle()).toBe('Sign in | Schooled');

    expect(safeInternalUrl('/fees?studentId=123')).toBe('/fees?studentId=123');
    expect(safeInternalUrl('https://evil.example')).toBeNull();
    expect(safeInternalUrl('//evil.example/path')).toBeNull();
    expect(safeInternalUrl('/login')).toBeNull();
  });

  it('exposes Academics to admins, updates document title, and blocks non-admins', async () => {
    const api = TestBed.inject(SESSION_API);
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await api.login({ schoolCode: 'dps', email: 'admin@schooled.test', password: 'SchoolDemo2026' });
    fixture.detectChanges();

    const academicsLink = [...(fixture.nativeElement as HTMLElement).querySelectorAll('nav[aria-label="Modules"] a')]
      .find(item => item.textContent?.includes('Academics'));
    expect(academicsLink?.getAttribute('href')).toBe('/academics');

    await router.navigateByUrl('/academics');
    await fixture.whenStable();
    expect(router.url).toBe('/academics');
    expect(TestBed.inject(Title).getTitle()).toBe('Academics | Schooled');

    await api.login({ schoolCode: 'dps', email: 'teacher@schooled.test', password: 'SchoolDemo2026' });
    await router.navigateByUrl('/login');
    await router.navigateByUrl('/academics');
    expect(router.url).toBe('/access-denied');
  });

  it('links the mobile menu button to the sidebar and closes on Escape', async () => {
    const api = TestBed.inject(SESSION_API);
    await api.login({ schoolCode: 'dps', email: 'admin@schooled.test', password: 'SchoolDemo2026' });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const button = el.querySelector('button.menu') as HTMLButtonElement;
    expect(button.getAttribute('aria-controls')).toBe('app-sidebar');
    expect(button.getAttribute('aria-expanded')).toBe('false');

    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('aside#app-sidebar.open')).toBeTruthy();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('aside#app-sidebar.open')).toBeNull();
  });

  it('denies a parent access to admin routes', async () => {
    const api = TestBed.inject(SESSION_API);
    await api.login({ schoolCode: 'dps', email: 'parent@schooled.test', password: 'SchoolDemo2026' });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/settings');
    expect(router.url).toBe('/access-denied');
  });

  it('shows the notifications module to every signed-in role', async () => {
    const api = TestBed.inject(SESSION_API);
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;

    for (const role of ['admin', 'accountant', 'teacher', 'parent'] as const) {
      await api.login({ schoolCode: 'dps', email: role + '@schooled.test', password: 'SchoolDemo2026' });
      fixture.detectChanges();
      const link = [...compiled.querySelectorAll('nav[aria-label="Modules"] a')]
        .find(item => item.textContent?.includes('Notifications'));
      expect(link).toBeTruthy();
      expect(link?.getAttribute('href')).toBe('/notifications');
    }
  });

  it('shows Transport after Fees for parents only', async () => {
    const api = TestBed.inject(SESSION_API);
    const fixture = TestBed.createComponent(App);
    const compiled = fixture.nativeElement as HTMLElement;

    for (const role of ['admin', 'accountant', 'teacher', 'parent'] as const) {
      await api.login({ schoolCode: 'dps', email: role + '@schooled.test', password: 'SchoolDemo2026' });
      fixture.detectChanges();
      const links = [...compiled.querySelectorAll('nav[aria-label="Modules"] a')];
      const transportIndex = links.findIndex(item => item.textContent?.includes('Transport'));
      if (role === 'parent') {
        expect(transportIndex).toBeGreaterThan(-1);
        expect(links[transportIndex - 1]?.textContent).toContain('Fees');
        expect(links[transportIndex + 1]?.textContent).toContain('Attendance');
      } else {
        expect(transportIndex).toBe(-1);
      }
    }
  });

  it('allows a successful demo login and clears the session on sign out', async () => {
    const api = TestBed.inject(SESSION_API);
    const session = await api.login({
      schoolCode: 'dps',
      email: 'teacher@schooled.test',
      password: 'SchoolDemo2026',
    });

    expect(session.role).toBe('teacher');
    expect(session.school_id).toBe('3196776c-c975-405f-a221-29de31943cd8');
    expect(api.current()?.displayName).toBe('Priya Menon');

    api.logout();
    expect(api.current()).toBeNull();
  });

  it('rejects incomplete login details and invalid reset passwords', async () => {
    const api = TestBed.inject(SESSION_API);

    await expect(api.login({
      schoolCode: '',
      email: '',
      password: '',
    })).rejects.toThrow('Enter a school code, email and password.');

    await expect(api.resetPassword('demo-reset', 'too-short')).rejects.toThrow(
      'Use a valid reset token and at least 12 characters.',
    );
  });

  it('returns the same acknowledgement for known and unknown reset requests', async () => {
    const api = TestBed.inject(SESSION_API);

    await expect(api.forgotPassword('dps', 'known@schooled.test')).resolves.toBeUndefined();
    await expect(api.forgotPassword('unknown', 'unknown@example.test')).resolves.toBeUndefined();
  });
});
