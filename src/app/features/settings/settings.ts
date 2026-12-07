import { Component, inject, signal } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { previewTemplate, SETTINGS_API } from '../../core/api/settings';
import type { NotificationTemplate, SchoolProfile, StaffUser } from '../../core/api/settings';
import type { Page } from '../../core/api/pagination';
import { roles } from '../../core/api/session';
import { ThemePreference, themes } from '../../core/theme';
import type { Theme } from '../../core/theme';
import { Pagination } from '../../shared/ui/pagination';

@Component({
  imports: [FormsModule, Pagination, TitleCasePipe],
  template: `
    <header class="dashboard-heading"><h1>School settings</h1></header>
    <nav class="directory-actions" aria-label="Settings sections">
      @for (tab of tabs; track tab) { <button type="button" [attr.aria-pressed]="active() === tab" (click)="select(tab)" [disabled]="busy()">{{ tab }}</button> }
    </nav>
    @if (busy()) { <p role="status">Updating settings…</p> }
    @if (error()) { <p role="alert" class="error">{{ error() }}</p><button type="button" (click)="load()" [disabled]="busy()">Reload settings</button> }
    @if (message()) { <p role="status">{{ message() }}</p> }
    <section class="surface settings-panel">
      @switch (active()) {
        @case ('School profile') {
          <h2>School profile</h2>
          @if (profile(); as row) {
            <form (ngSubmit)="saveProfile(row)">
              <label>School name<input name="name" [(ngModel)]="row.name" required></label>
              <label>School code<input name="code" [value]="row.code" readonly></label>
              <label>School logo (PNG, JPEG or WebP; up to 2 MB)
                <input type="file" accept="image/png,image/jpeg,image/webp" [disabled]="busy()" (change)="chooseLogo($event, row)">
              </label>
              @if (row.logo) {
                <div class="school-logo-preview">
                  <img [src]="row.logo" [alt]="row.name + ' logo'">
                  <button type="button" [disabled]="busy()" (click)="row.logo = null">Remove logo</button>
                </div>
              }
              <label>Email<input name="email" [(ngModel)]="row.email" type="email" required></label>
              <label>Phone<input name="phone" [(ngModel)]="row.phone" type="tel" required></label>
              <label>Timezone<input name="zone" [value]="row.timezone" readonly></label>
              <button class="primary" type="submit" [disabled]="busy()">Save school profile</button>
            </form>
          }
        }
        @case ('Users and roles') {
          <h2>Users and roles</h2>
          <button type="button" (click)="addUser()" [disabled]="busy()">Add user</button>
          @if (users(); as result) {
            <ul class="admission-list">
              @for (row of result.items; track row.id) {
                <li><div><strong>{{ row.name }}</strong><p>{{ row.email }} · {{ row.role }} · {{ row.status }}</p></div><button type="button" (click)="editUser(row)" [disabled]="busy()">Edit user</button></li>
              } @empty { <li>No school users.</li> }
            </ul>
            @if (result.pagination.total > 10) { <app-pagination [page]="result.pagination.page" [pageSize]="10" [total]="result.pagination.total" (changePage)="load($event)" /> }
          }
          @if (user(); as row) {
            <form (ngSubmit)="saveUser(row)">
              <label>Name<input name="name" [(ngModel)]="row.name" required></label>
              <label>Email<input name="email" [(ngModel)]="row.email" type="email" required></label>
              <label>Role<select name="role" [(ngModel)]="row.role">@for (role of roles; track role) { <option [value]="role">{{ role }}</option> }</select></label>
              <label>Status<select name="status" [(ngModel)]="row.status"><option value="active">Active</option><option value="disabled">Disabled</option></select></label>
              <div class="directory-actions"><button class="primary" type="submit" [disabled]="busy()">Save user</button><button type="button" (click)="user.set(null)">Cancel</button></div>
            </form>
          }
        }
        @case ('Notification templates') {
          <h2>Notification templates</h2>
          <button type="button" (click)="addTemplate()" [disabled]="busy()">Add template</button>
          @if (templates(); as result) {
            <ul class="admission-list">
              @for (row of result.items; track row.id) {
                <li><span>{{ row.name }} · {{ row.channel }}</span><button type="button" (click)="editTemplate(row)" [disabled]="busy()">Edit template</button></li>
              } @empty { <li>No notification templates.</li> }
            </ul>
            @if (result.pagination.total > 10) { <app-pagination [page]="result.pagination.page" [pageSize]="10" [total]="result.pagination.total" (changePage)="load($event)" /> }
          }
          @if (template(); as row) {
            <form (ngSubmit)="saveTemplate(row)">
              <label>Name<input name="name" [(ngModel)]="row.name" required></label>
              <label>Channel<select name="channel" [(ngModel)]="row.channel"><option>Portal</option><option>Email</option><option>SMS</option></select></label>
              <label>Message<textarea name="body" [(ngModel)]="row.body" required rows="5"></textarea></label>
              <p>Available placeholders: student_name, school_name, amount, due_date. Wrap each one in two braces.</p>
              <section><h3>Preview</h3><p class="sample">{{ render(row.body) || 'Enter a message to preview it.' }}</p></section>
              <div class="directory-actions"><button class="primary" type="submit" [disabled]="busy()">Save template</button><button type="button" (click)="template.set(null)">Cancel</button></div>
            </form>
          }
        }
        @case ('Appearance') {
          <h2>Appearance</h2>
          <p>Choose the visual style used across Schooled on this device.</p>
          <form (ngSubmit)="saveTheme()">
            <label>Theme
              <select name="theme" [(ngModel)]="selectedTheme">
                @for (theme of themes; track theme) { <option [value]="theme">{{ theme | titlecase }}</option> }
              </select>
            </label>
            <button type="submit" class="primary" [disabled]="busy()">Save appearance</button>
          </form>
        }
      }
    </section>
  `,
  styles: `
    .settings-panel { margin-top: 16px; }
    .settings-panel h2 { font: 700 1.3rem var(--font-heading); margin-bottom: 12px; }
    .settings-panel > p { color: #69718a; }
    form, form label { display: grid; gap: 8px; }
    form { max-width: 620px; gap: 12px; margin-top: 14px; }
    form select, form textarea { min-height: 44px; border: 1px solid var(--color-line); border-radius: 8px; padding: 8px; background: white; }
    .school-logo-preview { display: flex; align-items: center; gap: 14px; }
    .school-logo-preview img { width: 72px; height: 72px; object-fit: contain; border: 1px solid var(--color-line); border-radius: 12px; background: white; padding: 6px; }
    button[aria-pressed="true"] { background: var(--color-accent); color: white; }
    .sample { white-space: pre-wrap; overflow-wrap: anywhere; }
  `,
})
export class Settings {
  private readonly api = inject(SETTINGS_API);
  protected readonly tabs = ['School profile', 'Users and roles', 'Notification templates', 'Appearance'] as const;
  protected readonly active = signal<(typeof this.tabs)[number]>('School profile');
  protected readonly roles = roles;
  protected readonly themes = themes;
  private readonly appearance = inject(ThemePreference);
  protected selectedTheme: Theme = this.appearance.current();
  protected readonly render = previewTemplate;
  protected readonly profile = signal<SchoolProfile | null>(null);
  protected readonly users = signal<Page<StaffUser> | null>(null);
  protected readonly templates = signal<Page<NotificationTemplate> | null>(null);
  protected readonly user = signal<StaffUser | null>(null);
  protected readonly template = signal<NotificationTemplate | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');

