import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { STUDENT_API } from '../../core/api/students';
import type { ImportPreview } from '../../core/api/students';
import { Pagination } from '../../shared/ui/pagination';
import { createStudentTemplate, readSpreadsheet } from './spreadsheet';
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
    <section class="surface import-page">
      <div class="import-guide">
        <div class="import-guide-header">
          <div><h2>Prepare your Excel file</h2><p>Use this format to avoid import errors.</p></div>
          <button type="button" class="primary" [disabled]="busy()" (click)="downloadTemplate()">Download Excel template</button>
        </div>
        <details open>
          <summary>Detailed spreadsheet instructions</summary>
          <ol>
            <li>Use the first worksheet named <strong>Students</strong>. Keep the column headings in the first row; do not add a title or notes above them.</li>
            <li>Use one student per row, starting on row 2. Do not merge cells or put multiple students in one row.</li>
            <li>Provide all four fields below. Student name and admission number are required and admission numbers must be unique in this school.</li>
            <li>Class must be a whole number from 1 to 12. Section must be A, B, or C. The downloadable Excel file includes dropdowns for these fields.</li>
            <li>Remove example or blank records before uploading. You can include up to 2,000 students, 100 columns, and 5 MB per file.</li>
            <li>After upload, map each column to its field, preview all row errors, correct the workbook, and upload it again before confirming.</li>
          </ol>
          <div class="table-scroll">
            <table class="directory-table import-format">
              <caption class="sr-only">Required student import columns and format rules</caption>
              <thead><tr><th scope="col">Column heading</th><th scope="col">Example value</th><th scope="col">Rules</th></tr></thead>
              <tbody>
                <tr><th scope="row">Student name</th><td>Aarav Sharma</td><td>Required; full name</td></tr>
                <tr><th scope="row">Admission number</th><td>DPS-2026-0301</td><td>Required; unique in this school</td></tr>
                <tr><th scope="row">Class</th><td>8</td><td>Whole number from 1 to 12</td></tr>
                <tr><th scope="row">Section</th><td>C</td><td>A, B, or C</td></tr>
              </tbody>
            </table>
          </div>
        </details>
      </div>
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
  styles: `
    .import-page { display: grid; gap: 20px; }
    .import-guide { display: grid; gap: 12px; padding: 18px; border: 1px solid var(--color-line); border-radius: 12px; background: var(--surface-bg); }
    .import-guide-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    .import-guide h2 { margin: 0; font: 700 1.15rem var(--font-heading); }
    .import-guide p { margin: 4px 0 0; color: #69718a; }
    .import-guide summary { cursor: pointer; font-weight: 700; }
    .import-guide ol { display: grid; gap: 8px; padding-left: 22px; color: #4f566a; }
    .import-format { min-width: 580px; }
    .import-format th, .import-format td { padding: 8px 10px; }
    .import-format thead th { background: var(--color-canvas); }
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

  protected downloadTemplate(): Promise<void> {
    return this.run(async () => {
      const file = await createStudentTemplate();
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'schooled-student-import-template.xlsx';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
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
