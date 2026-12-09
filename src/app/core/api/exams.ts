import { Injectable, InjectionToken, inject } from '@angular/core';
import { paginate } from './pagination';
import type { Page } from './pagination';
import { MockSchoolBridge } from './school-data';
import { SESSION_API } from './session';
import type { Session } from './session';

export interface Exam { id: string; school_id: string; name: string; yearId: string; status: 'draft' | 'open' | 'closed' | 'published' }
export interface GradeBand { label: string; minimum: number; maximum: number }
export interface GradingScheme { id: string; school_id: string; name: string; bands: readonly GradeBand[] }
export interface ExamStudent { id: string; name: string; sectionId: string }
export interface ExamSection { id: string; name: string }
export interface ExamSubject { id: string; name: string }
export interface Mark { studentId: string; subjectId: string; score: number | null; maximum: number; absent: boolean }
export interface MarkRow extends Mark { id: string; school_id: string; examId: string; studentName: string }
export interface ReportCard {
  id: string; school_id: string; schoolName: string; studentId: string; studentName: string;
  sectionName: string; examId: string; examName: string; publishedAt: string; grade: string;
  results: readonly (Mark & { subjectName: string })[];
}
export interface ExamSetup {
  years: readonly { id: string; name: string }[];
  sections: readonly ExamSection[];
  subjects: readonly ExamSubject[];
  children: readonly ExamStudent[];
}
export interface ExamsApi {
  setup(): Promise<ExamSetup>;
  list(page: number, pageSize: number): Promise<Page<Exam>>;
  saveExam(exam: Pick<Exam, 'name' | 'yearId' | 'status'>, id?: string): Promise<Exam>;
  schemes(page: number, pageSize: number): Promise<Page<GradingScheme>>;
  saveScheme(name: string, bands: readonly GradeBand[], id?: string): Promise<GradingScheme>;
  marks(examId: string, sectionId: string, subjectId: string, page: number, pageSize: number): Promise<Page<MarkRow>>;
  saveMarks(examId: string, sectionId: string, entries: readonly Mark[]): Promise<void>;
  cards(query: { page: number; pageSize: number; studentId?: string }): Promise<Page<ReportCard>>;
  card(id: string): Promise<ReportCard | null>;
  publish(examId: string, sectionId: string, schemeId: string): Promise<void>;
}
export const EXAMS_API = new InjectionToken<ExamsApi>('Exams API');
const tenant = '3196776c-c975-405f-a221-29de31943cd8';
const fixtureId = (kind: number, value: number) => `00000000-0000-4000-800${kind}-${String(value).padStart(12, '0')}`;
const currentYear = fixtureId(4, 1);
const priorYear = fixtureId(4, 2);
const demoExamId = fixtureId(8, 1);
const previousExamId = fixtureId(8, 2);
const teacherClass = fixtureId(3, 24);
const demoSections = [
  { id: teacherClass, name: 'Class 8-C' }, { id: fixtureId(3, 1), name: 'Class 1-A' }, { id: fixtureId(3, 2), name: 'Class 1-B' },
];
const subjects = [{ id: fixtureId(5, 1), name: 'Mathematics' }, { id: fixtureId(5, 2), name: 'English' }];
const demoRoster = [
  ...['Ishaan Shah', 'Vihaan Singh', 'Aditi Sharma', 'Arjun Iyer', 'Ira Shah', 'Aditya Singh', 'Riya Sharma', 'Sai Iyer'].map((name, index) =>
    ({ id: fixtureId(1, 178 + index * 3), name, sectionId: teacherClass })),
  { id: fixtureId(1, 1), name: 'Kabir Singh', sectionId: fixtureId(3, 1) },
  { id: fixtureId(1, 2), name: 'Diya Patel', sectionId: fixtureId(3, 2) },
];
const children = demoRoster.slice(-2);
const baseBands: readonly GradeBand[] = [
  { label: 'A+', minimum: 90, maximum: 100 }, { label: 'A', minimum: 75, maximum: 90 },
  { label: 'B', minimum: 60, maximum: 75 }, { label: 'C', minimum: 45, maximum: 60 },
  { label: 'D', minimum: 0, maximum: 45 },
];

interface ExamState {
  exams: Map<string, Exam>;
  schemes: Map<string, GradingScheme>;
  marks: Map<string, Mark>;
  cards: Map<string, ReportCard>;
}

