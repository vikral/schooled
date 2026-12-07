import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { classLabel, sectionLabel, STUDENT_API } from '../../core/api/students';
import type { Student } from '../../core/api/students';
import type { Page } from '../../core/api/pagination';
import { Pagination } from '../../shared/ui/pagination';

@Component({
  imports: [FormsModule, Pagination, RouterLink],
  template: `
    <header class="dashboard-heading"><div><p>School records</p><h1>Students</h1></div>
      <div class="directory-actions"><a routerLink="/students/admissions">Manage admissions</a><a routerLink="/students/import">Import students</a></div>
    </header>
    <section class="surface">
      <form class="directory-filters" (ngSubmit)="load(1)">
        <label>Search students<input name="search" [(ngModel)]="query" placeholder="Name or admission number"></label>
        <label>Class<select name="grade" [(ngModel)]="grade">
          <option [ngValue]="undefined">All classes</option>
          @for (grade of grades; track grade) { <option [ngValue]="grade">Class {{ grade }}</option> }
        </select></label>
        <button type="submit" class="primary">Apply filters</button>
      </form>
      @if (loading()) {
        <p role="status">Loading students…</p>
      } @else if (error()) {
        <p role="alert">{{ error() }}</p><button type="button" (click)="load(page)">Retry</button>
      } @else if (data(); as result) {
        @if (result.items.length) {
          @if (result.pagination.total > result.pagination.pageSize) {
            <app-pagination [page]="result.pagination.page" [pageSize]="result.pagination.pageSize" [total]="result.pagination.total" (changePage)="load($event)" />
          }
          <div class="table-scroll"><table class="directory-table">
            <caption class="sr-only">Student directory</caption>
            <thead><tr><th scope="col">Student</th><th scope="col">Admission no.</th><th scope="col">Class</th><th scope="col">Status</th></tr></thead>
            <tbody>
              @for (student of result.items; track student.id) {
                <tr><th scope="row"><a [routerLink]="['/students', student.id]">{{ student.name }}</a></th><td>{{ student.admissionNumber }}</td><td>{{ classLabel(student.classId) }}-{{ sectionLabel(student.sectionId) }}</td><td>{{ student.status }}</td></tr>
              }
            </tbody>
          </table></div>
        } @else {
          <p role="status">No students match these filters.</p>
        }
      }
    </section>
  `,
})
export class Students {
  private readonly api = inject(STUDENT_API);
  private version = 0;
  protected readonly grades = Array.from({ length: 12 }, (_, index) => index + 1);
  protected readonly data = signal<Page<Student> | null>(null);
  protected readonly error = signal('');
  protected readonly loading = signal(false);
  protected readonly classLabel = classLabel;
  protected readonly sectionLabel = sectionLabel;
  protected query = '';
  protected grade?: number;
  protected page = 1;

  constructor() { void this.load(1); }

  protected async load(page: number): Promise<void> {
    const version = ++this.version;
    this.page = page;
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.api.list({ page, pageSize: 15, q: this.query, grade: this.grade });
      if (version === this.version) this.data.set(result);
    } catch {
      if (version === this.version) this.error.set('Could not load the student directory.');
    } finally {
      if (version === this.version) this.loading.set(false);
    }
  }
}
