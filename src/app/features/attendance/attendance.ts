import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ATTENDANCE_API, schoolToday } from '../../core/api/attendance';
import type {
  AbsenceAlert, AttendanceQuery, AttendanceRecord, AttendanceReport, AttendanceSection, AttendanceStatus, RosterStudent,
} from '../../core/api/attendance';
import type { Page } from '../../core/api/pagination';
import { SESSION_API } from '../../core/api/session';
import { Pagination } from '../../shared/ui/pagination';

type View = 'mark' | 'history' | 'reports' | 'alerts';
type MarkedStudent = RosterStudent & { status: AttendanceStatus };
type HistoryRow = AttendanceRecord | AttendanceReport | AbsenceAlert;

@Component({
  imports: [DatePipe, TitleCasePipe, Pagination],
  templateUrl: './attendance.html',
  styleUrl: './attendance.css',
})
export class Attendance {
  private readonly api = inject(ATTENDANCE_API);
  private readonly route = inject(ActivatedRoute);
  protected readonly session = inject(SESSION_API).current;
  protected readonly today = schoolToday();
  protected readonly view = signal<View>(this.session()?.role === 'teacher' ? 'mark' : 'history');
  protected readonly views = computed<readonly { key: View; label: string }[]>(() => {
    const role = this.session()?.role;
    const history = { key: 'history', label: 'Attendance history' } as const;
    if (role === 'teacher') return [{ key: 'mark', label: 'Mark attendance' }, history];
    if (role === 'admin') return [history, { key: 'reports', label: 'Section reports' }, { key: 'alerts', label: 'Absence alerts' }];
    return [history];
  });
  protected readonly sections = signal<readonly AttendanceSection[]>([]);
  protected readonly children = signal<readonly RosterStudent[]>([]);
  protected readonly sectionId = signal('');
  protected readonly studentId = signal('');
  protected readonly date = signal(this.view() === 'mark' ? this.today : '');
  protected readonly page = signal(1);
  protected readonly pageSize = 10;
  protected readonly loaded = signal(false);
  protected readonly busy = signal(true);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly message = signal('');
  protected readonly roster = signal<readonly MarkedStudent[]>([]);
  protected readonly records = signal<Page<HistoryRow> | null>(null);
  protected readonly currentSection = computed(() => this.sections().find(item => item.id === this.sectionId()));
  protected readonly viewTitle = computed(() => this.view() === 'mark'
    ? this.currentSection()?.label ?? 'Mark attendance'
    : this.views().find(item => item.key === this.view())?.label ?? 'Attendance');
  protected readonly rosterPage = computed(() => this.roster().slice((this.page() - 1) * this.pageSize, this.page() * this.pageSize));
  protected readonly presentCount = computed(() => this.roster().filter(student => student.status === 'present').length);
  protected readonly absentCount = computed(() => this.roster().filter(student => student.status === 'absent').length);
  private loadVersion = 0;

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      if (!this.loaded() || this.session()?.role !== 'parent') return;
      const requested = params.get('studentId');
      if (requested && requested !== this.studentId() && this.children().some(child => child.id === requested)) {
        this.changeStudent(requested);
      }
    });
    void this.initialize();
  }

  protected async initialize(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const sections = await this.api.sections();
      this.sections.set(sections);
      if (this.view() === 'mark') this.sectionId.set(sections[0]?.id ?? '');
      if (this.session()?.role === 'parent') {
        const children = await this.api.linkedStudents();
        const requested = this.route.snapshot.queryParamMap.get('studentId');
        this.children.set(children);
        this.studentId.set(children.find(child => child.id === requested)?.id ?? children[0]?.id ?? '');
      }
      this.loaded.set(true);
      await this.load();
    } catch {
      this.error.set('Attendance could not be loaded. Try again.');
      this.busy.set(false);
    }
  }

  protected switchView(view: View): void {
    if (this.view() === view) return;
    this.view.set(view);
    this.date.set(view === 'mark' ? this.today : '');
    this.sectionId.set(view === 'mark' ? this.sections()[0]?.id ?? '' : '');
    this.applyFilters();
  }

  protected changeSection(value: string): void { this.sectionId.set(value); this.applyFilters(); }
  protected changeStudent(value: string): void { this.studentId.set(value); this.applyFilters(); }
  protected changeDate(value: string): void { this.date.set(value); this.applyFilters(); }

  protected changePage(page: number): void {
    this.page.set(page);
    if (this.view() !== 'mark') void this.load();
  }

  protected setStatus(id: string, status: AttendanceStatus): void {
    this.roster.update(items => items.map(student => student.id === id ? { ...student, status } : student));
    this.message.set('');
  }

  protected markAll(): void {
    this.roster.update(items => items.map(student => ({ ...student, status: 'present' })));
    this.message.set('');
  }

  protected async submit(): Promise<void> {
    if (this.saving() || !this.roster().length) return;
    this.saving.set(true);
    this.error.set('');
    this.message.set('');
    const absent = this.absentCount();
    try {
      await this.api.mark({
        sectionId: this.sectionId(), date: this.date(),
        marks: this.roster().map(student => ({ studentId: student.id, status: student.status })),
      });
      this.message.set(absent ? `Attendance saved. ${absent} mock absence ${absent === 1 ? 'alert' : 'alerts'} queued.` : 'Attendance saved.');
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Attendance could not be saved.');
    } finally {
      this.saving.set(false);
    }
  }

  protected async load(): Promise<void> {
    const version = ++this.loadVersion;
    this.busy.set(true);
    this.error.set('');
    const view = this.view();
    const sectionId = this.sectionId();
    const date = this.date();
    const query: AttendanceQuery = { page: this.page(), pageSize: this.pageSize, date, sectionId, studentId: this.studentId() };
    try {
      if (view === 'mark') {
        const rows = sectionId && date ? await this.api.roster(sectionId, date) : [];
        if (version === this.loadVersion) this.roster.set(rows.map(row => ({ ...row, status: row.status ?? 'present' })));
        return;
      }
      const result = view === 'reports' ? await this.api.reports(query) : view === 'alerts' ? await this.api.alerts(query) : await this.api.list(query);
      if (version === this.loadVersion) this.records.set(result);
    } catch (error) {
      if (version === this.loadVersion) {
        this.error.set(error instanceof Error ? error.message : 'Attendance could not be loaded.');
        this.roster.set([]);
        this.records.set(null);
      }
    } finally {
      if (version === this.loadVersion) this.busy.set(false);
    }
  }

  private applyFilters(): void {
    this.page.set(1);
    this.message.set('');
    void this.load();
  }
}
