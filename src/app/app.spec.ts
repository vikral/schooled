import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { MockSessionApi, SESSION_API } from './core/api/session';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes), { provide: SESSION_API, useClass: MockSessionApi }],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('redirects an unsigned visitor to the sign-in screen', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/dashboard');
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(router.url).toBe('/login');
    expect(compiled.querySelector('main h1')?.textContent).toContain('Sign in');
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
