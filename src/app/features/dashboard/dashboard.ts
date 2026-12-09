import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DASHBOARD_API } from '../../core/api/dashboard';
import type { DashboardSnapshot } from '../../core/api/dashboard';
import { SESSION_API } from '../../core/api/session';
import { STUDENT_API } from '../../core/api/students';
import type { Student } from '../../core/api/students';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

@Component({
  imports: [DecimalPipe, RouterLink],
  template: `
    <header class="dashboard-heading">
      <div>
        <p>{{ snapshot() ? 'School overview · Data through ' + dateLabel(snapshot()?.asOfDate ?? '') : busy() ? 'Loading school activity' : 'School overview' }}</p>
        <h1>{{ greeting() }}, {{ dataUserName() }}</h1>
      </div>
      <div class="dashboard-actions">
        <form class="dashboard-search-form" role="search" (submit)="submitSearch($event, studentSearch.value)">
          <label class="dashboard-search">
            <span aria-hidden="true">⌕</span>
            <input #studentSearch type="search" aria-label="Search students by name or admission number" placeholder="Search students" (input)="clearSearch()">
          </label>
          <button class="icon-button" type="submit" aria-label="Search students">⌕</button>
          @if (searchQuery()) {
            <section class="dashboard-search-results" aria-label="Student search results" aria-live="polite">
              @if (searchBusy()) {
                <p role="status">Searching students…</p>
              } @else if (searchError()) {
                <p role="alert">{{ searchError() }}</p>
              } @else if (searchResults().length) {
                @for (student of searchResults(); track student.id) {
                  <a [routerLink]="['/students', student.id]" (click)="clearSearch()">
                    <strong>{{ student.name }}</strong><span>{{ student.admissionNumber }}</span>
                  </a>
                }
              } @else {
                <p role="status">No students match “{{ searchQuery() }}”.</p>
              }
            </section>
          }
        </form>
        <a class="icon-button notifications-link" routerLink="/notifications" aria-label="Open notifications">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>
        </a>
        <a class="collect-button" routerLink="/fees"><span aria-hidden="true">＋</span> Collect fee</a>
      </div>
    </header>
    @if (busy()) {
      <p class="surface" role="status">Loading dashboard…</p>
    } @else if (error()) {
      <section class="surface"><p role="alert">{{ error() }}</p><button type="button" (click)="load(year())">Retry</button></section>
    } @else if (snapshot(); as data) {
      <section class="metrics" aria-label="Key numbers">
        <article class="metric-card">
          <div class="metric-title"><span>Students enrolled</span><span class="metric-icon">♙</span></div>
          <strong>{{ data.enrolled | number }}</strong>
          <p>Active school records</p>
          <a class="metric-action" routerLink="/students">Open student directory <span aria-hidden="true">→</span></a>
        </article>
        <article class="metric-card">
          <div class="metric-title"><span>Present today</span><span class="metric-icon">✓</span></div>
          <strong>{{ data.attendanceRate === null ? 'Unavailable' : data.attendanceRate + '%' }}</strong>
          <p>{{ data.presentCount === null ? 'No attendance submitted' : (data.presentCount | number) + ' students present' }}</p>
          <a class="metric-action" routerLink="/attendance">Open attendance <span aria-hidden="true">→</span></a>
        </article>
        <article class="metric-card">
          <div class="metric-title"><span>Collected this month</span><span class="metric-icon">₹</span></div>
          <strong>{{ money(data.collectedPaise) }}</strong>
          <p>{{ data.paymentsThisMonth | number }} payments recorded this month</p>
          <a class="metric-action" routerLink="/fees">Open fee collection <span aria-hidden="true">→</span></a>
        </article>
        <article class="metric-card">
          <div class="metric-title"><span>Outstanding fees</span><span class="metric-icon">○</span></div>
          <strong>{{ money(data.outstandingPaise) }}</strong>
          <p>{{ data.pendingStudents | number }} students with a balance</p>
          <a class="metric-action" routerLink="/fees">Review balances <span aria-hidden="true">→</span></a>
        </article>
      </section>
      <section class="dashboard-detail dashboard-charts">
        <article class="detail-card fee-chart">
          <header><div><h2>Fee collection</h2><p>Monthly, in ₹ thousand</p></div><a routerLink="/fees">Open fees</a></header>
          @if (data.monthlyCollections.some(point => point.amountPaise > 0)) {
            <div class="chart">
              <div class="chart-scale">@for (tick of collectionTicks(data); track $index) { <span>{{ tick }}</span> }</div>
              <div class="chart-bars">
                @for (point of data.monthlyCollections; track point.month) {
                  <div class="chart-column">
                    <strong [class.empty]="point.amountPaise === 0" [style.height.%]="collectionBarHeight(point.amountPaise, data)">
                      @if (point.amountPaise > 0) { <span>{{ thousandValue(point.amountPaise) }}</span> }
                    </strong>
                    <small>{{ point.month }}</small>
                  </div>
                }
              </div>
            </div>
          } @else {
            <p class="dashboard-empty" role="status">No fee collections were recorded in the last six months.</p>
          }
        </article>
        <article class="detail-card attendance-card">
          <header><div><h2>Attendance today</h2><p>From submitted class registers</p></div><a routerLink="/attendance">Open attendance</a></header>
          @if (data.attendanceByClass.length) {
            <div class="attendance-list">
              @for (row of data.attendanceByClass; track row.className) {
                <div [class.low]="row.rate !== null && row.rate < 90">
                  <span>{{ row.className }}</span>
                  <strong>{{ row.rate === null ? 'Unavailable' : row.rate + '%' }} @if (row.rate !== null && row.rate < 90) { <small>Low</small> }</strong>
                </div>
              }
            </div>
          } @else {
            <p class="dashboard-empty" role="status">No class attendance has been submitted today.</p>
          }
        </article>
      </section>
      <section class="dashboard-detail dashboard-bottom">
        <article class="detail-card activity-card">
          <header><h2>Latest fee receipts</h2><a routerLink="/fees">View all fees</a></header>
          @if (data.recentPayments.length) {
            <div class="activity-table">
              <div class="activity-row activity-head"><span>Student</span><span>Class</span><span>Amount</span><span>Status</span></div>
              @for (payment of data.recentPayments; track payment.id) {
                <div class="activity-row">
                  <a class="student" [routerLink]="['/students', payment.studentId]">
                    <b>{{ payment.student.substring(0, 2).toUpperCase() }}</b>
                    <span><strong>{{ payment.student }}</strong><small>{{ payment.note }}</small></span>
                  </a>
                  <span>{{ payment.className }}</span>
                  <span>{{ money(payment.amountPaise) }}</span>
                  <span [class]="'status ' + payment.status.toLowerCase().replace(' ', '-')">{{ payment.status }}</span>
                </div>
              }
            </div>
          } @else {
            <p class="dashboard-empty" role="status">No fee receipts have been recorded yet.</p>
          }
        </article>
        <article class="detail-card today-card">
          <h2>Needs attention</h2>
          <div class="dashboard-tasks">
            @if (data.attendanceRate === null) {
              <a routerLink="/attendance">
                <span><strong>Attendance is not submitted</strong><small>No class register has been completed today.</small></span>
                <b aria-hidden="true">→</b>
              </a>
            }
            @if (data.pendingStudents > 0) {
              <a routerLink="/fees">
                <span><strong>{{ data.pendingStudents | number }} students have outstanding fees</strong><small>{{ money(data.outstandingPaise) }} in unpaid balances.</small></span>
                <b aria-hidden="true">→</b>
              </a>
            }
            @if (data.attendanceRate !== null && data.pendingStudents === 0) {
              <p role="status">No follow-up items right now.</p>
            }
          </div>
        </article>
      </section>
    } @else {
      <p class="surface" role="status">No school activity is available for this academic year.</p>
    }
  `,
})
export class Dashboard {
  private readonly api = inject(DASHBOARD_API);
  private readonly session = inject(SESSION_API);
  private readonly students = inject(STUDENT_API);
  private request = 0;
  private searchRequest = 0;
  protected readonly year = signal('2026–27');
  protected readonly snapshot = signal<DashboardSnapshot | null>(null);
  protected readonly busy = signal(true);
  protected readonly error = signal('');
  protected readonly searchQuery = signal('');
  protected readonly searchResults = signal<readonly Student[]>([]);
  protected readonly searchBusy = signal(false);
  protected readonly searchError = signal('');
  protected readonly money = (paise: number) => inr.format(paise / 100);
  protected readonly thousandValue = (paise: number) => Number((paise / 100000).toFixed(1));
  protected readonly collectionScale = (data: DashboardSnapshot) => Math.max(
    5,
    Math.ceil(Math.max(...data.monthlyCollections.map(point => this.thousandValue(point.amountPaise))) / 5) * 5,
  );
  protected readonly collectionTicks = (data: DashboardSnapshot) => {
    const scale = this.collectionScale(data);
    return [scale, Number((scale * 2 / 3).toFixed(1)), Number((scale / 3).toFixed(1)), 0];
  };
  protected readonly collectionBarHeight = (paise: number, data: DashboardSnapshot) =>
    this.thousandValue(paise) / this.collectionScale(data) * 100;
  protected readonly dateLabel = (date: string) => new Intl.DateTimeFormat('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
  }).format(new Date(date + 'T12:00:00'));
  protected readonly greeting = () => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata',
    }).format(new Date()));
    return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  };
  protected readonly dataUserName = () => this.session.current()?.displayName.split(' ')[0] ?? 'Admin';

  constructor() { void this.load(this.year()); }

  protected submitSearch(event: SubmitEvent, query: string): void {
    event.preventDefault();
    void this.searchStudents(query);
  }

  protected clearSearch(): void {
    this.searchRequest++;
    this.searchQuery.set('');
    this.searchResults.set([]);
    this.searchBusy.set(false);
    this.searchError.set('');
  }

  protected async searchStudents(query: string): Promise<void> {
    const term = query.trim();
    if (!term) {
      this.clearSearch();
      return;
    }
    const request = ++this.searchRequest;
    this.searchQuery.set(term);
    this.searchResults.set([]);
    this.searchBusy.set(true);
    this.searchError.set('');
    try {
      const result = await this.students.list({ page: 1, pageSize: 5, q: term });
      if (request === this.searchRequest) this.searchResults.set(result.items);
    } catch (error) {
      if (request === this.searchRequest) {
        this.searchError.set(error instanceof Error ? error.message : 'Student search failed. Try again.');
      }
    } finally {
      if (request === this.searchRequest) this.searchBusy.set(false);
    }
  }

  protected async load(year: string): Promise<void> {
    const request = ++this.request;
    this.year.set(year);
    this.busy.set(true);
    this.error.set('');
    try {
      const result = await this.api.read(year);
      if (request === this.request) this.snapshot.set(result);
    } catch {
      if (request === this.request) this.error.set('The dashboard could not be loaded. Check your connection and retry.');
    } finally {
      if (request === this.request) this.busy.set(false);
    }
  }
}
