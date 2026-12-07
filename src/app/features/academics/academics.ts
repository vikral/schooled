import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ACADEMICS_API } from '../../core/api/academics';
import type { AcademicChoices, AcademicInputs, AcademicKind, AcademicRecord } from '../../core/api/academics';
import type { Page } from '../../core/api/pagination';
import { Pagination } from '../../shared/ui/pagination';

interface Field {
  key: string;
  label: string;
  type?: 'date' | 'number' | 'checkbox';
  choices?: keyof AcademicChoices | 'grades';
}
interface Tab { key: AcademicKind; title: string; singular: string; fields: readonly Field[] }
const tabs: readonly Tab[] = [
  { key: 'years', title: 'Academic years', singular: 'academic year', fields: [
    { key: 'name', label: 'Year name' }, { key: 'startDate', label: 'Start date', type: 'date' },
    { key: 'endDate', label: 'End date', type: 'date' }, { key: 'active', label: 'Active', type: 'checkbox' },
  ] },
  { key: 'classes', title: 'Classes', singular: 'class', fields: [
    { key: 'name', label: 'Class', choices: 'grades' }, { key: 'yearId', label: 'Academic year', choices: 'years' },
  ] },
  { key: 'sections', title: 'Sections', singular: 'section', fields: [
    { key: 'name', label: 'Section name' }, { key: 'classId', label: 'Class', choices: 'classes' },
    { key: 'capacity', label: 'Capacity', type: 'number' },
  ] },
  { key: 'subjects', title: 'Subjects', singular: 'subject', fields: [
    { key: 'name', label: 'Subject name' }, { key: 'code', label: 'Subject code' },
  ] },
  { key: 'assignments', title: 'Teacher assignments', singular: 'teacher assignment', fields: [
    { key: 'yearId', label: 'Academic year', choices: 'years' }, { key: 'sectionId', label: 'Section', choices: 'sections' },
    { key: 'subjectId', label: 'Subject', choices: 'subjects' }, { key: 'teacherId', label: 'Teacher', choices: 'teachers' },
  ] },
];
const grades = Array.from({ length: 12 }, (_, index) => ({ id: String(index + 1), label: `Class ${index + 1}` }));

@Component({
  imports: [FormsModule, Pagination],
  styleUrl: './academics.css',
  template: `
    <header class="dashboard-heading"><div><p>School setup</p><h1>Academics</h1></div></header>
    <nav class="academic-tabs" aria-label="Academic settings">
      @for (tab of tabs; track tab.key) {
        <button type="button" [attr.aria-pressed]="tab.key === selected().key" (click)="select(tab)">{{ tab.title }}</button>
      }
    </nav>
    <section class="surface">
      <div class="academic-toolbar">
        <h2>{{ selected().title }}</h2>
        <button type="button" class="primary" [disabled]="busy()" (click)="open()">Add {{ selected().singular }}</button>
      </div>
      <form class="academic-toolbar" (ngSubmit)="load(1)">
        <label>Search {{ selected().title.toLowerCase() }} <input type="search" name="query" [(ngModel)]="term"></label>
        <button type="submit" [disabled]="busy()">Search</button>
      </form>
      @if (loading()) {
        <p role="status">Loading {{ selected().title.toLowerCase() }}…</p>
      } @else if (loadError()) {
        <p role="alert">{{ loadError() }}</p><button type="button" (click)="load(page())">Retry</button>
      } @else if (result(); as data) {
        @if (!data.items.length) {
          <p role="status">No {{ selected().title.toLowerCase() }} found.</p>
        } @else {
          <ul class="academic-list">
            @for (row of data.items; track row.id) {
              <li>
                <dl>
                  @for (field of selected().fields; track field.key) {
                    <div><dt>{{ field.label }}</dt><dd>{{ display(row, field) }}</dd></div>
                  }
                </dl>
                <button type="button" [disabled]="busy()" (click)="open(row)">Edit</button>
              </li>
            }
          </ul>
          <app-pagination [page]="data.pagination.page" [pageSize]="data.pagination.pageSize" [total]="data.pagination.total" (changePage)="load($event)" />
        }
      }
    </section>
    @if (editing()) {
      <section class="surface academic-editor" aria-labelledby="editor-title">
        <h2 id="editor-title">{{ current ? 'Edit' : 'Add' }} {{ selected().singular }}</h2>
        @if (saveError()) { <p class="error" role="alert">{{ saveError() }}</p> }
        <form (ngSubmit)="save()" #editor="ngForm">
          @for (field of selected().fields; track field.key) {
            <label [for]="'academic-' + field.key">
              {{ field.label }}
              @if (field.choices) {
                <select [id]="'academic-' + field.key" [name]="field.key" [ngModel]="values[field.key]" (ngModelChange)="choose(field.key, $event)" required>
                  <option value="">Choose {{ field.label.toLowerCase() }}</option>
                  @for (choice of options(field); track choice.id) { <option [value]="choice.id">{{ choice.label }}</option> }
                </select>
              } @else if (field.type === 'checkbox') {
                <input [id]="'academic-' + field.key" [name]="field.key" type="checkbox" [(ngModel)]="values[field.key]">
              } @else if (field.type === 'number') {
                <input [id]="'academic-' + field.key" [name]="field.key" type="number" [(ngModel)]="values[field.key]" required min="1">
              } @else {
                <input [id]="'academic-' + field.key" [name]="field.key" [type]="field.type || 'text'" [(ngModel)]="values[field.key]" required>
              }
            </label>
          }
          <div class="academic-actions">
            <button type="submit" class="primary" [disabled]="editor.invalid || busy()">{{ busy() ? 'Saving…' : 'Save' }}</button>
            <button type="button" [disabled]="busy()" (click)="editing.set(false)">Cancel</button>
          </div>
        </form>
      </section>
    }
    @if (message()) { <p class="academic-message" role="status">{{ message() }}</p> }
  `,
})
export class Academics {
  private readonly api = inject(ACADEMICS_API);
  private request = 0;
  private choices = signal<AcademicChoices | null>(null);
  protected readonly tabs = tabs;
  protected readonly selected = signal(tabs[0]);
  protected readonly page = signal(1);
  protected readonly result = signal<Page<AcademicRecord> | null>(null);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly busy = computed(() => this.loading() || this.saving());
  protected readonly editing = signal(false);
  protected readonly loadError = signal('');
  protected readonly saveError = signal('');
  protected readonly message = signal('');
  protected values: Record<string, string | number | boolean> = {};
  protected current: AcademicRecord | null = null;
  protected term = '';

