import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PARENT_API } from '../../core/api/parent';
import type { Child, ParentContact } from '../../core/api/parent';
import { SESSION_API } from '../../core/api/session';
import { FEES_API } from '../../core/api/fees';
import { NOTICES_API } from '../../core/api/notices';
import type { Notice } from '../../core/api/notices';

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

@Component({
  imports: [FormsModule, RouterLink],
  template: `
    <section class="family">
      <header><p>Parent portal</p><h1>{{ name() }}</h1></header>
      @if (busy()) { <p class="surface" role="status">Loading family workspace…</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p><button type="button" (click)="load()" [disabled]="busy()">Retry</button> }
      @if (child(); as active) {
        <section class="surface child">
          <label>Viewing child
            <select #childSelect [value]="childId()" (change)="selectChild(childSelect.value)">
              @for (row of children(); track row.id) { <option [value]="row.id">{{ row.name }}</option> }
            </select>
          </label>
          <h2>{{ active.name }}</h2><p>Class {{ active.section }}</p>
        </section>
        <section class="balance">
          <h2>Fees due</h2>
          @if (feeLoading()) { <p role="status">Loading balance…</p> }
          @else if (feeError()) { <p role="alert">Balance unavailable.</p><button type="button" (click)="selectChild(active.id)">Retry</button> }
          @else if (balance() !== null) {
            <strong>{{ formatBalance(balance() ?? 0) }}</strong>
            <a routerLink="/fees" [queryParams]="{ studentId: active.id }">{{ balance() ? 'Review and pay' : 'View receipts' }}</a>
          }
        </section>
        <nav class="family-links" aria-label="Child records">
          <a class="surface" routerLink="/fees" [queryParams]="{ studentId: active.id }">Fees and payments</a>
          <a class="surface" routerLink="/attendance" [queryParams]="{ studentId: active.id }">Attendance</a>
          <a class="surface" routerLink="/exams" [queryParams]="{ studentId: active.id }">Results</a>
          <a class="surface" routerLink="/timetable">Timetable</a>
          <a class="surface" routerLink="/transport" [queryParams]="{ studentId: active.id }">School transport</a>
          <a class="surface" routerLink="/notices">Notices and circulars</a>
        </nav>
        <section class="surface">
          <div class="notices-header"><h2>Notices</h2><a routerLink="/notices">View all</a></div>
          <ul class="admission-list">
            @for (notice of notices(); track notice.id) { <li>{{ notice.title }}</li> }
            @empty { <li>No recent notices.</li> }
          </ul>
        </section>
      } @else if (!busy() && !error()) {
        <p class="surface" role="status">No children are linked to this account. Contact the school office to verify your guardian details.</p>
      }
      @if (contact(); as record) {
        <section class="surface"><h2>My profile</h2>
          @if (saved()) { <p role="status">Profile updated.</p> }
          <form (ngSubmit)="save(record)" class="contact">
            <label>Name<input name="name" [(ngModel)]="record.name" required></label>
            <label>Email<input name="email" type="email" [(ngModel)]="record.email" required></label>
            <label>Mobile<input name="phone" type="tel" [(ngModel)]="record.phone" required></label>
            <button type="submit" class="primary" [disabled]="busy()">Save profile</button>
          </form>
        </section>
      }
    </section>
  `,
  styles: `
    .family { max-width: 760px; margin-inline: auto; display: grid; gap: 16px; }
    .family header { border-radius: 16px; padding: 22px; background: var(--color-accent); color: white; }
    .family h1 { font: 700 1.8rem var(--font-heading); }
    .family h2 { font: 700 1.25rem var(--font-heading); margin-bottom: 4px; }
    .child select { min-height: 44px; border: 1px solid var(--color-line); border-radius: 8px; padding-inline: 8px; margin-bottom: 12px; }
    .family-links { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px; }
    .family-links a { padding: 14px; font-weight: 600; }
    .notices-header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
    .contact, .contact label { display: grid; gap: 8px; }
    .contact { margin-top: 12px; }
    .balance { padding: 20px; border-radius: 16px; color: white; background: var(--color-ink); }
    .balance strong { display: block; font: 700 1.8rem var(--font-heading); }
    .balance a { color: white; text-decoration: underline; }
  `,
})
export class ParentPortal {
  private readonly api = inject(PARENT_API);
  private readonly fees = inject(FEES_API);
  private readonly noticeApi = inject(NOTICES_API);
  private readonly session = inject(SESSION_API);
  private feeRequest = 0;
  protected readonly name = computed(() => this.contact()?.name || (this.session.current()?.displayName ?? 'Parent'));
  protected readonly children = signal<readonly Child[]>([]);
  protected readonly childId = signal('');
  protected readonly child = computed(() => this.children().find(row => row.id === this.childId()));
  protected readonly contact = signal<ParentContact | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly saved = signal(false);
  protected readonly balance = signal<number | null>(null);
  protected readonly feeLoading = signal(false);
  protected readonly feeError = signal(false);
  protected readonly notices = signal<readonly Notice[]>([]);
  protected readonly formatBalance = (paise: number) => money.format(paise / 100);

  constructor() { void this.load(); }
  protected load(): Promise<void> {
    return this.run(async () => {
      const [children, contact, notices] = await Promise.all([this.api.children(), this.api.contact(), this.noticeApi.list(1)]);
      this.children.set(children);
      this.contact.set(contact);
      this.notices.set(notices.items.slice(0, 3));
      const id = children.find(row => row.id === this.childId())?.id ?? children[0]?.id;
      if (id) void this.selectChild(id);
    });
  }
  protected async selectChild(id: string): Promise<void> {
    if (!this.children().some(row => row.id === id)) return;
    const request = ++this.feeRequest;
    this.childId.set(id);
    this.balance.set(null);
    this.feeError.set(false);
    this.feeLoading.set(true);
    try {
      const summary = await this.fees.dueSummary(id);
      if (request === this.feeRequest) this.balance.set(summary.balance);
    } catch {
      if (request === this.feeRequest) this.feeError.set(true);
    } finally {
      if (request === this.feeRequest) this.feeLoading.set(false);
    }
  }
  protected save(contact: ParentContact): Promise<void> {
    return this.run(async () => { this.contact.set(await this.api.update(contact)); this.saved.set(true); });
  }
  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.saved.set(false);
    this.error.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'The parent portal could not be updated.'); }
    finally { this.busy.set(false); }
  }
}
