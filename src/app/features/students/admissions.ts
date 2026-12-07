import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { STUDENT_API } from '../../core/api/students';
import type { Admission, Enquiry } from '../../core/api/students';
import type { Page } from '../../core/api/pagination';
import { Pagination } from '../../shared/ui/pagination';

@Component({
  imports: [FormsModule, RouterLink, Pagination],
  template: `
    <a routerLink="/students">Back to students</a>
    <div class="dashboard-heading"><h1>Admissions</h1></div>
    <section class="surface">
      <h2>New enquiry</h2>
      <form class="directory-filters" (ngSubmit)="create()">
        <label>Student name<input required name="student" [(ngModel)]="enquiry.name"></label>
        <label>Guardian name<input required name="guardian" [(ngModel)]="enquiry.guardianName"></label>
        <label>Mobile number<input required type="tel" name="phone" [(ngModel)]="enquiry.phone"></label>
        <button type="submit" class="primary" [disabled]="busy()">Add enquiry</button>
      </form>
      @if (error()) { <p role="alert" class="error">{{ error() }}</p><button type="button" (click)="load(page)" [disabled]="busy()">Reload admissions</button> }
      @if (notice()) { <p role="status">{{ notice() }}</p> }
      @if (busy()) { <p role="status">Updating admissions…</p> }
      @if (data(); as result) {
        @if (!result.items.length && !busy()) { <p>No enquiries yet.</p> }
        @if (result.pagination.total > result.pagination.pageSize) {
          <app-pagination [page]="result.pagination.page" [pageSize]="result.pagination.pageSize" [total]="result.pagination.total" (changePage)="load($event)" />
        }
        <ul class="admission-list">
          @for (row of result.items; track row.id) {
            <li><div><strong>{{ row.name }}</strong><p>{{ row.guardianName }} · {{ row.phone }} · {{ row.status }}</p></div>
            @if (row.status === 'approved') {
              <button type="button" (click)="selected.set(row)" [disabled]="busy()">Assign class and enroll</button>
            } @else if (row.status !== 'enrolled') {
              <button type="button" (click)="advance(row)" [disabled]="busy()">{{ row.status === 'enquiry' ? 'Create application' : 'Approve application' }}</button>
            }</li>
          }
        </ul>
      }
    </section>
    @if (selected(); as row) {
      <section class="surface enrollment">
        <h2>Enroll {{ row.name }}</h2>
        <form class="directory-filters" (ngSubmit)="enroll(row)">
          <label>Admission number<input name="number" [(ngModel)]="number" required></label>
          <label>Class<select name="grade" [(ngModel)]="grade">
            @for (value of grades; track value) { <option [ngValue]="value">{{ value }}</option> }
          </select></label>
          <label>Section<select name="section" [(ngModel)]="section">
            <option [ngValue]="1">A</option><option [ngValue]="2">B</option><option [ngValue]="3">C</option>
          </select></label>
          <button type="submit" class="primary" [disabled]="busy()">Enroll student</button>
          <button type="button" (click)="selected.set(null)">Cancel</button>
        </form>
      </section>
    }
  `,
})
export class Admissions {
  private readonly api = inject(STUDENT_API);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly data = signal<Page<Admission> | null>(null);
  protected readonly selected = signal<Admission | null>(null);
  protected readonly grades = Array.from({ length: 12 }, (_, i) => i + 1);
  protected enquiry: Enquiry = { name: '', guardianName: '', phone: '' };
  protected number = '';
  protected grade = 1;
  protected section = 1;
  protected page = 1;

  constructor() { void this.load(1); }

  protected load(page: number): Promise<void> {
    return this.run(async () => { await this.refresh(page); });
  }

  protected create(): Promise<void> {
    return this.run(async () => {
      await this.api.createEnquiry(this.enquiry);
      this.enquiry = { name: '', guardianName: '', phone: '' };
      this.notice.set('Enquiry added.');
      await this.refresh(1);
    });
  }

  protected advance(row: Admission): Promise<void> {
    return this.run(async () => {
      await this.api.advanceAdmission(row.id, row.status);
      await this.refresh(this.page);
    });
  }

  protected enroll(row: Admission): Promise<void> {
    return this.run(async () => {
      await this.api.enroll(row.id, this.number, this.grade, this.section);
      this.selected.set(null);
      this.number = '';
      this.notice.set('Student enrolled and added to the directory.');
      await this.refresh(this.page);
    });
  }

  private async refresh(page: number): Promise<void> {
    this.page = page;
    this.data.set(await this.api.listAdmissions(page));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'The admissions request failed.'); }
    finally { this.busy.set(false); }
  }
}
