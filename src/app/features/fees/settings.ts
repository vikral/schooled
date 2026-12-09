import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FEES_API } from '../../core/api/fees';
import type { FeeResource, FeeSettings, FeeStudent, Identified } from '../../core/api/fees';
import type { Page } from '../../core/api/pagination';
import { Pagination } from '../../shared/ui/pagination';
import { money, toPaise } from './money';

type Row = Identified<FeeSettings[FeeResource]>;
const titles: Record<FeeResource, string> = {
  'fee-heads': 'Fee heads', 'fee-structures': 'Fee structures', installments: 'Installments', concessions: 'Concessions', reminders: 'Reminders',
};

@Component({
  selector: 'app-fee-settings',
  imports: [FormsModule, Pagination],
  template: `
    <section class="surface">
      <h2>{{ titles[resource()] }}</h2>
      @if (busy()) { <p role="status">Updating fee settings…</p> }
      @if (error()) { <p role="alert" class="error">{{ error() }}</p><button type="button" (click)="load(page)">Reload</button> }
      @if (notice()) { <p role="status">{{ notice() }}</p> }
      <form class="directory-filters" (ngSubmit)="save()">
        @if (resource() === 'fee-heads' || resource() === 'fee-structures') {
          <label>Name<input required name="name" [(ngModel)]="name"></label>
        }
        @switch (resource()) {
          @case ('fee-heads') {
            <label>Availability<select name="active" [(ngModel)]="active"><option [ngValue]="true">Active</option><option [ngValue]="false">Inactive</option></select></label>
          }
          @case ('fee-structures') {
            <label>Class <select name="class" [(ngModel)]="classId">
              @for (grade of grades; track grade) { <option [value]="grade">Class {{ grade }}</option> }
            </select></label>
            <label>Academic year<input name="year" [(ngModel)]="yearId" required></label>
          }
          @case ('installments') {
            <label>Fee structure<select name="structure" [(ngModel)]="structureId" required>
              <option value="">Choose a structure</option>
              @for (structure of structures(); track structure.id) { <option [value]="structure.id">{{ structure.name }}</option> }
            </select></label>
            <label>Due date<input type="date" name="due" [(ngModel)]="dueDate" required></label>
          }
          @case ('concessions') {
            <label>Reason<input name="reason" [(ngModel)]="reason" required></label>
          }
          @case ('reminders') {
            <label>Channel<select name="channel" [(ngModel)]="channel"><option value="whatsapp">WhatsApp</option><option value="email">Email</option><option value="sms">SMS</option></select></label>
            <label>Status<select name="status" [(ngModel)]="status"><option value="queued">Queued</option><option value="sent">Sent (mock)</option></select></label>
          }
        }
        @if (resource() === 'concessions' || resource() === 'reminders') {
          <label>Student<select name="student" [(ngModel)]="studentId" required>
            <option value="">Choose a student</option>
            @for (student of students(); track student.id) { <option [value]="student.id">{{ student.name }}</option> }
          </select></label>
        }
        @if (resource() === 'fee-structures' || resource() === 'concessions' || resource() === 'installments') {
          <label>Amount (₹)<input inputmode="decimal" name="amount" [(ngModel)]="amount" required></label>
        }
        <button class="primary" type="submit" [disabled]="busy()">{{ editing ? 'Save changes' : 'Add record' }}</button>
        @if (editing) { <button type="button" [disabled]="busy()" (click)="clear()">Cancel edit</button> }
      </form>
      @if (data(); as result) {
        <ul class="admission-list">
          @for (row of result.items; track row.id) { <li><span>{{ description(row) }}</span><button type="button" [disabled]="busy()" (click)="edit(row)">Edit</button></li> }
          @empty { <li>No {{ titles[resource()].toLowerCase() }} recorded.</li> }
        </ul>
        @if (result.pagination.total > result.pagination.pageSize) {
          <app-pagination [page]="result.pagination.page" [pageSize]="result.pagination.pageSize" [total]="result.pagination.total" (changePage)="load($event)" />
        }
      }
    </section>
  `,
})
export class FeeSettingsView {
  private readonly api = inject(FEES_API);
  readonly resource = input.required<FeeResource>();
  protected readonly titles = titles;
  protected readonly grades = Array.from({ length: 12 }, (_, i) => i + 1);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly data = signal<Page<Row> | null>(null);
  protected readonly students = signal<readonly FeeStudent[]>([]);
  protected readonly structures = signal<readonly Identified<FeeSettings['fee-structures']>[]>([]);
  protected editing: string | undefined;
  protected name = '';
  protected active = true;
  protected classId = '1';
  protected yearId = '2026–27';
  protected amount = '';
  protected dueDate = '';
  protected structureId = '';
  protected studentId = '';
  protected reason = '';
  protected channel: FeeSettings['reminders']['channel'] = 'whatsapp';
  protected status: FeeSettings['reminders']['status'] = 'queued';
  protected page = 1;
  private version = 0;

