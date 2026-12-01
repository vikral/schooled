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
});
