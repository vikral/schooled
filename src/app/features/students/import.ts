import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { STUDENT_API } from '../../core/api/students';
import type { ImportPreview } from '../../core/api/students';
import { Pagination } from '../../shared/ui/pagination';
import { readSpreadsheet } from './spreadsheet';
import type { Spreadsheet } from './spreadsheet';

const fields = [
  { key: 'name', label: 'Student name' }, { key: 'admissionNumber', label: 'Admission number' },
  { key: 'grade', label: 'Class' }, { key: 'section', label: 'Section' },
] as const;
type Field = (typeof fields)[number]['key'];
const initialMapping = () => ({ name: -1, admissionNumber: -1, grade: -1, section: -1 });

@Component({
  imports: [RouterLink, Pagination],
  template: `
    <a routerLink="/students">Back to students</a>
    <div class="dashboard-heading"><h1>Import students</h1></div>
    <section class="surface">
      <label>Upload CSV or Excel <input type="file" accept=".csv,.xlsx" [disabled]="busy()" (change)="choose($event)"></label>
      @if (busy()) { <p role="status">Processing spreadsheet…</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
      @if (imported(); as count) { <p role="status">Imported {{ count }} students.</p><a routerLink="/students">Open directory</a> }
      @if (sheet(); as file) {
        <h2>Map columns</h2>
        <div class="directory-filters">
          @for (field of fields; track field.key) {
            <label>{{ field.label }} <select #column [value]="mapping()[field.key]" [disabled]="busy()" (change)="map(field.key, column.value)">
              <option value="-1">Choose column</option>
              @for (header of file.headers; track $index) { <option [value]="$index">{{ header || ('Column ' + ($index + 1)) }}</option> }
            </select></label>
          }
          <button class="primary" type="button" [disabled]="busy() || !mapped()" (click)="validate(file)">Preview import</button>
        </div>
      }
      @if (preview(); as result) {
        <h2>Import preview</h2>
        <p>{{ result.valid.length }} valid rows · {{ result.errors.length }} errors</p>
        <ul class="admission-list">
          @for (item of previewPage(); track item.row) { <li>Row {{ item.row }} · {{ item.detail }}</li> }
        </ul>
        <app-pagination [page]="page()" [pageSize]="10" [total]="result.errors.length + result.valid.length" (changePage)="page.set($event)" />
        <button class="primary" type="button" [disabled]="busy() || !!result.errors.length || !result.valid.length" (click)="commit(result.id)">Confirm import</button>
      }
    </section>
  `,
})
export class StudentImport {
  private readonly api = inject(STUDENT_API);
  protected readonly fields = fields;
  protected readonly sheet = signal<Spreadsheet | null>(null);
  protected readonly mapping = signal(initialMapping());
  protected readonly preview = signal<ImportPreview | null>(null);
  protected readonly page = signal(1);
  protected readonly imported = signal(0);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly mapped = computed(() => {
    const indices = Object.values(this.mapping());
    return indices.every(index => index >= 0) && new Set(indices).size === indices.length;
  });
  protected readonly previewPage = computed(() => {
    const result = this.preview();
    if (!result) return [];
    const rows = [...result.errors, ...result.valid.map(row => ({ row: row.row, detail: `${row.name} · ${row.admissionNumber} · ${row.grade}-${row.section}` }))];
    return rows.slice((this.page() - 1) * 10, this.page() * 10);
  });

  protected choose(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    this.sheet.set(null);
    this.preview.set(null);
    this.imported.set(0);
    this.mapping.set(initialMapping());
    if (file) void this.run(async () => this.sheet.set(await readSpreadsheet(file)));
  }

  protected map(key: Field, selection: string): void {
    this.mapping.update(value => ({ ...value, [key]: Number(selection) }));
    this.preview.set(null);
  }

  protected validate(file: Spreadsheet): Promise<void> {
    const mapping = this.mapping();
    return this.run(async () => {
      this.preview.set(null);
      this.page.set(1);
      const records = file.rows.flatMap((cells, index) => cells.some(Boolean) ? [{
        row: index + 2, name: cells[mapping.name] ?? '', admissionNumber: cells[mapping.admissionNumber] ?? '',
        grade: cells[mapping.grade] ?? '', section: cells[mapping.section] ?? '',
      }] : []);
      this.preview.set(await this.api.previewImport(records));
    });
  }

  protected commit(id: string): Promise<void> {
    return this.run(async () => {
      this.imported.set(await this.api.commitImport(id));
      this.sheet.set(null);
      this.preview.set(null);
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'The import failed.'); }
    finally { this.busy.set(false); }
  }
}
