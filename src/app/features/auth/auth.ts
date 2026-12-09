import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { roleHomes, safeInternalUrl } from '../../core/access';
import { roles, SESSION_API } from '../../core/api/session';
import type { Role, SchoolBrand } from '../../core/api/session';

@Component({
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-layout" [class.auth-split]="mode === 'login'">
      @if (mode === 'login') {
        <section class="auth-school" aria-live="polite">
          <div class="auth-school-content">
            @if (schoolBrand(); as brand) {
              @if (brand.logo) { <img class="auth-school-logo" [src]="brand.logo" [alt]="brand.name + ' logo'"> }
              @else { <span class="auth-school-mark" aria-hidden="true">{{ initials(brand.name) }}</span> }
              <h2>{{ brand.name }}</h2>
              <p>School management portal</p>
            } @else {
              <span class="auth-school-mark" aria-hidden="true">S</span>
              <h2>Your school portal</h2>
              <p>{{ brandMessage() || 'Enter your school code to load your school branding.' }}</p>
            }
            <div class="auth-powered">Powered by <strong>Schooled</strong></div>
          </div>
        </section>
      }
      <section class="surface auth">
        @if (mode !== 'login') {
          <div class="brand"><span aria-hidden="true">S</span><div>Schooled<small>School Management System</small></div></div>
        }
        <h1>{{ title }}</h1>
        @if (message()) { <p role="status">{{ message() }}</p> }
        @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
        <form (ngSubmit)="submit()">
          @if (mode !== 'reset') {
            <label>School code<input name="school" [(ngModel)]="schoolCode" (ngModelChange)="loadBrand($event)" required autocomplete="organization"></label>
            <label>Email<input name="email" type="email" [(ngModel)]="email" required autocomplete="username"></label>
          } @else {
            <label>Reset token<input name="token" [(ngModel)]="token" required></label>
          }
          @if (mode !== 'forgot') {
            <label>Password<input name="password" type="password" [(ngModel)]="password" required [attr.autocomplete]="mode === 'reset' ? 'new-password' : 'current-password'"></label>
          }
          @if (mode === 'reset') {
            <label>Confirm password<input name="confirmPassword" type="password" [(ngModel)]="confirmPassword" required autocomplete="new-password"></label>
          }
          <button type="submit" class="primary" [disabled]="busy()">{{ busy() ? 'Please wait…' : title }}</button>
        </form>
        @if (mode === 'login') {
          <a routerLink="/forgot-password">Forgot password?</a>
          <div class="demo"><p>Try a demo account</p>
            @for (role of roles; track role) {
              <button type="button" (click)="demo(role)" [disabled]="busy()">{{ role }}</button>
            }
          </div>
        } @else {
          <a routerLink="/login">Back to sign in</a>
          @if (mode === 'forgot' && message()) { <a routerLink="/reset-password">Open demo reset form</a> }
        }
      </section>
    </div>
  `,
  styles: `
    .auth-layout { width: min(460px, 100%); }
    .auth-layout.auth-split { width: min(1120px, 100%); min-height: calc(100dvh - 32px); display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(350px, .9fr); align-items: center; gap: clamp(24px, 5vw, 64px); }
    .auth-layout .auth { width: min(100%, 460px); justify-self: center; }
    .auth-school { position: relative; isolation: isolate; display: grid; min-height: 590px; place-items: center; overflow: hidden; padding: 48px; color: #fff; text-align: center; }
    .auth-school::before, .auth-school::after { position: absolute; z-index: -1; width: 280px; height: 280px; border: 1px solid rgba(255,255,255,.1); border-radius: 50%; content: ''; }
    .auth-school::before { top: -150px; right: -80px; }
    .auth-school::after { bottom: -180px; left: -90px; width: 360px; height: 360px; }
    .auth-school-content { display: grid; justify-items: center; gap: 16px; }
    .auth-school-logo, .auth-school-mark { width: 116px; height: 116px; border-radius: 26px; }
    .auth-school-logo { object-fit: contain; padding: 14px; background: white; box-shadow: 0 12px 30px rgba(0,0,0,.18); }
    .auth-school-mark { display: grid; place-items: center; background: rgba(255,255,255,.12); border: 1px solid rgba(255,255,255,.28); font: 700 2rem var(--font-heading); }
    .auth-school h2 { max-width: 100%; margin: 8px 0 0; color: white; font: 700 clamp(1.8rem, 3.4vw, 2.8rem) var(--font-heading); overflow-wrap: anywhere; }
    .auth-school p { margin: 0; color: #dce3ff; font-size: 1rem; }
    .auth-powered { margin-top: 40px; color: #c3ccee; font-size: .82rem; }
    .auth-powered strong { color: white; }
    @media (max-width: 760px) {
      .auth-layout.auth-split { min-height: 0; grid-template-columns: minmax(0, 1fr); gap: 18px; }
      .auth-school { min-height: 230px; padding: 26px 20px; }
      .auth-school-content { gap: 10px; }
      .auth-school-logo, .auth-school-mark { width: 72px; height: 72px; border-radius: 18px; }
      .auth-school-logo { padding: 9px; }
      .auth-school h2 { margin-top: 2px; font-size: 1.6rem; }
      .auth-powered { margin-top: 4px; }
    }
  `,
})
export class Auth {
  private readonly api = inject(SESSION_API);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly mode = this.route.snapshot.data['mode'] as 'login' | 'forgot' | 'reset';
  protected readonly title = { login: 'Sign in', forgot: 'Request password reset', reset: 'Reset password' }[this.mode];
  protected readonly roles = roles;
  protected readonly schoolBrand = signal<SchoolBrand | null>(null);
  protected readonly brandMessage = signal('');
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly busy = signal(false);
  protected schoolCode = 'dps';
  protected email = '';
  protected password = '';
  protected confirmPassword = '';
  protected token = this.route.snapshot.queryParamMap.get('token') ?? '';
  private brandRequest = 0;

  constructor() {
    if (this.mode === 'login') this.loadBrand(this.schoolCode);
  }

  protected demo(role: Role): void {
    this.email = role + '@schooled.test';
    this.password = 'SchoolDemo2026';
    void this.submit();
  }

  protected loadBrand(schoolCode: string): void {
    if (this.mode !== 'login') return;
    const request = ++this.brandRequest;
    this.schoolBrand.set(null);
    this.brandMessage.set('');
    void this.api.schoolBrand(schoolCode).then(brand => {
      if (request !== this.brandRequest) return;
      this.schoolBrand.set(brand);
      if (!brand) this.brandMessage.set('School branding is not available for this code.');
    }).catch(error => {
      if (request !== this.brandRequest) return;
      this.brandMessage.set(error instanceof Error ? error.message : 'School branding could not be loaded.');
    });
  }

  protected initials(name: string): string {
    return name.split(/\s+/).map(part => part[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      if (this.mode === 'reset' && this.password !== this.confirmPassword) {
        throw new Error('The passwords do not match.');
      }
      if (this.mode === 'forgot') {
        await this.api.forgotPassword(this.schoolCode, this.email);
        this.message.set('If the account exists, it will receive password reset instructions.');
      } else if (this.mode === 'reset') {
        await this.api.resetPassword(this.token, this.password);
        this.message.set('Password updated. Return to sign in.');
      } else {
        const session = await this.api.login({ schoolCode: this.schoolCode, email: this.email, password: this.password });
        const returnUrl = safeInternalUrl(this.route.snapshot.queryParamMap.get('returnUrl'));
        await this.router.navigateByUrl(returnUrl ?? roleHomes[session.role]);
      }
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
