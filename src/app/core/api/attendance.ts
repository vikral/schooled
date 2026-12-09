import { Injectable, InjectionToken, inject } from '@angular/core';
import { paginate } from './pagination';
import type { Page } from './pagination';
import { MockSchoolBridge } from './school-data';
import { SESSION_API } from './session';
import type { Session } from './session';

export const attendanceStatuses = ['present', 'absent', 'late', 'excused'] as const;
export type AttendanceStatus = (typeof attendanceStatuses)[number];
export interface RosterStudent { id: string; name: string; roll: number; sectionId: string }
export interface AttendanceSection { id: string; label: string }
export interface AttendanceRecord {
  id: string;
  school_id: string;
  studentId: string;
  sectionId: string;
  date: string;
  status: AttendanceStatus;
  studentName: string;
  sectionName: string;
}
export interface AttendanceReport {
  id: string;
  school_id: string;
  sectionId: string;
  sectionName: string;
  date: string;
  presentCount: number;
  absentCount: number;
  otherCount: number;
}
export interface AbsenceAlert {
  id: string;
  school_id: string;
  studentId: string;
  studentName: string;
  date: string;
  status: 'queued' | 'withdrawn';
}
export interface MarkAttendance {
  sectionId: string;
  date: string;
  marks: readonly { studentId: string; status: AttendanceStatus }[];
}
export interface AttendanceQuery {
  page: number;
  pageSize: number;
  date?: string;
  sectionId?: string;
  studentId?: string;
}
export interface AttendanceApi {
  sections(): Promise<readonly AttendanceSection[]>;
  linkedStudents(): Promise<readonly RosterStudent[]>;
  roster(sectionId: string, date: string): Promise<readonly (RosterStudent & { status?: AttendanceStatus })[]>;
  list(query: AttendanceQuery): Promise<Page<AttendanceRecord>>;
  reports(query: AttendanceQuery): Promise<Page<AttendanceReport>>;
  alerts(query: AttendanceQuery): Promise<Page<AbsenceAlert>>;
  mark(input: MarkAttendance): Promise<readonly AttendanceRecord[]>;
}

