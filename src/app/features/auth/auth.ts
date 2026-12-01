import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { roleHomes } from '../../core/access';
import { roles, SESSION_API } from '../../core/api/session';
import type { Role } from '../../core/api/session';

@Component({
  imports: [FormsModule, RouterLink],
  template: `
    <section class="surface auth">
      <div class="brand"><span aria-hidden="true">S</span><div>Schooled<small>School Management System</small></div></div>
      <h1>{{ title }}</h1>
      @if (message()) { <p role="status">{{ message() }}</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      <form (ngSubmit)="submit()">
        @if (mode !== 'reset') {
          <label>School code<input name="school" [(ngModel)]="schoolCode" required autocomplete="organization"></label>
          <label>Email<input name="email" type="email" [(ngModel)]="email" required autocomplete="username"></label>
        } @else {
          <label>Reset token<input name="token" [(ngModel)]="token" required></label>
        }
        @if (mode !== 'forgot') {
          <label>Password<input name="password" type="password" [(ngModel)]="password" required [attr.autocomplete]="mode === 'reset' ? 'new-password' : 'current-password'"></label>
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
  `,
})
export class Auth {
  private readonly api = inject(SESSION_API);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly mode = this.route.snapshot.data['mode'] as 'login' | 'forgot' | 'reset';
  protected readonly title = { login: 'Sign in', forgot: 'Request password reset', reset: 'Reset password' }[this.mode];
  protected readonly roles = roles;
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly busy = signal(false);
  protected schoolCode = 'dps';
  protected email = '';
  protected password = '';
  protected token = this.route.snapshot.queryParamMap.get('token') ?? '';

  protected demo(role: Role): void {
    this.email = role + '@schooled.test';
    this.password = 'SchoolDemo2026';
    void this.submit();
  }

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      if (this.mode === 'forgot') {
        await this.api.forgotPassword(this.schoolCode, this.email);
        this.message.set('If the account exists, it will receive password reset instructions.');
      } else if (this.mode === 'reset') {
        await this.api.resetPassword(this.token, this.password);
        this.message.set('Password updated. Return to sign in.');
      } else {
        const session = await this.api.login({ schoolCode: this.schoolCode, email: this.email, password: this.password });
        await this.router.navigateByUrl(roleHomes[session.role]);
      }
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Something went wrong. Try again.');
    } finally {
      this.busy.set(false);
    }
  }
}