  constructor() {
    effect(() => {
      const resource = this.resource();
      untracked(() => { this.clear(); this.data.set(null); void this.refresh(resource, 1); });
    });
  }

  protected load(page: number): Promise<void> { return this.refresh(this.resource(), page); }

  protected clear(): void {
    this.editing = undefined;
    this.name = ''; this.active = true; this.classId = '1'; this.yearId = '2026–27';
    this.amount = ''; this.dueDate = ''; this.structureId = ''; this.studentId = ''; this.reason = '';
    this.channel = 'whatsapp'; this.status = 'queued';
  }

  protected edit(row: Row): void {
    this.clear();
    this.editing = row.id;
    if ('name' in row) this.name = row.name;
    if ('active' in row) this.active = row.active;
    if ('classId' in row) { this.classId = row.classId; this.yearId = row.yearId; }
    if ('amountPaise' in row) this.amount = (row.amountPaise / 100).toFixed(2);
    if ('dueDate' in row) { this.dueDate = row.dueDate; this.structureId = row.structureId; }
    if ('studentId' in row) this.studentId = row.studentId;
    if ('reason' in row) this.reason = row.reason;
    if ('channel' in row) { this.channel = row.channel; this.status = row.status; }
  }

  protected description(row: Row): string {
    if ('active' in row) return `${row.name} · ${row.active ? 'Active' : 'Inactive'}`;
    if ('classId' in row) return `${row.name} · Class ${row.classId} · ${row.yearId} · ${money(row.amountPaise)}`;
    if ('dueDate' in row) return `${this.structures().find(structure => structure.id === row.structureId)?.name ?? 'Fee structure'} · Due ${row.dueDate} · ${money(row.amountPaise)}`;
    const student = this.students().find(candidate => candidate.id === row.studentId)?.name ?? 'Student';
    return 'reason' in row ? `${student} · ${row.reason} · ${money(row.amountPaise)}` : `${student} · ${row.channel} · ${row.status}`;
  }

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    const resource = this.resource();
    const version = this.version;
    try {
      switch (resource) {
        case 'fee-heads': await this.api.save(resource, { name: this.name, active: this.active }, this.editing); break;
        case 'fee-structures': await this.api.save(resource, { name: this.name, classId: this.classId, yearId: this.yearId, amountPaise: toPaise(this.amount) }, this.editing); break;
        case 'installments': await this.api.save(resource, { structureId: this.structureId, dueDate: this.dueDate, amountPaise: toPaise(this.amount) }, this.editing); break;
        case 'concessions': await this.api.save(resource, { studentId: this.studentId, amountPaise: toPaise(this.amount), reason: this.reason }, this.editing); break;
        case 'reminders': await this.api.save(resource, { studentId: this.studentId, channel: this.channel, status: this.status }, this.editing); break;
      }
      if (version !== this.version) return;
      this.clear();
      await this.refresh(resource, 1);
      this.notice.set('Fee record saved.');
    } catch (error) {
      if (version === this.version) this.error.set(error instanceof Error ? error.message : 'Could not save the fee record.');
    } finally {
      if (version === this.version) this.busy.set(false);
    }
  }

  private async refresh(resource: FeeResource, page: number): Promise<void> {
    const version = ++this.version;
    this.page = page;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const [data, students, structures] = await Promise.all([
        this.api.settings(resource, page),
        resource === 'concessions' || resource === 'reminders' ? this.loadAll(current => this.api.students('', current, undefined, 100)) : null,
        resource === 'installments' ? this.loadAll(current => this.api.settings('fee-structures', current, 100)) : null,
      ]);
      if (version !== this.version) return;
      this.data.set(data);
      this.students.set(students ?? []);
      this.structures.set(structures ?? []);
    } catch (error) {
      if (version === this.version) this.error.set(error instanceof Error ? error.message : 'Could not load fee settings.');
    } finally {
      if (version === this.version) this.busy.set(false);
    }
  }

  private async loadAll<T>(fetchPage: (page: number) => Promise<Page<T>>): Promise<T[]> {
    const first = await fetchPage(1);
    const totalPages = Math.ceil(first.pagination.total / first.pagination.pageSize);
    if (totalPages <= 1) return [...first.items];
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) => fetchPage(index + 2)),
    );
    return [...first.items, ...rest.flatMap(result => result.items)];
  }
}
