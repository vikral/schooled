import { Injectable, InjectionToken, inject } from '@angular/core';
import { paginate } from './pagination';
import type { Page } from './pagination';
import { MockSchoolBridge } from './school-data';
import { SESSION_API } from './session';

interface Year { name: string; startDate: string; endDate: string; active: boolean }
interface SchoolClass { name: string; yearId: string }
interface Section { name: string; classId: string; capacity: number }
interface Subject { name: string; code: string }
interface Assignment { teacherId: string; subjectId: string; sectionId: string; yearId: string }
export interface AcademicInputs {
  years: Year;
  classes: SchoolClass;
  sections: Section;
  
  subjects: Subject;
  assignments: Assignment;
}
export type AcademicKind = keyof AcademicInputs;
export type AcademicRecord<K extends AcademicKind = AcademicKind> = AcademicInputs[K] & {
  id: string; school_id: string; version: number;
};
export interface AcademicChoice { id: string; label: string; yearId?: string }
export interface AcademicChoices {
  years: AcademicChoice[]; classes: AcademicChoice[]; sections: AcademicChoice[];
  subjects: AcademicChoice[]; teachers: AcademicChoice[];
}
export interface AcademicsApi {
  list<K extends AcademicKind>(kind: K, page: number, term: string): Promise<Page<AcademicRecord<K>>>;
  get<K extends AcademicKind>(kind: K, id: string): Promise<AcademicRecord<K> | null>;
  choices(): Promise<AcademicChoices>;
  save<K extends AcademicKind>(kind: K, input: AcademicInputs[K], edit?: { id: string; version: number }): Promise<AcademicRecord<K>>;
}
export const ACADEMICS_API = new InjectionToken<AcademicsApi>('Academics API');
const primary = '3196776c-c975-405f-a221-29de31943cd8';
type Store = { [K in AcademicKind]: AcademicRecord<K>[] };

function fixture(school: string): Store {
  if (school !== primary) return { years: [], classes: [], sections: [], subjects: [], assignments: [] };
  const row = <T>(id: string, input: T) => ({ id, school_id: school, version: 1, ...input });
  const id = (prefix: number, index: number) => `00000000-0000-4000-800${prefix}-${String(index).padStart(12, '0')}`;
  const year = row(id(4, 1), { name: '2026–27', startDate: '2026-04-01', endDate: '2027-03-31', active: true });
  const classes = Array.from({ length: 12 }, (_, index) => row(id(2, index + 1), { name: String(index + 1), yearId: year.id }));
  const sections = classes.flatMap((entry, grade) => ['A', 'B', 'C'].map((name, index) =>
    row(id(3, grade * 3 + index + 1), { name, classId: entry.id, capacity: 32 }),
  ));
  const subjects = [
    row(id(5, 1), { name: 'Mathematics', code: 'MAT' }),
    row(id(5, 2), { name: 'English', code: 'ENG' }),
    row(id(5, 3), { name: 'Science', code: 'SCI' }),
  ];
  const assignments = [row(id(6, 1), {
    teacherId: teachers(school)[0].id, subjectId: subjects[0].id, sectionId: sections[23].id, yearId: year.id,
  })];
  return { years: [year], classes, sections, subjects, assignments };
}

