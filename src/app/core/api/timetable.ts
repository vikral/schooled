import { inject, Injectable, InjectionToken } from '@angular/core';
import { MockSchoolBridge } from './school-data';
import { SESSION_API } from './session';
import { paginate } from './pagination';
import type { Page } from './pagination';

export const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export type Weekday = (typeof weekdays)[number];
export interface SlotInput { sectionId: string; teacherId: string; subjectId: string; weekday: Weekday; startTime: string; endTime: string }
export interface SubstitutionInput { slotId: string; date: string; teacherId: string; reason: string }
interface RecordIdentity { id: string; school_id: string; version: number }
export type Slot = SlotInput & RecordIdentity;
export type Substitution = SubstitutionInput & RecordIdentity & { originalTeacherId: string };
export interface TimetableChoice { id: string; label: string }
export interface TimetableChoices { sections: TimetableChoice[]; teachers: TimetableChoice[]; subjects: TimetableChoice[]; ownTeacherId?: string }
type Edit = Pick<RecordIdentity, 'id' | 'version'>;
export interface TimetableApi {
  choices(): Promise<TimetableChoices>;
  slots(view: 'class' | 'teacher', id: string, page: number): Promise<Page<Slot>>;
  substitutions(page: number): Promise<Page<Substitution>>;
  saveSlot(input: SlotInput, edit?: Edit): Promise<Slot>;
  saveSubstitution(input: SubstitutionInput, edit?: Edit): Promise<Substitution>;
}
export const TIMETABLE_API = new InjectionToken<TimetableApi>('Timetable API');
const fixtureSchool = '3196776c-c975-405f-a221-29de31943cd8';
const id = (prefix: number, index: number) => `00000000-0000-4000-800${prefix}-${String(index).padStart(12, '0')}`;
const linked = [id(3, 24), id(3, 17)];
const teacher = id(7, 1);
const catalog: TimetableChoices = {
  sections: Array.from({ length: 36 }, (_, index) => ({ id: id(3, index + 1), label: `Class ${Math.floor(index / 3) + 1}-${'ABC'[index % 3]}` })),
  teachers: [{ id: teacher, label: 'Priya Menon' }, { id: id(7, 2), label: 'Rahul Kapoor' }],
  subjects: ['Mathematics', 'English', 'Science'].map((label, index) => ({ id: id(5, index + 1), label })),
};
interface Store { slots: Slot[]; substitutions: Substitution[] }
const overlaps = (a: SlotInput, b: SlotInput) => a.startTime < b.endTime && b.startTime < a.endTime;

@Injectable()
export class MockTimetableApi implements TimetableApi {
  private readonly session = inject(SESSION_API);
  private readonly bridge = inject(MockSchoolBridge, { optional: true });
  private readonly data = new Map<string, Store>();

  async choices(): Promise<TimetableChoices> {
    const { user } = await this.context();
    const schoolCatalog = this.schoolCatalog(user.school_id);
    if (!schoolCatalog.sections.length && user.school_id !== fixtureSchool) {
      return { sections: [], teachers: [], subjects: [] };
    }
    return structuredClone({
      sections: user.role === 'parent' ? schoolCatalog.sections.filter(row => linked.includes(row.id)) : schoolCatalog.sections,
      teachers: schoolCatalog.teachers,
      subjects: schoolCatalog.subjects,
      ownTeacherId: user.role === 'teacher' ? teacher : undefined,
    });
  }

  async slots(view: 'class' | 'teacher', value: string, page: number): Promise<Page<Slot>> {
    const { user, store } = await this.context();
    const permitted = user.role === 'admin' || (user.role === 'parent' && view === 'class' && linked.includes(value)) ||
      (user.role === 'teacher' && view === 'teacher' && value === teacher);
    if (!permitted) throw new Error('This schedule is outside your assigned timetable.');
    const rows = store.slots.filter(row => view === 'class' ? row.sectionId === value : row.teacherId === value)
      .sort((a, b) => weekdays.indexOf(a.weekday) - weekdays.indexOf(b.weekday) || a.startTime.localeCompare(b.startTime));
    return structuredClone(paginate(rows, page, 10));
  }

  async substitutions(page: number): Promise<Page<Substitution>> {
    const { user, store } = await this.context();
    const rows = store.substitutions.filter(row => {
      const slot = store.slots.find(candidate => candidate.id === row.slotId);
      return user.role === 'admin' || (user.role === 'teacher' && [row.teacherId, slot?.teacherId].includes(teacher)) ||
        (user.role === 'parent' && slot && linked.includes(slot.sectionId));
    }).sort((a, b) => b.date.localeCompare(a.date));
    return structuredClone(paginate(rows, page, 10));
  }