  constructor() { void this.load(); }
  protected select(tab: (typeof this.tabs)[number]): void { this.active.set(tab); this.user.set(null); this.template.set(null); void this.load(); }
  protected load(page = 1): Promise<void> { return this.run(() => this.refresh(page)); }
  protected addUser(): void { this.user.set({ id: '', name: '', email: '', role: 'teacher', status: 'active' }); }
  protected editUser(row: StaffUser): void { this.user.set({ ...row }); }
  protected addTemplate(): void { this.template.set({ id: '', name: '', channel: 'Portal', body: '' }); }
  protected editTemplate(row: NotificationTemplate): void { this.template.set({ ...row }); }
  protected saveProfile(row: SchoolProfile): Promise<void> { return this.run(async () => { await this.api.saveProfile(row); await this.refresh(1); this.message.set('School profile saved.'); }); }
  protected chooseLogo(event: Event, profile: SchoolProfile): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.error.set('');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || !file.size || file.size > 2_000_000) {
      this.error.set('Choose a PNG, JPEG or WebP logo up to 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => this.error.set('The logo file could not be read.');
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        this.error.set('The logo file could not be read.');
        return;
      }
      profile.logo = reader.result;
    };
    reader.readAsDataURL(file);
  }
  protected saveUser(row: StaffUser): Promise<void> { return this.run(async () => { await this.api.saveUser(row); await this.refresh(1); this.user.set(null); this.message.set('User saved.'); }); }
  protected saveTemplate(row: NotificationTemplate): Promise<void> { return this.run(async () => { await this.api.saveTemplate(row); await this.refresh(1); this.template.set(null); this.message.set('Template saved.'); }); }
  protected saveTheme(): Promise<void> { return this.run(async () => { this.appearance.set(this.selectedTheme); this.message.set('Appearance saved.'); }); }
  private async refresh(page: number): Promise<void> {
    if (this.active() === 'School profile') this.profile.set(await this.api.profile());
    else if (this.active() === 'Users and roles') this.users.set(await this.api.users(page));
    else if (this.active() === 'Notification templates') this.templates.set(await this.api.templates(page));
    else this.selectedTheme = this.appearance.current();
  }
  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true); this.error.set(''); this.message.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'Settings could not be saved.'); }
    finally { this.busy.set(false); }
  }
}