function teachers(school: string): AcademicChoice[] {
  return school === primary ? [
    { id: '00000000-0000-4000-8007-000000000001', label: 'Priya Menon' },
    { id: '00000000-0000-4000-8007-000000000002', label: 'Rahul Kapoor' },
  ] : [{ id: '00000000-0000-4000-8007-000000000003', label: 'Kavita Rao' }];
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function choices(store: Store, school: string): AcademicChoices {
  return {
    years: store.years.map(y => ({ id: y.id, label: y.name })),
    classes: store.classes.map(c => ({ id: c.id, label: `Class ${c.name} · ${store.years.find(y => y.id === c.yearId)?.name ?? 'Unknown year'}`, yearId: c.yearId })),
    sections: store.sections.map(s => {
      const c = store.classes.find(row => row.id === s.classId);
      return { id: s.id, label: `Class ${c?.name ?? '—'}-${s.name}`, yearId: c?.yearId };
    }),
    subjects: store.subjects.map(s => ({ id: s.id, label: s.name })),
    teachers: teachers(school),
  };
}

@Injectable()
export class MockAcademicsApi implements AcademicsApi {
  private readonly session = inject(SESSION_API);
  private readonly bridge = inject(MockSchoolBridge, { optional: true });
  private readonly schools = new Map<string, Store>();

  async list<K extends AcademicKind>(kind: K, page: number, term: string): Promise<Page<AcademicRecord<K>>> {
    const { store, school } = await this.context();
    const query = term.trim().toLowerCase();
    const allChoices = Object.values(this.buildChoices(store, school)).flat();
    const matching = store[kind].filter(row => Object.values(row).some(value =>
      String(allChoices.find(option => option.id === value)?.label ?? value).toLowerCase().includes(query),
    ));
    return structuredClone(paginate(matching, page, 10));
  }

  async get<K extends AcademicKind>(kind: K, id: string): Promise<AcademicRecord<K> | null> {
    const { store } = await this.context();
    return structuredClone(store[kind].find(row => row.id === id) ?? null);
  }

  async choices(): Promise<AcademicChoices> {
    const { store, school } = await this.context();
    return this.buildChoices(store, school);
  }

  async save<K extends AcademicKind>(kind: K, input: AcademicInputs[K], edit?: { id: string; version: number }): Promise<AcademicRecord<K>> {
    const { store, school } = await this.context();
    const rows = store[kind];
    const index = edit ? rows.findIndex(row => row.id === edit.id) : -1;
    if (edit && index < 0) throw new Error('This record is unavailable.');
    if (edit && rows[index].version !== edit.version) throw new Error('This record changed. Reload before saving.');
    this.validate(kind, input, store, school, edit?.id);
    const row = { ...input, id: edit?.id ?? crypto.randomUUID(), school_id: school, version: (edit?.version ?? 0) + 1 };
    if (index < 0) rows.push(row); else rows[index] = row;
    if (kind === 'years' && (input as Year).active) {
      store.years = store.years.map(year => year.id !== row.id && year.active
        ? { ...year, active: false, version: year.version + 1 }
        : year,
      );
    }
    this.syncBridge(school, store);
    return structuredClone(row);
  }

  private async context(): Promise<{ school: string; store: Store }> {
    const user = this.session.current();
    await new Promise(resolve => setTimeout(resolve, 120));
    if (!user || user.role !== 'admin' || this.session.current() !== user) throw new Error('Academic setup access expired.');
    let store = this.schools.get(user.school_id);
    if (!store) {
      store = fixture(user.school_id);
      this.schools.set(user.school_id, store);
      this.syncBridge(user.school_id, store);
    }
    return { school: user.school_id, store };
  }

  private teacherChoices(school: string): AcademicChoice[] {
    const base = teachers(school);
    const staff = this.bridge?.getStaffTeachers(school) ?? [];
    const seen = new Set(base.map(row => row.label.toLowerCase()));
    return [...base, ...staff.filter(row => !seen.has(row.label.toLowerCase()))];
  }

  private buildChoices(store: Store, school: string): AcademicChoices {
    const built = choices(store, school);
    built.teachers = this.teacherChoices(school);
    return built;
  }

  private syncBridge(school: string, store: Store): void {
    const built = choices(store, school);
    this.bridge?.setAcademics(school, {
      sections: built.sections,
      subjects: store.subjects.map(row => ({ id: row.id, name: row.name, code: row.code })),
      assignments: store.assignments.map(row => ({
        teacherId: row.teacherId,
        subjectId: row.subjectId,
        sectionId: row.sectionId,
        yearId: row.yearId,
      })),
    });
  }

  private validate<K extends AcademicKind>(kind: K, input: AcademicInputs[K], store: Store, school: string, id?: string): void {
    switch (kind) {
      case 'years': {
        const y = input as Year;
        if (!y.name.trim() || !validDate(y.startDate) || !validDate(y.endDate) || y.startDate >= y.endDate) throw new Error('Enter a year name and an end date after the start date.');
        if (store.years.some(row => row.id !== id && row.name.toLowerCase() === y.name.toLowerCase())) throw new Error('This academic year already exists.');
        if (!y.active && store.years.find(row => row.id === id)?.active && store.classes.some(row => row.yearId === id)) throw new Error('This active year has classes and cannot be deactivated.');
        break;
      }
      case 'classes': {
        const c = input as SchoolClass;
        if (!store.years.some(row => row.id === c.yearId) || !/^(?:[1-9]|1[0-2])$/.test(c.name)) throw new Error('Choose an academic year and a class from 1 to 12.');
        if (store.classes.some(row => row.id !== id && row.yearId === c.yearId && row.name === c.name)) throw new Error('This class already exists for the selected year.');
        if (store.classes.find(row => row.id === id)?.yearId !== c.yearId && store.sections.some(row => row.classId === id)) throw new Error('A class with sections cannot be moved to another year.');
        break;
      }
      case 'sections': {
        const s = input as Section;
        if (!store.classes.some(row => row.id === s.classId) || !s.name.trim() || !Number.isInteger(s.capacity) || s.capacity < 1) throw new Error('Choose a class and enter a section name and positive capacity.');
        if (store.sections.some(row => row.id !== id && row.classId === s.classId && row.name.toLowerCase() === s.name.toLowerCase())) throw new Error('This section already exists in the selected class.');
        if (store.sections.find(row => row.id === id)?.classId !== s.classId && store.assignments.some(row => row.sectionId === id)) throw new Error('A section with teacher assignments cannot be moved.');
        break;
      }
      case 'subjects': {
        const s = input as Subject;
        if (!s.name.trim() || !s.code.trim()) throw new Error('Enter a subject name and code.');
        if (store.subjects.some(row => row.id !== id && row.code.toLowerCase() === s.code.toLowerCase())) throw new Error('This subject code is already in use.');
        break;
      }
      case 'assignments': {
        const a = input as Assignment;
        const section = store.sections.find(row => row.id === a.sectionId);
        if (!this.teacherChoices(school).some(row => row.id === a.teacherId) || !store.subjects.some(row => row.id === a.subjectId) || !section || !store.classes.some(row => row.id === section.classId && row.yearId === a.yearId)) throw new Error('Choose a teacher, subject and section in the selected school year.');
        if (store.assignments.some(row => row.id !== id && row.subjectId === a.subjectId && row.sectionId === a.sectionId)) throw new Error('This subject already has a teacher for the selected section.');
      }
    }
  }
}