@Injectable()
export class MockExamsApi implements ExamsApi {
  private readonly session = inject(SESSION_API);
  private readonly bridge = inject(MockSchoolBridge, { optional: true });
  private readonly states = new Map<string, ExamState>();

  async setup(): Promise<ExamSetup> {
    const actor = await this.actor();
    return structuredClone({
      years: [{ id: currentYear, name: '2026–27' }, { id: priorYear, name: '2025–26' }],
      sections: this.sections(actor), subjects: this.subjects(actor),
      children: actor.role === 'parent' && actor.school_id === tenant ? children : [],
    });
  }

  async list(page: number, pageSize: number): Promise<Page<Exam>> {
    const actor = await this.actor();
    this.requireStaff(actor);
    return paginate([...this.state(actor).exams.values()].map(exam => ({ ...exam })), page, pageSize);
  }

  async saveExam(input: Pick<Exam, 'name' | 'yearId' | 'status'>, id?: string): Promise<Exam> {
    const actor = await this.actor();
    this.requireAdmin(actor);
    const state = this.state(actor);
    const existing = id ? state.exams.get(id) : undefined;
    const name = input.name.trim();
    if (id && !existing) throw new Error('Exam not found.');
    if (existing?.status === 'published' || input.status === 'published') throw new Error('Use report card publication to publish an exam.');
    if (existing && existing.yearId !== input.yearId && [...state.marks.keys()].some(key => key.startsWith(existing.id + '/'))) {
      throw new Error('An exam with saved marks cannot change academic year.');
    }
    if (!name || name.length > 80 || ![currentYear, priorYear].includes(input.yearId) ||
      !['draft', 'open', 'closed'].includes(input.status)) throw new Error('Choose a name, academic year and valid exam status.');
    if ([...state.exams.values()].some(exam => exam.id !== id && exam.yearId === input.yearId && exam.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('An exam with this name already exists in this year.');
    }
    const exam = { ...input, name, id: id ?? crypto.randomUUID(), school_id: actor.school_id };
    state.exams.set(exam.id, exam);
    return { ...exam };
  }

  async schemes(page: number, pageSize: number): Promise<Page<GradingScheme>> {
    const actor = await this.actor();
    this.requireAdmin(actor);
    return paginate(structuredClone([...this.state(actor).schemes.values()]), page, pageSize);
  }

  async saveScheme(name: string, bands: readonly GradeBand[], id?: string): Promise<GradingScheme> {
    const actor = await this.actor();
    this.requireAdmin(actor);
    const state = this.state(actor);
    const label = name.trim();
    if (id && !state.schemes.has(id)) throw new Error('Grading scheme not found.');
    if (!label || [...state.schemes.values()].some(scheme => scheme.id !== id && scheme.name.toLowerCase() === label.toLowerCase())) {
      throw new Error('Enter a unique grading scheme name.');
    }
    const ordered = bands.map(band => ({ ...band, label: band.label.trim() })).sort((a, b) => a.minimum - b.minimum);
    if (!ordered.length || ordered[0].minimum !== 0 || ordered.at(-1)?.maximum !== 100 ||
      new Set(ordered.map(band => band.label.toUpperCase())).size !== ordered.length ||
      ordered.some((band, index) => !band.label || !Number.isFinite(band.minimum) || !Number.isFinite(band.maximum) ||
        band.minimum >= band.maximum || (index > 0 && ordered[index - 1].maximum !== band.minimum))) {
      throw new Error('Use unique grades and contiguous percentage ranges from 0 to 100.');
    }
    const scheme = { id: id ?? crypto.randomUUID(), school_id: actor.school_id, name: label, bands: ordered };
    state.schemes.set(scheme.id, scheme);
    return structuredClone(scheme);
  }

  async marks(examId: string, sectionId: string, subjectId: string, page: number, pageSize: number): Promise<Page<MarkRow>> {
    const actor = await this.actor();
    const state = this.state(actor);
    this.requireExamScope(actor, state, examId, sectionId, subjectId);
    const rows = this.roster(sectionId).map(student => {
      const key = this.key(examId, student.id, subjectId);
      const existing = state.marks.get(key);
      return { studentId: student.id, subjectId, score: null, maximum: 100, absent: false, ...existing,
        id: key, school_id: actor.school_id, examId, studentName: student.name };
    });
    return paginate(rows, page, pageSize);
  }

  async saveMarks(examId: string, sectionId: string, entries: readonly Mark[]): Promise<void> {
    const actor = await this.actor();
    const state = this.state(actor);
    if (!entries.length || state.exams.get(examId)?.status !== 'open') throw new Error('Choose an exam open for marks entry.');
    const roster = new Set(this.roster(sectionId).map(student => student.id));
    if ([...roster].some(studentId => state.cards.has(examId + '/' + studentId))) throw new Error('Marks are locked after this section is published.');
    const keys = new Set<string>();
    for (const entry of entries) {
      this.requireExamScope(actor, state, examId, sectionId, entry.subjectId);
      const key = this.key(examId, entry.studentId, entry.subjectId);
      if (keys.has(key) || !roster.has(entry.studentId)) throw new Error('Use an assigned student and subject only once per save.');
      if (!Number.isFinite(entry.maximum) || entry.maximum <= 0 || (entry.absent ? entry.score !== null :
        entry.score === null || !Number.isFinite(entry.score) || entry.score < 0 || entry.score > entry.maximum)) {
        throw new Error('Enter a valid score within its maximum, or mark the student absent.');
      }
      keys.add(key);
    }
    for (const entry of entries) state.marks.set(this.key(examId, entry.studentId, entry.subjectId), { ...entry });
  }

  async cards(query: { page: number; pageSize: number; studentId?: string }): Promise<Page<ReportCard>> {
    const actor = await this.actor();
    const rows = this.visibleCards(actor).filter(card => !query.studentId || card.studentId === query.studentId);
    return paginate(structuredClone(rows), query.page, query.pageSize);
  }

  async card(id: string): Promise<ReportCard | null> {
    const actor = await this.actor();
    return structuredClone(this.visibleCards(actor).find(card => card.id === id) ?? null);
  }

  async publish(examId: string, sectionId: string, schemeId: string): Promise<void> {
    const actor = await this.actor();
    this.requireAdmin(actor);
    const state = this.state(actor);
    const exam = state.exams.get(examId);
    const scheme = state.schemes.get(schemeId);
    const section = this.sections(actor).find(item => item.id === sectionId);
    if (!exam || !scheme || !section || !['open', 'closed', 'published'].includes(exam.status)) {
      throw new Error('Select an open, closed or published exam, a section and a grading scheme.');
    }
    const roster = this.roster(sectionId);
    const submitted = roster.map(student => ({
      student, results: subjects.map(subject => state.marks.get(this.key(examId, student.id, subject.id))),
    }));
    if (!submitted.length || submitted.some(item => item.results.some(mark => !mark))) {
      throw new Error('Save a mark or absence for each required student and subject before publishing.');
    }
    for (const item of submitted) {
      const key = examId + '/' + item.student.id;
      if (state.cards.has(key)) continue;
      const results = item.results.filter((mark): mark is Mark => !!mark);
      state.cards.set(key, this.makeCard(actor.school_id, actor.schoolName, exam, item.student, results, scheme.bands));
    }
    if (demoRoster.every(student => state.cards.has(examId + '/' + student.id))) {
      state.exams.set(examId, { ...exam, status: 'published' });
    }
  }

  private state(actor: Session): ExamState {
    const existing = this.states.get(actor.school_id);
    if (existing) return existing;
    const state: ExamState = { exams: new Map(), schemes: new Map(), marks: new Map(), cards: new Map() };
    if (actor.school_id === tenant) {
      const demo: Exam = { id: demoExamId, school_id: tenant, name: 'Term II Assessment', yearId: currentYear, status: 'open' };
      const previous: Exam = { id: previousExamId, school_id: tenant, name: 'Term I Assessment', yearId: currentYear, status: 'published' };
      state.exams.set(demo.id, demo);
      state.exams.set(previous.id, previous);
      const standard = { id: fixtureId(9, 1), school_id: tenant, name: 'Standard grading', bands: baseBands };
      state.schemes.set(standard.id, standard);
      for (const [index, student] of children.entries()) {
        const results = subjects.map((subject, offset) => ({ studentId: student.id, subjectId: subject.id, score: 89 + index - offset * 6, maximum: 100, absent: false }));
        state.cards.set(previous.id + '/' + student.id, this.makeCard(tenant, actor.schoolName, previous, student, results, baseBands, '2026-10-29T09:00:00Z'));
      }
    }
    this.states.set(actor.school_id, state);
    return state;
  }

  private makeCard(schoolId: string, schoolName: string, exam: Exam, student: ExamStudent, marks: readonly Mark[], bands: readonly GradeBand[], publishedAt = new Date().toISOString()): ReportCard {
    const possible = marks.reduce((sum, mark) => sum + mark.maximum, 0);
    const achieved = marks.reduce((sum, mark) => sum + (mark.score ?? 0), 0);
    const percentage = achieved / possible * 100;
    const grade = marks.every(mark => mark.absent) ? 'Absent' : bands.find(band => percentage >= band.minimum && (percentage < band.maximum || band.maximum === 100))?.label ?? '—';
    return {
      id: crypto.randomUUID(), school_id: schoolId, schoolName, studentId: student.id, studentName: student.name,
      sectionName: demoSections.find(section => section.id === student.sectionId)?.name ?? 'Section', examId: exam.id,
      examName: exam.name, publishedAt, grade, results: marks.map(mark => ({ ...mark, subjectName: subjects.find(subject => subject.id === mark.subjectId)?.name ?? 'Subject' })),
    };
  }

  private visibleCards(actor: Session): ReportCard[] {
    const allowed = actor.role === 'parent' ? children : actor.role === 'teacher' ? this.roster(teacherClass) : demoRoster;
    return [...this.state(actor).cards.values()]
      .filter(card => allowed.some(student => student.id === card.studentId))
      .map(card => ({ ...card, schoolName: actor.schoolName }));
  }
  private sections(actor: Session): readonly ExamSection[] {
    const synced = this.bridge?.getAcademics(actor.school_id);
    if ((actor.school_id !== tenant && !synced) || actor.role === 'parent') return [];
    const mergedMap = new Map<string, ExamSection>(
      actor.school_id === tenant ? demoSections.map(section => [section.id, section]) : [],
    );
    if (synced) {
      for (const section of synced.sections) {
        if (!mergedMap.has(section.id)) mergedMap.set(section.id, { id: section.id, name: section.label });
      }
    }
    const merged = [...mergedMap.values()];
    if (actor.role === 'teacher') {
      const assigned = new Set<string>(actor.school_id === tenant ? [teacherClass] : []);
      for (const row of synced?.assignments ?? []) {
        if (row.teacherId === '00000000-0000-4000-8007-000000000001') assigned.add(row.sectionId);
      }
      return merged.filter(section => assigned.has(section.id));
    }
    return merged;
  }
  private subjects(actor: Session): readonly ExamSubject[] {
    const synced = this.bridge?.getAcademics(actor.school_id);
    if ((actor.school_id !== tenant && !synced) || actor.role === 'parent') return [];
    const mergedMap = new Map<string, ExamSubject>(
      actor.school_id === tenant ? subjects.map(subject => [subject.id, subject]) : [],
    );
    if (synced) {
      for (const subject of synced.subjects) {
        mergedMap.set(subject.id, { id: subject.id, name: subject.name });
      }
    }
    const merged = [...mergedMap.values()];
    if (actor.role === 'teacher') {
      const assigned = new Set<string>(actor.school_id === tenant ? [subjects[0].id] : []);
      for (const row of synced?.assignments ?? []) {
        if (row.teacherId === '00000000-0000-4000-8007-000000000001') assigned.add(row.subjectId);
      }
      return merged.filter(subject => assigned.has(subject.id));
    }
    return merged;
  }
  private roster(sectionId: string): ExamStudent[] { return demoRoster.filter(student => student.sectionId === sectionId); }
  private key(examId: string, studentId: string, subjectId: string): string { return [examId, studentId, subjectId].join('/'); }
  private requireExamScope(actor: Session, state: ExamState, examId: string, sectionId: string, subjectId: string): void {
    this.requireStaff(actor);
    if (!state.exams.has(examId) || !this.sections(actor).some(section => section.id === sectionId) || !this.subjects(actor).some(subject => subject.id === subjectId)) {
      throw new Error('You cannot access these exam marks.');
    }
  }
  private requireStaff(actor: Session): void {
    if (actor.role !== 'admin' && actor.role !== 'teacher') throw new Error('Only staff can access exam setup and marks.');
  }
  private requireAdmin(actor: Session): void {
    if (actor.role !== 'admin') throw new Error('Only an admin can change exam setup or publish report cards.');
  }
  private async actor(): Promise<Session> {
    const actor = this.session.current();
    await new Promise(resolve => setTimeout(resolve, 80));
    if (!actor || actor !== this.session.current() || actor.role === 'accountant') throw new Error('Your account cannot access exams.');
    return actor;
  }
}