export const ATTENDANCE_API = new InjectionToken<AttendanceApi>('Attendance API');
export function schoolToday(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

const PRIMARY_TENANT = '3196776c-c975-405f-a221-29de31943cd8';
const fixtureId = (kind: number, value: number) => `00000000-0000-4000-800${kind}-${String(value).padStart(12, '0')}`;
const teacherSectionId = fixtureId(3, 24);
const sections: readonly AttendanceSection[] = [
  { id: teacherSectionId, label: 'Class 8-C' },
  { id: fixtureId(3, 1), label: 'Class 1-A' },
  { id: fixtureId(3, 2), label: 'Class 1-B' },
];
const teacherNames = ['Ishaan Shah', 'Vihaan Singh', 'Aditi Sharma', 'Arjun Iyer', 'Ira Shah', 'Aditya Singh', 'Riya Sharma', 'Sai Iyer'];
const students: readonly RosterStudent[] = [
  ...teacherNames.map((name, offset) => ({
    id: fixtureId(1, 178 + offset * 3), name, roll: 21 + offset, sectionId: teacherSectionId,
  })),
  { id: fixtureId(1, 1), name: 'Kabir Singh', roll: 1, sectionId: fixtureId(3, 1) },
  { id: fixtureId(1, 2), name: 'Diya Patel', roll: 2, sectionId: fixtureId(3, 2) },
];
const parentLinks = new Set([fixtureId(1, 1), fixtureId(1, 2)]);
const byNewest = <T extends { date: string }>(left: T, right: T) => right.date.localeCompare(left.date);
const selectRecords = <T extends { date: string; sectionId: string }>(records: readonly T[], query: AttendanceQuery) =>
  records.filter(row => (!query.date || row.date === query.date) && (!query.sectionId || row.sectionId === query.sectionId));

@Injectable()
export class MockAttendanceApi implements AttendanceApi {
  private readonly session = inject(SESSION_API);
  private readonly bridge = inject(MockSchoolBridge, { optional: true });
  private readonly records = new Map<string, AttendanceRecord>();
  private readonly notices = new Map<string, AbsenceAlert>();

  constructor() {
    const previousDays = new Date();
    previousDays.setTime(Date.parse(schoolToday()) - 86_400_000);
    for (const student of students) {
      const date = previousDays.toISOString().slice(0, 10);
      const status = student.roll === 23 || student.roll === 26 ? 'absent' : 'present';
      this.store(PRIMARY_TENANT, student, date, status);
    }
  }

  async sections(): Promise<readonly AttendanceSection[]> {
    const actor = await this.actor();
    return this.scope(actor).map(section => ({ ...section }));
  }

  async linkedStudents(): Promise<readonly RosterStudent[]> {
    const actor = await this.actor();
    if (actor.role !== 'parent') throw new Error('Only parents can open linked student attendance.');
    return actor.school_id === PRIMARY_TENANT ? students.filter(student => parentLinks.has(student.id)).map(student => ({ ...student })) : [];
  }

  async roster(sectionId: string, date: string): Promise<readonly (RosterStudent & { status?: AttendanceStatus })[]> {
    const actor = await this.actor();
    this.validateDate(date);
    if (actor.role !== 'teacher' || !this.scope(actor).some(section => section.id === sectionId)) {
      throw new Error('You cannot mark attendance for this section.');
    }
    return students.filter(student => student.sectionId === sectionId).map(student => ({
      ...student, status: this.records.get(this.key(actor.school_id, student.id, date))?.status,
    }));
  }

  async list(query: AttendanceQuery): Promise<Page<AttendanceRecord>> {
    const actor = await this.actor();
    const allowed = new Set(this.scope(actor).map(section => section.id));
    const scoped = [...this.records.values()].filter(record =>
      record.school_id === actor.school_id && allowed.has(record.sectionId) &&
      (actor.role !== 'parent' || parentLinks.has(record.studentId)) &&
      (!query.studentId || record.studentId === query.studentId),
    );
    return paginate(selectRecords(scoped, query).sort(byNewest).map(record => ({ ...record })), query.page, query.pageSize);
  }

  async reports(query: AttendanceQuery): Promise<Page<AttendanceReport>> {
    const actor = await this.actor();
    if (actor.role !== 'admin') throw new Error('You cannot open school attendance reports.');
    const totals = new Map<string, AttendanceReport>();
    for (const row of selectRecords([...this.records.values()], query)) {
      if (row.school_id !== actor.school_id) continue;
      const key = row.sectionId + '/' + row.date;
      const report = totals.get(key) ?? {
        id: row.id, school_id: row.school_id, sectionId: row.sectionId, sectionName: row.sectionName,
        date: row.date, presentCount: 0, absentCount: 0, otherCount: 0,
      };
      if (row.status === 'present') report.presentCount++;
      else if (row.status === 'absent') report.absentCount++;
      else report.otherCount++;
      totals.set(key, report);
    }
    return paginate([...totals.values()].sort(byNewest), query.page, query.pageSize);
  }

  async alerts(query: AttendanceQuery): Promise<Page<AbsenceAlert>> {
    const actor = await this.actor();
    if (actor.role !== 'admin') throw new Error('You cannot open the absence alert log.');
    const scoped = [...this.notices.values()].filter(row =>
      row.school_id === actor.school_id && (!query.date || row.date === query.date) &&
      (!query.sectionId || this.records.get(this.key(actor.school_id, row.studentId, row.date))?.sectionId === query.sectionId),
    );
    return paginate(scoped.sort(byNewest).map(row => ({ ...row })), query.page, query.pageSize);
  }

  async mark(input: MarkAttendance): Promise<readonly AttendanceRecord[]> {
    const actor = await this.actor();
    this.validateDate(input.date);
    if (actor.role !== 'teacher' || !this.scope(actor).some(section => section.id === input.sectionId)) {
      throw new Error('You cannot mark attendance for this section.');
    }
    const roster = students.filter(student => student.sectionId === input.sectionId);
    const marks = new Map(input.marks.map(mark => [mark.studentId, mark.status]));
    if (input.marks.length !== roster.length || marks.size !== roster.length ||
      roster.some(student => !attendanceStatuses.some(status => status === marks.get(student.id)))) {
      throw new Error('Mark every student in this section exactly once.');
    }
    return roster.map(student => ({ ...this.store(actor.school_id, student, input.date, marks.get(student.id)!) }));
  }

  private key(schoolId: string, studentId: string, date: string): string {
    return `${schoolId}/${studentId}/${date}`;
  }

  private store(schoolId: string, student: RosterStudent, date: string, status: AttendanceStatus): AttendanceRecord {
    const key = this.key(schoolId, student.id, date);
    const row = {
      id: this.records.get(key)?.id ?? crypto.randomUUID(), school_id: schoolId,
      studentId: student.id, sectionId: student.sectionId, date, status,
      studentName: student.name, sectionName: sections.find(section => section.id === student.sectionId)?.label ?? 'Unknown section',
    };
    this.records.set(key, row);
    const existing = this.notices.get(key);
    if (status === 'absent') {
      this.notices.set(key, {
        id: existing?.id ?? crypto.randomUUID(), school_id: schoolId,
        studentId: student.id, studentName: student.name, date, status: 'queued',
      });
    } else if (existing) {
      this.notices.set(key, { ...existing, status: 'withdrawn' });
    }
    return row;
  }

  private validateDate(date: string): void {
    const parsed = new Date(date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.valueOf()) ||
      parsed.toISOString().slice(0, 10) !== date || date > schoolToday()) {
      throw new Error('Choose a valid date no later than today.');
    }
  }

  private scope(actor: Session): readonly AttendanceSection[] {
    if (actor.school_id !== PRIMARY_TENANT && !this.bridge?.getAcademics(actor.school_id)) return [];
    const synced = this.bridge?.getAcademics(actor.school_id);
    const mergedMap = new Map<string, AttendanceSection>(
      actor.school_id === PRIMARY_TENANT ? sections.map(section => [section.id, section]) : [],
    );
    if (synced) {
      for (const section of synced.sections) {
        if (!mergedMap.has(section.id)) mergedMap.set(section.id, { id: section.id, label: section.label });
      }
    }
    const merged = [...mergedMap.values()];
    if (actor.role === 'teacher') {
      const assigned = new Set<string>(actor.school_id === PRIMARY_TENANT ? [teacherSectionId] : []);
      for (const row of synced?.assignments ?? []) {
        if (row.teacherId === '00000000-0000-4000-8007-000000000001') assigned.add(row.sectionId);
      }
      return merged.filter(section => assigned.has(section.id));
    }
    if (actor.role === 'parent') return merged.filter(section =>
      students.some(student => parentLinks.has(student.id) && student.sectionId === section.id),
    );
    return merged;
  }

  private async actor(): Promise<Session> {
    const actor = this.session.current();
    await new Promise(resolve => setTimeout(resolve, 110));
    if (!actor || actor !== this.session.current() || actor.role === 'accountant') {
      throw new Error('Your account cannot access attendance.');
    }
    return actor;
  }
}
