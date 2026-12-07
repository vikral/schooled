import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SESSION_API } from '../../core/api/session';
import { TIMETABLE_API, weekdays } from '../../core/api/timetable';
import type { Slot, SlotInput, Substitution, SubstitutionInput, TimetableChoices } from '../../core/api/timetable';
import type { Page } from '../../core/api/pagination';
import { Pagination } from '../../shared/ui/pagination';

type View = 'class' | 'teacher' | 'substitutions';
const empty: TimetableChoices = { sections: [], teachers: [], subjects: [] };

@Component({
  imports: [FormsModule, Pagination],
  styleUrl: './timetable.css',
  template: `
    <header class="dashboard-heading"><div><p>Academic schedule</p><h1>Timetable</h1></div></header>
    <nav class="schedule-actions" aria-label="Timetable views">
      @if (role !== 'teacher') { <button type="button" [attr.aria-pressed]="view() === 'class'" (click)="select('class')">Class timetable</button> }
      @if (role !== 'parent') { <button type="button" [attr.aria-pressed]="view() === 'teacher'" (click)="select('teacher')">Teacher timetable</button> }
      <button type="button" [attr.aria-pressed]="view() === 'substitutions'" (click)="select('substitutions')">Substitutions</button>
    </nav>
    <section class="surface schedule-list">
      <div class="schedule-actions">
        @if (view() !== 'substitutions') {
          <label>{{ view() === 'class' ? 'Class and section' : 'Teacher' }}
            <select #filter [value]="filterId()" (change)="filterId.set(filter.value); load(1)">
              @for (choice of filters(); track choice.id) { <option [value]="choice.id">{{ choice.label }}</option> }
            </select>
          </label>
          @if (role === 'admin') { <button class="primary" type="button" [disabled]="busy()" (click)="openSlot()">Add period</button> }
        }
      </div>
      @if (busy()) {
        <p role="status">Loading timetable…</p>
      } @else if (error()) {
        <p role="alert" class="error">{{ error() }}</p><button type="button" (click)="refresh()">Retry</button>
      } @else if (view() === 'substitutions') {
        @if (replacements(); as result) {
          @if (!result.items.length) { <p role="status">No substitutions recorded.</p> }
          <ul>
            @for (row of result.items; track row.id) {
              <li><div><strong>{{ row.date }}</strong><p>{{ label('teachers', row.originalTeacherId) }} to {{ label('teachers', row.teacherId) }}</p><p>{{ row.reason }}</p></div>
                @if (role === 'admin') { <button type="button" (click)="openSubstitution(row.slotId, row)">Edit substitution</button> }
              </li>
            }
          </ul>
          @if (result.pagination.total > result.pagination.pageSize) { <app-pagination [page]="result.pagination.page" [pageSize]="result.pagination.pageSize" [total]="result.pagination.total" (changePage)="load($event)" /> }
        }
      } @else if (periods(); as result) {
        @if (!result.items.length) { <p role="status">No periods are scheduled for this selection.</p> }
        <ul>
          @for (row of result.items; track row.id) {
            <li><div><strong>{{ row.weekday }} · {{ row.startTime }}–{{ row.endTime }}</strong><p>{{ label('subjects', row.subjectId) }} · {{ label('sections', row.sectionId) }} · {{ label('teachers', row.teacherId) }}</p></div>
              @if (role === 'admin') { <div class="schedule-actions"><button type="button" (click)="openSlot(row)">Edit period</button><button type="button" (click)="openSubstitution(row.id)">Assign substitute</button></div> }
            </li>
          }
        </ul>
        @if (result.pagination.total > result.pagination.pageSize) { <app-pagination [page]="result.pagination.page" [pageSize]="result.pagination.pageSize" [total]="result.pagination.total" (changePage)="load($event)" /> }
      } @else {
        <p role="status">No timetable selections are available.</p>
      }
    </section>
    @if (slotForm; as form) {
      <section class="surface schedule-editor">
        <h2>{{ editPeriod ? 'Edit period' : 'Add period' }}</h2>
        <form #fields="ngForm" (ngSubmit)="savePeriod(form)">
          <label>Class and section <select name="section" [(ngModel)]="form.sectionId" required>
            <option value="">Select class</option>
            @for (item of catalog().sections; track item.id) { <option [value]="item.id">{{ item.label }}</option> }
          </select></label>
          <label>Teacher <select name="teacher" [(ngModel)]="form.teacherId" required>
            <option value="">Select teacher</option>
            @for (item of catalog().teachers; track item.id) { <option [value]="item.id">{{ item.label }}</option> }
          </select></label>
          <label>Subject <select name="subject" [(ngModel)]="form.subjectId" required>
            <option value="">Select subject</option>
            @for (item of catalog().subjects; track item.id) { <option [value]="item.id">{{ item.label }}</option> }
          </select></label>
          <label>Weekday <select name="day" [(ngModel)]="form.weekday">
            @for (day of weekdays; track day) { <option [value]="day">{{ day }}</option> }
          </select></label>
          <label>Start time <input type="time" name="start" [(ngModel)]="form.startTime" required></label>
          <label>End time <input type="time" name="end" [(ngModel)]="form.endTime" required></label>
          <div class="schedule-actions"><button class="primary" type="submit" [disabled]="fields.invalid || saving()">Save period</button><button type="button" [disabled]="saving()" (click)="slotForm = null">Cancel</button></div>
        </form>
        @if (saveError()) { <p role="alert" class="error">{{ saveError() }}</p> }
      </section>
    }
    @if (subForm; as form) {
      <section class="surface schedule-editor">
        <h2>{{ editSubstitution ? 'Edit substitution' : 'Assign substitute' }}</h2>
        <form #fields="ngForm" (ngSubmit)="saveCover(form)">
          <label>Date <input type="date" name="date" [(ngModel)]="form.date" required></label>
          <label>Replacement teacher <select name="replacement" [(ngModel)]="form.teacherId" required>
            <option value="">Select teacher</option>
            @for (item of catalog().teachers; track item.id) { <option [value]="item.id">{{ item.label }}</option> }
          </select></label>
          <label>Reason <input name="reason" [(ngModel)]="form.reason" required></label>
          <div class="schedule-actions"><button class="primary" type="submit" [disabled]="fields.invalid || saving()">Save substitution</button><button type="button" [disabled]="saving()" (click)="subForm = null">Cancel</button></div>
        </form>
        @if (saveError()) { <p role="alert" class="error">{{ saveError() }}</p> }
      </section>
    }
    @if (message()) { <p role="status">{{ message() }}</p> }
  `,
})
export class Timetable {
  private readonly api = inject(TIMETABLE_API);
  protected readonly role = inject(SESSION_API).current()?.role;
  protected readonly view = signal<View>(this.role === 'teacher' ? 'teacher' : 'class');
  protected readonly catalog = signal(empty);
  protected readonly filters = computed(() => {
    const choices = this.catalog();
    if (this.view() !== 'teacher') return choices.sections;
    return this.role === 'teacher' ? choices.teachers.filter(row => row.id === choices.ownTeacherId) : choices.teachers;
  });
  protected readonly filterId = signal('');
  protected readonly busy = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly saveError = signal('');
  protected readonly message = signal('');
  protected readonly periods = signal<Page<Slot> | null>(null);
  protected readonly replacements = signal<Page<Substitution> | null>(null);
  protected readonly weekdays = weekdays;
  protected slotForm: SlotInput | null = null;
  protected subForm: SubstitutionInput | null = null;
  protected editPeriod?: Slot;
  protected editSubstitution?: Substitution;
  private version = 0;

