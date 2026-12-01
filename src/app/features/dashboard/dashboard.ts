import { Component, inject, signal } from '@angular/core';
import { DASHBOARD_API } from '../../core/api/dashboard';
import type { DashboardSnapshot } from '../../core/api/dashboard';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

@Component({
  template: `
    <header class="dashboard-heading">
      <div><p>School overview</p><h1>Good morning, Admin</h1></div>
      <label>Academic year <select #yearSelect [value]="year()" (change)="load(yearSelect.value)">
        <option>2026–27</option><option>2025–26</option>
      </select></label>
    </header>
    @if (busy()) {
      <p class="surface" role="status">Loading dashboard…</p>
    } @else if (error()) {
      <section class="surface"><p role="alert">{{ error() }}</p><button type="button" (click)="load(year())">Retry</button></section>
    } @else if (snapshot(); as data) {
      <div class="metrics">
        <section class="surface"><h2>Students</h2><strong>{{ data.enrolled }}</strong></section>
        <section class="surface"><h2>Fees collected</h2><strong>{{ money(data.collectedPaise) }}</strong></section>
        <section class="surface"><h2>Outstanding fees</h2><strong>{{ money(data.outstandingPaise) }}</strong></section>
        <section class="surface"><h2>Attendance today</h2><strong>{{ data.attendanceRate === null ? 'Unavailable' : data.attendanceRate + '%' }}</strong></section>
      </div>
      <div class="dashboard-detail">
        <section class="surface"><h2>Fee collection</h2>
          <ul class="collection">
            @for (point of data.monthlyCollections; track point.month) {
              <li><span>{{ point.month }}</span><progress [value]="point.amountPaise" [max]="data.collectedPaise / 4" [attr.aria-label]="point.month + ' collections'"></progress><span>{{ money(point.amountPaise) }}</span></li>
            }
          </ul>
        </section>
        <section class="surface"><h2>Recent fee activity</h2>
          <ul class="activity">
            @for (payment of data.recentPayments; track payment.id) {
              <li><span>{{ payment.student }}</span><span>{{ money(payment.amountPaise) }}</span><span [class]="payment.status.toLowerCase()">{{ payment.status }}</span></li>
            }
          </ul>
        </section>
      </div>
    } @else {
      <p class="surface" role="status">No school activity for this academic year.</p>
    }
  `,
})
export class Dashboard {
  private readonly api = inject(DASHBOARD_API);
  private request = 0;
  protected readonly year = signal('2026–27');
  protected readonly snapshot = signal<DashboardSnapshot | null>(null);
  protected readonly busy = signal(true);
  protected readonly error = signal('');
  protected readonly money = (paise: number) => inr.format(paise / 100);

  constructor() { void this.load(this.year()); }

  protected async load(year: string): Promise<void> {
    const request = ++this.request;
    this.year.set(year);
    this.busy.set(true);
    this.error.set('');
    try {
      const result = await this.api.read(year);
      if (request === this.request) this.snapshot.set(result);
    } catch {
      if (request === this.request) this.error.set('The dashboard could not be loaded.');
    } finally {
      if (request === this.request) this.busy.set(false);
    }
  }
}
