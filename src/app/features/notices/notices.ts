import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NOTICES_API } from '../../core/api/notices';
import type { Delivery, Notice, NoticeDraft } from '../../core/api/notices';
import type { Page } from '../../core/api/pagination';
import { SESSION_API } from '../../core/api/session';
import { Pagination } from '../../shared/ui/pagination';

@Component({
  imports: [FormsModule, Pagination],
  template: `
    <header class="dashboard-heading"><h1>Notices and circulars</h1>
      @if (user?.role !== 'parent') { <button class="primary" type="button" (click)="compose()" [disabled]="busy()">Compose notice</button> }
    </header>
    @if (error()) { <p class="error" role="alert">{{ error() }}</p><button type="button" (click)="load(page)" [disabled]="busy()">Reload notices</button> }
    @if (busy()) { <p role="status">Updating notices…</p> }
    @if (editing()) {
      <section class="surface"><h2>{{ draftId ? 'Edit draft' : 'Compose notice' }}</h2>
        <form class="notice-form" (ngSubmit)="save()">
          <label>Title<input name="title" [(ngModel)]="draft.title" required maxlength="120"></label>
          <label>Audience<select name="audience" [(ngModel)]="draft.audience">
            @if (user?.role === 'admin') { <option value="school">Entire school</option><option value="1-A">Class 1-A</option><option value="1-B">Class 1-B</option><option value="7-A">Class 7-A</option> }
            <option value="8-C">Class 8-C</option>
          </select></label>
          <label>Message<textarea name="body" rows="5" [(ngModel)]="draft.body" required maxlength="4000"></textarea></label>
          <div class="directory-actions">
            <button class="primary" type="submit" [disabled]="busy()">Save draft</button>
            <button type="button" (click)="editing.set(false)">Cancel</button>
          </div>
        </form>
      </section>
    }
    @if (selected(); as item) {
      <section class="surface notice-panel"><h2>{{ item.title }}</h2>
        <p>{{ item.audience === 'school' ? 'Entire school' : 'Class ' + item.audience }} · {{ item.publishedAt ? 'Published' : 'Draft' }}</p>
        <p class="notice-body">{{ item.body }}</p>
        <div class="directory-actions">
          @if (!item.publishedAt && item.author === user?.displayName) {
            <button type="button" (click)="compose(item)" [disabled]="busy()">Edit draft</button>
            <button class="primary" type="button" (click)="publish(item)" [disabled]="busy()">Publish notice</button>
          }
          @if (item.publishedAt && user?.role !== 'parent' && (user?.role === 'admin' || user?.displayName === item.author)) {
            <button type="button" (click)="delivery(item)" [disabled]="busy()">Delivery status</button>
          }
          <button type="button" (click)="selected.set(null)">Close notice</button>
        </div>
        @if (deliveries(); as logs) {
          <h3>Delivery status</h3>
          <ul>@for (log of logs; track log.channel) { <li>{{ log.channel }} · {{ log.recipients }} recipients · {{ log.status }}</li> }
          @empty { <li>No delivery records.</li> }</ul>
        }
      </section>
    }
    @if (data(); as result) {
      <section class="surface notice-panel"><h2>Inbox</h2>
        <ul class="admission-list">
          @for (item of result.items; track item.id) {
            <li><strong>{{ item.title }}</strong><button type="button" (click)="open(item)">Open {{ item.publishedAt ? 'notice' : 'draft' }}</button></li>
          } @empty { <li>No notices for this workspace.</li> }
        </ul>
        @if (result.pagination.total) {
          <app-pagination [page]="result.pagination.page" [pageSize]="result.pagination.pageSize" [total]="result.pagination.total" (changePage)="load($event)" />
        }
      </section>
    }
  `,
  styles: `
    .notice-form, .notice-form label { display: grid; gap: 8px; }
    .notice-form { margin-top: 12px; gap: 12px; }
    .notice-form select, .notice-form textarea { min-height: 44px; border: 1px solid var(--color-line); border-radius: 8px; padding: 8px; }
    .notice-panel { margin-top: 16px; }
    .notice-body { white-space: pre-wrap; margin-block: 12px; overflow-wrap: anywhere; }
  `,
})
export class Notices {
  private readonly api = inject(NOTICES_API);
  protected readonly user = inject(SESSION_API).current();
  protected readonly data = signal<Page<Notice> | null>(null);
  protected readonly selected = signal<Notice | null>(null);
  protected readonly deliveries = signal<readonly Delivery[] | null>(null);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected page = 1;
  protected draftId?: string;
  protected draft: NoticeDraft = { title: '', body: '', audience: 'school' };

  constructor() { void this.load(1); }
  protected load(page: number): Promise<void> { return this.run(() => this.refresh(page)); }
  protected compose(item?: Notice): void {
    this.draftId = item?.id;
    this.draft = item ? { title: item.title, body: item.body, audience: item.audience } : {
      title: '', body: '', audience: this.user?.role === 'teacher' ? '8-C' : 'school',
    };
    this.editing.set(true);
    this.error.set('');
  }
  protected open(item: Notice): void { this.deliveries.set(null); this.selected.set(item); }
  protected save(): Promise<void> {
    return this.run(async () => {
      this.open(await this.api.save(this.draft, this.draftId));
      this.editing.set(false);
      await this.refresh(1);
    });
  }
  protected publish(item: Notice): Promise<void> {
    return this.run(async () => {
      this.open(await this.api.publish(item.id));
      await this.refresh(this.page);
    });
  }
  protected delivery(item: Notice): Promise<void> {
    return this.run(async () => this.deliveries.set(await this.api.deliveries(item.id)));
  }
  private async refresh(page: number): Promise<void> {
    this.data.set(await this.api.list(page));
    this.page = page;
  }
  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'Could not update notices.'); }
    finally { this.busy.set(false); }
  }
}
