import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NOTIFICATIONS_API } from '../../core/api/notifications';
import type { NotificationAudience, NotificationDraft, SchoolNotification } from '../../core/api/notifications';
import type { Page } from '../../core/api/pagination';
import { SESSION_API } from '../../core/api/session';
import type { Role } from '../../core/api/session';
import { Pagination } from '../../shared/ui/pagination';

const roleOptions: readonly { value: Role; label: string }[] = [
  { value: 'admin', label: 'Administrators' },
  { value: 'accountant', label: 'Accountants' },
  { value: 'teacher', label: 'Teachers' },
  { value: 'parent', label: 'Parents' },
];

function schoolDateTimeLocal(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const value = (type: string) => parts.find(part => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}T${value('hour')}:${value('minute')}`;
}

function schoolDateTimeIso(value: string): string {
  const timestamp = Date.parse(value + ':00+05:30');
  if (!Number.isFinite(timestamp)) throw new Error('Choose a valid notification date and time.');
  return new Date(timestamp).toISOString();
}

@Component({
  imports: [FormsModule, Pagination],
  template: `
    <header class="dashboard-heading">
      <div><p>{{ isAdmin ? 'School-wide communication' : 'Messages for your role' }}</p><h1>Notifications</h1></div>
      @if (isAdmin) { <button class="primary" type="button" (click)="compose()" [disabled]="busy()">Create notification</button> }
    </header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p><button type="button" (click)="load(page)" [disabled]="busy()">Retry</button> }
    @if (success()) { <p class="notification-success" role="status">{{ success() }}</p> }

    @if (isAdmin) {
      <nav class="notification-tabs" aria-label="Notification views">
        <button type="button" [attr.aria-pressed]="view() === 'inbox'" (click)="selectView('inbox')">Your inbox</button>
        <button type="button" [attr.aria-pressed]="view() === 'managed'" (click)="selectView('managed')">Manage and schedule</button>
      </nav>
    }

    @if (editing()) {
      <section class="surface notification-compose">
        <h2>Create a school notification</h2>
        <p>Notifications appear in Schooled for the selected roles. You will also receive a copy of notifications you publish.</p>
        <form class="notification-form" (ngSubmit)="save()">
          <label>Title<input name="title" [(ngModel)]="draft.title" required maxlength="120"></label>
          <label>Message<textarea name="body" [(ngModel)]="draft.body" required maxlength="4000" rows="5"></textarea></label>

          <fieldset>
            <legend>Recipients</legend>
            <label><input type="radio" name="audienceMode" [(ngModel)]="audienceMode" value="all"> Everyone in this school</label>
            <label><input type="radio" name="audienceMode" [(ngModel)]="audienceMode" value="selected"> Select roles</label>
            @if (audienceMode === 'selected') {
              <div class="notification-roles">
                @for (option of roleOptions; track option.value) {
                  <label><input type="checkbox" [checked]="selectedRoles.includes(option.value)" (change)="toggleRole(option.value, $event)"> {{ option.label }}</label>
                }
              </div>
            }
          </fieldset>

          <label>Schedule for (India time)<input type="datetime-local" name="scheduledAt" [(ngModel)]="scheduleInput" [min]="minimumSchedule"></label>
          <label class="notification-pin"><input type="checkbox" name="pinned" [(ngModel)]="draft.pinned"> Pin this notification in recipients' inboxes</label>

          <div class="directory-actions">
            <button class="primary" type="submit" [disabled]="busy()">{{ scheduleInput ? 'Schedule notification' : 'Publish now' }}</button>
            <button type="button" (click)="editing.set(false)" [disabled]="busy()">Cancel</button>
          </div>
        </form>
      </section>
    }

    @if (busy() && !data()) { <p class="surface" role="status">Loading notifications…</p> }
    @if (data(); as result) {
      <section class="notification-list" [attr.aria-label]="view() === 'managed' ? 'Managed notifications' : 'Your notification inbox'">
        @for (item of result.items; track item.id) {
          <article class="surface notification-card" [class.pinned]="item.pinned">
            <div class="notification-card-heading">
              <span class="notification-state" [class.scheduled]="item.status === 'scheduled'">{{ item.status === 'scheduled' ? 'Scheduled' : 'Published' }}</span>
              @if (item.pinned) { <span class="notification-pinned">Pinned</span> }
              @if (view() === 'managed' && isAdmin) {
                <button type="button" (click)="togglePinned(item)" [disabled]="busy()">{{ item.pinned ? 'Unpin' : 'Pin' }}</button>
              }
            </div>
            <h2>{{ item.title }}</h2>
            <p class="notification-body">{{ item.body }}</p>
            <div class="notification-details">
              <span>To {{ audienceLabel(item.audience) }} · By {{ item.author }}</span>
              <time [attr.datetime]="item.scheduledAt">{{ item.status === 'scheduled' ? 'Scheduled for ' : 'Published ' }}{{ formatDate(item.scheduledAt) }}</time>
            </div>
          </article>
        } @empty {
          <div class="surface notification-empty">
            <h2>{{ view() === 'managed' ? 'No notifications scheduled or published' : 'Your inbox is clear' }}</h2>
            <p>{{ view() === 'managed' ? 'Create a notification to reach selected school roles.' : 'Notifications sent to your role will appear here.' }}</p>
          </div>
        }
        @if (result.pagination.total > result.pagination.pageSize) {
          <app-pagination [page]="result.pagination.page" [pageSize]="result.pagination.pageSize" [total]="result.pagination.total" (changePage)="load($event)" />
        }
      </section>
    }
  `,
  styles: `
    .notification-tabs { display: flex; gap: 6px; margin-bottom: 16px; padding: 6px; border: 1px solid var(--color-line); border-radius: 10px; background: var(--surface-bg); width: fit-content; }
    .notification-tabs button { border-color: transparent; background: transparent; }
    .notification-tabs button[aria-pressed="true"] { border-color: var(--color-accent); background: var(--color-accent); color: white; }
    .notification-compose, .notification-card, .notification-empty { margin-bottom: 14px; }
    .notification-compose > p, .notification-empty p { color: #70788d; }
    .notification-form { display: grid; gap: 14px; margin-top: 16px; }
    .notification-form > label { display: grid; gap: 6px; font-weight: 600; }
    .notification-form fieldset { display: grid; gap: 10px; border: 1px solid var(--color-line); border-radius: 9px; padding: 12px; }
    .notification-form legend { padding: 0 5px; font-weight: 700; }
    .notification-form fieldset label, .notification-pin { display: flex !important; align-items: center; gap: 8px; }
    main .notification-form input[type="checkbox"], main .notification-form input[type="radio"] { width: 16px; height: 16px; min-height: 0; accent-color: var(--color-accent); }
    .notification-form textarea { resize: vertical; }
    .notification-roles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 10px; border-radius: 8px; background: var(--color-canvas); }
    .notification-list { display: grid; gap: 12px; }
    .notification-card { margin: 0; border-left: 4px solid transparent; }
    .notification-card.pinned { border-left-color: var(--color-accent); }
    .notification-card h2, .notification-empty h2 { margin: 12px 0 6px; font-size: 1.08rem; }
    .notification-card-heading { display: flex; align-items: center; gap: 8px; }
    .notification-card-heading button { margin-left: auto; }
    .notification-state, .notification-pinned { border-radius: 999px; padding: 4px 9px; background: var(--color-paid-bg); color: var(--color-paid); font-size: .75rem; font-weight: 700; }
    .notification-state.scheduled { background: var(--color-due-bg); color: var(--color-due); }
    .notification-pinned { background: color-mix(in srgb, var(--color-accent), transparent 90%); color: var(--color-accent); }
    .notification-body { margin: 0 0 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
    .notification-details { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; border-top: 1px solid var(--color-line); padding-top: 10px; color: #737b90; font-size: .8rem; }
    .notification-empty { padding: 22px; }
    .notification-empty h2 { margin-top: 0; }
    .notification-success { padding: 10px 12px; border-radius: 8px; background: var(--color-paid-bg); color: var(--color-paid); }
    @media (max-width: 560px) { .notification-roles { grid-template-columns: 1fr; } .notification-details { flex-direction: column; } }
  `,
})
export class Notifications {
  private readonly api = inject(NOTIFICATIONS_API);
  private readonly session = inject(SESSION_API);
  protected readonly user = this.session.current();
  protected readonly isAdmin = this.user?.role === 'admin';
  protected readonly roleOptions = roleOptions;
  protected readonly data = signal<Page<SchoolNotification> | null>(null);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly success = signal('');
  protected readonly view = signal<'inbox' | 'managed'>('inbox');
  protected audienceMode: 'all' | 'selected' = 'all';
  protected selectedRoles: Role[] = [];
  protected scheduleInput = '';
  protected readonly minimumSchedule = schoolDateTimeLocal(new Date(Date.now() + 60_000));
  protected page = 1;
  protected draft: NotificationDraft = { title: '', body: '', audience: 'all', scheduledAt: '', pinned: false };

  constructor() { void this.load(1); }

  protected load(page: number): Promise<void> {
    return this.run(async () => this.refresh(page));
  }

  protected selectView(view: 'inbox' | 'managed'): void {
    if (this.view() === view || this.busy()) return;
    this.view.set(view);
    this.success.set('');
    void this.load(1);
  }

  protected compose(): void {
    this.draft = { title: '', body: '', audience: 'all', scheduledAt: '', pinned: false };
    this.audienceMode = 'all';
    this.selectedRoles = [];
    this.scheduleInput = '';
    this.editing.set(true);
    this.success.set('');
    this.error.set('');
  }

  protected toggleRole(role: Role, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.selectedRoles = checked
      ? [...new Set([...this.selectedRoles, role])]
      : this.selectedRoles.filter(value => value !== role);
  }

  protected audienceLabel(audience: NotificationAudience): string {
    return audience === 'all'
      ? 'everyone in the school'
      : audience.map(role => roleOptions.find(option => option.value === role)?.label ?? role).join(', ');
  }

  protected formatDate(value: string): string {
    return new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
    }).format(new Date(value));
  }

  protected save(): Promise<void> {
    return this.run(async () => {
      const audience: NotificationAudience = this.audienceMode === 'all' ? 'all' : [...this.selectedRoles];
      const notification = await this.api.create({
        ...this.draft,
        audience,
        scheduledAt: this.scheduleInput ? schoolDateTimeIso(this.scheduleInput) : '',
      });
      this.editing.set(false);
      this.success.set(notification.status === 'published'
        ? 'Notification published. A copy is available in your inbox.'
        : 'Notification scheduled. It will appear in recipients’ inboxes at the selected time.');
      this.view.set(notification.status === 'published' ? 'inbox' : 'managed');
      await this.refresh(1);
    });
  }

  protected togglePinned(item: SchoolNotification): Promise<void> {
    return this.run(async () => {
      await this.api.setPinned(item.id, !item.pinned);
      this.success.set(item.pinned ? 'Notification unpinned.' : 'Notification pinned for its recipients.');
      await this.refresh(this.page);
    });
  }

  private async refresh(page: number): Promise<void> {
    this.data.set(this.view() === 'managed' && this.isAdmin
      ? await this.api.managed(page)
      : await this.api.inbox(page));
    this.page = page;
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'Could not update notifications.'); }
    finally { this.busy.set(false); }
  }

}