  async saveSlot(input: SlotInput, edit?: Edit): Promise<Slot> {
    const { user, store } = await this.context(true);
    const schoolCatalog = this.schoolCatalog(user.school_id);
    if (!schoolCatalog.sections.some(row => row.id === input.sectionId) ||
      !schoolCatalog.teachers.some(row => row.id === input.teacherId) || !schoolCatalog.subjects.some(row => row.id === input.subjectId)) {
      throw new Error('Choose a class, teacher and subject from this school.');
    }
    const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (!weekdays.includes(input.weekday) || !validTime.test(input.startTime) || !validTime.test(input.endTime) || input.startTime >= input.endTime) {
      throw new Error('Choose a valid day and an end time after the start time.');
    }
    if (store.slots.some(row => row.id !== edit?.id && row.weekday === input.weekday && overlaps(row, input) &&
      (row.sectionId === input.sectionId || row.teacherId === input.teacherId))) throw new Error('This class or teacher already has a period at that time.');
    if (edit && store.substitutions.some(row => row.slotId === edit.id)) throw new Error('This period has dated substitutions. Add a new period instead.');
    return this.save(store.slots, input, user.school_id, edit);
  }

  async saveSubstitution(input: SubstitutionInput, edit?: Edit): Promise<Substitution> {
    const { user, store } = await this.context(true);
    const schoolCatalog = this.schoolCatalog(user.school_id);
    const slot = store.slots.find(row => row.id === input.slotId);
    const date = new Date(input.date + 'T00:00:00Z');
    if (!slot || Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== input.date ||
      weekdays[(date.getUTCDay() + 6) % 7] !== slot.weekday) throw new Error('Choose a date that falls on the selected period’s weekday.');
    if (input.teacherId === slot.teacherId || !schoolCatalog.teachers.some(row => row.id === input.teacherId) || !input.reason.trim()) {
      throw new Error('Choose a different teacher from this school and enter a reason.');
    }
    if (store.substitutions.some(row => row.id !== edit?.id && row.slotId === slot.id && row.date === input.date)) throw new Error('A substitution already exists for this period and date.');
    const regularConflict = store.slots.some(row => row.weekday === slot.weekday && row.teacherId === input.teacherId && overlaps(slot, row));
    const coverConflict = store.substitutions.some(row => row.id !== edit?.id && row.date === input.date && row.teacherId === input.teacherId &&
      store.slots.some(candidate => candidate.id === row.slotId && overlaps(slot, candidate)));
    if (regularConflict || coverConflict) throw new Error('The replacement teacher is already scheduled at that time.');
    return this.save(store.substitutions, { ...input, originalTeacherId: slot.teacherId }, user.school_id, edit);
  }

  private save<T extends object>(rows: (T & RecordIdentity)[], input: T, school_id: string, edit?: Edit): T & RecordIdentity {
    const index = edit ? rows.findIndex(row => row.id === edit.id) : -1;
    if (edit && (index < 0 || rows[index].version !== edit.version)) throw new Error('The record changed. Reload and try again.');
    const row = { ...input, id: edit?.id ?? crypto.randomUUID(), version: (edit?.version ?? 0) + 1, school_id };
    if (index < 0) rows.push(row); else rows[index] = row;
    return structuredClone(row);
  }

  private async context(write = false) {
    const user = this.session.current();
    await new Promise(resolve => setTimeout(resolve, 110));
    if (!user || this.session.current() !== user || user.role === 'accountant' || (write && user.role !== 'admin')) throw new Error('Timetable access is unavailable.');
    let store = this.data.get(user.school_id);
    if (!store) {
      store = { slots: user.school_id === fixtureSchool ? this.fixture() : [], substitutions: [] };
      this.data.set(user.school_id, store);
    }
    return { user, store };
  }

  private schoolCatalog(schoolId: string): TimetableChoices {
    const base: TimetableChoices = schoolId === fixtureSchool
      ? { sections: [...catalog.sections], teachers: [...catalog.teachers], subjects: [...catalog.subjects] }
      : { sections: [], teachers: [], subjects: [] };
    const synced = this.bridge?.getAcademics(schoolId);
    if (synced) {
      const sectionMap = new Map(base.sections.map(row => [row.id, row]));
      for (const row of synced.sections) sectionMap.set(row.id, { id: row.id, label: row.label });
      base.sections = [...sectionMap.values()];

      const subjectMap = new Map(base.subjects.map(row => [row.id, row]));
      for (const row of synced.subjects) subjectMap.set(row.id, { id: row.id, label: row.name });
      base.subjects = [...subjectMap.values()];
    }
    const staffTeachers = this.bridge?.getStaffTeachers(schoolId) ?? [];
    if (staffTeachers.length) {
      const seenLabels = new Set(base.teachers.map(row => row.label.toLowerCase()));
      for (const staff of staffTeachers) {
        if (!seenLabels.has(staff.label.toLowerCase())) {
          base.teachers.push(staff);
          seenLabels.add(staff.label.toLowerCase());
        }
      }
    }
    return base;
  }

  private fixture(): Slot[] {
    return weekdays.slice(0, 5).flatMap((weekday, index) => [
      { id: id(8, index * 2 + 1), school_id: fixtureSchool, version: 1, sectionId: linked[0], teacherId: teacher, subjectId: id(5, 1), weekday, startTime: '09:00', endTime: '09:45' },
      { id: id(8, index * 2 + 2), school_id: fixtureSchool, version: 1, sectionId: linked[1], teacherId: id(7, 2), subjectId: id(5, 2), weekday, startTime: '10:00', endTime: '10:45' },
    ]);
  }
}