  constructor() { void this.refresh(); }

  protected async refresh(): Promise<void> {
    this.busy.set(true);
    try {
      this.catalog.set(await this.api.choices());
      this.filterId.set(this.filters()[0]?.id ?? '');
      await this.load(1);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Timetable unavailable.');
      this.busy.set(false);
    }
  }

  protected select(view: View): void {
    if (this.saving()) return;
    this.view.set(view);
    this.filterId.set(this.filters()[0]?.id ?? '');
    this.slotForm = this.subForm = null;
    this.message.set('');
    void this.load(1);
  }

  protected async load(page: number): Promise<void> {
    const current = ++this.version;
    const view = this.view();
    this.busy.set(true);
    this.error.set('');
    try {
      if (view === 'substitutions') {
        const rows = await this.api.substitutions(page);
        if (current === this.version) this.replacements.set(rows);
      } else {
        const id = this.filterId();
        const rows = id ? await this.api.slots(view, id, page) : null;
        if (current === this.version) this.periods.set(rows);
      }
    } catch (error) {
      if (current === this.version) this.error.set(error instanceof Error ? error.message : 'Timetable unavailable.');
    } finally {
      if (current === this.version) this.busy.set(false);
    }
  }

  protected label(kind: 'sections' | 'teachers' | 'subjects', id: string): string {
    return this.catalog()[kind].find(row => row.id === id)?.label ?? 'Unavailable';
  }

  protected openSlot(row?: Slot): void {
    this.editPeriod = row;
    this.subForm = null;
    this.saveError.set('');
    this.slotForm = row ? { sectionId: row.sectionId, subjectId: row.subjectId, teacherId: row.teacherId, weekday: row.weekday, startTime: row.startTime, endTime: row.endTime } : {
      sectionId: this.view() === 'class' ? this.filterId() : '',
      teacherId: this.view() === 'teacher' ? this.filterId() : '',
      subjectId: '', weekday: 'Monday', startTime: '09:00', endTime: '09:45',
    };
  }

  protected openSubstitution(slotId: string, row?: Substitution): void {
    this.editSubstitution = row;
    this.slotForm = null;
    this.saveError.set('');
    this.subForm = { slotId, date: row?.date ?? '', teacherId: row?.teacherId ?? '', reason: row?.reason ?? '' };
  }

  protected savePeriod(input: SlotInput): Promise<void> {
    return this.save(async () => {
      await this.api.saveSlot({ ...input }, this.editPeriod);
      this.slotForm = null;
    }, 'Period saved.');
  }

  protected saveCover(input: SubstitutionInput): Promise<void> {
    return this.save(async () => {
      await this.api.saveSubstitution({ ...input }, this.editSubstitution);
      this.subForm = null;
      this.view.set('substitutions');
    }, 'Substitution saved.');
  }

  private async save(write: () => Promise<void>, message: string): Promise<void> {
    if (this.saving()) return;
    this.saving.set(true);
    this.saveError.set('');
    this.message.set('');
    try {
      await write();
      this.message.set(message);
      await this.load(1);
    } catch (error) {
      this.saveError.set(error instanceof Error ? error.message : 'Timetable could not be saved.');
    } finally {
      this.saving.set(false);
    }
  }
}