  constructor() { void this.load(1); }

  protected select(tab: Tab): void {
    if (this.saving() || tab.key === this.selected().key) return;
    this.selected.set(tab);
    this.editing.set(false);
    this.term = '';
    this.message.set('');
    void this.load(1);
  }

  protected async load(page: number): Promise<void> {
    const request = ++this.request;
    this.loading.set(true);
    this.page.set(page);
    this.loadError.set('');
    try {
      const [rows, choices] = await Promise.all([
        this.api.list(this.selected().key, page, this.term), this.api.choices(),
      ]);
      if (this.request === request) {
        this.result.set(rows);
        this.choices.set(choices);
      }
    } catch (error) {
      if (this.request === request) this.loadError.set(error instanceof Error ? error.message : 'Could not load setup.');
    } finally {
      if (this.request === request) this.loading.set(false);
    }
  }

  protected open(row?: AcademicRecord): void {
    this.current = row ?? null;
    this.values = Object.fromEntries(this.selected().fields.map(field => [
      field.key, row ? this.value(row, field.key) : field.type === 'checkbox' ? false : '',
    ]));
    this.message.set('');
    this.saveError.set('');
    this.editing.set(true);
  }

  protected options(field: Field) {
    if (!field.choices) return [];
    if (field.choices === 'grades') return grades;
    const choices = this.choices()?.[field.choices] ?? [];
    return field.choices === 'sections' && this.values['yearId'] ?
      choices.filter(choice => choice.yearId === this.values['yearId']) : choices;
  }

  protected choose(key: string, value: string): void {
    this.values[key] = value;
    if (key === 'yearId' && this.selected().key === 'assignments') this.values['sectionId'] = '';
  }

  protected display(row: AcademicRecord, field: Field): string {
    const value = this.value(row, field.key);
    if (field.type === 'checkbox') return value ? 'Active' : 'Inactive';
    const choices = field.choices === 'grades' ? grades : field.choices ? this.choices()?.[field.choices] : undefined;
    return choices?.find(choice => choice.id === value)?.label ?? String(value ?? '—');
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.saving.set(true);
    this.saveError.set('');
    try {
      const edit = this.current ? { id: this.current.id, version: this.current.version } : undefined;
      const values = Object.fromEntries(Object.entries(this.values).map(([key, value]) =>
        [key, typeof value === 'string' ? value.trim() : value],
      ));
      const text = (key: string) => String(values[key] ?? '');
      const key = this.selected().key;
      const input: AcademicInputs = {
        years: { name: text('name'), startDate: text('startDate'), endDate: text('endDate'), active: values['active'] === true },
        classes: { name: text('name'), yearId: text('yearId') },
        sections: { name: text('name'), classId: text('classId'), capacity: Number(values['capacity']) },
        subjects: { name: text('name'), code: text('code').toUpperCase() },
        assignments: { teacherId: text('teacherId'), subjectId: text('subjectId'), sectionId: text('sectionId'), yearId: text('yearId') },
      };
      await this.api.save(key, input[key], edit);
      this.editing.set(false);
      this.message.set('Academic setup saved.');
      await this.load(edit ? this.page() : 1);
    } catch (error) {
      this.saveError.set(error instanceof Error ? error.message : 'Could not save setup.');
    } finally {
      this.saving.set(false);
    }
  }

  private value(row: AcademicRecord, key: string): string | number | boolean {
    return Object.entries(row).find(([field]) => field === key)?.[1] ?? '';
  }
}
