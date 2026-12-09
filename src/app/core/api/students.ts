import { Injectable, InjectionToken, inject } from '@angular/core';
import { paginate } from './pagination';
import type { Page } from './pagination';
import { MockSchoolBridge } from './school-data';
import { SESSION_API } from './session';

export interface Student {
  id: string;
  school_id: string;
  name: string;
  admissionNumber: string;
  classId: string;
  sectionId: string;
  status: 'active' | 'withdrawn' | 'graduated';
}

export interface StudentQuery {
  page: number;
  pageSize: number;
  q: string;
  grade?: number;
}

export interface StudentApi {
  list(query: StudentQuery): Promise<Page<Student>>;
  get(id: string): Promise<Student | null>;
  listAdmissions(page: number): Promise<Page<Admission>>;
  createEnquiry(input: Enquiry): Promise<void>;
  advanceAdmission(id: string, expected: AdmissionStatus): Promise<void>;
  enroll(id: string, admissionNumber: string, grade: number, section: number): Promise<Student>;
  previewImport(records: readonly ImportRecord[]): Promise<ImportPreview>;
  commitImport(id: string): Promise<number>;
  profile(id: string): Promise<StudentDetails | null>;
  setGuardian(id: string, guardian: Guardian): Promise<void>;
  allocate(id: string, grade: number, section: number): Promise<void>;
  setPhoto(id: string, file: File): Promise<void>;
  addDocument(id: string, file: File): Promise<void>;
}

export interface Guardian { name: string; relationship: string; phone: string }
export interface StudentDocument { id: string; filename: string; mimeType: string }
export interface StudentDetails {
  student: Student;
  guardian?: Guardian;
  fatherName: string;
  bloodGroup: string;
  dateOfBirth: string;
  address: string;
  phone: string;
  photoUrl?: string;
  documents: readonly StudentDocument[];
}

export interface ImportRecord { row: number; name: string; admissionNumber: string; grade: string; section: string }
export interface ImportIssue { row: number; detail: string }
export interface ImportPreview { id: string; valid: readonly ImportRecord[]; errors: readonly ImportIssue[] }

export interface Enquiry { name: string; guardianName: string; phone: string }
export type AdmissionStatus = 'enquiry' | 'application' | 'approved' | 'enrolled';
export interface Admission extends Enquiry { id: string; status: AdmissionStatus }

export const STUDENT_API = new InjectionToken<StudentApi>('Student API');
const givenNames = ['Kabir', 'Diya', 'Ishaan', 'Ananya', 'Saanvi', 'Vihaan', 'Aarav', 'Meera', 'Aditi', 'Reyansh', 'Nitya', 'Arjun', 'Myra', 'Dhruv', 'Ira', 'Rohan', 'Tara', 'Aditya', 'Avni', 'Nikhil', 'Riya', 'Kavya', 'Veer', 'Sai', 'Neha'];
const surnames = ['Singh', 'Patel', 'Rao', 'Sharma', 'Menon', 'Gupta', 'Iyer', 'Verma', 'Das', 'Shah', 'Nair', 'Reddy'];
const uuid = (prefix: number, index: number) => `00000000-0000-4000-800${prefix}-${String(index).padStart(12, '0')}`;
export const classLabel = (id: string) => Number(id.slice(-12));
export const sectionLabel = (id: string) => ['A', 'B', 'C'][(Number(id.slice(-12)) - 1) % 3] ?? '—';

export function roster(schoolId: string): Student[] {
  return Array.from({ length: 300 }, (_, index) => {
    const grade = Math.floor(index / 25) + 1;
    const section = (index % 25) % 3 + 1;
    return {
      id: uuid(1, index + 1),
      school_id: schoolId,
      name: `${givenNames[index % 25]} ${surnames[(index % 25 + grade - 1) % 12]}`,
      admissionNumber: `DPS-${String(index + 1).padStart(4, '0')}`,
      classId: uuid(2, grade),
      sectionId: uuid(3, (grade - 1) * 3 + section),
      status: 'active',
    };
  });
}

@Injectable()
export class MockStudentApi implements StudentApi {
  private readonly session = inject(SESSION_API);
  private readonly bridge = inject(MockSchoolBridge, { optional: true });
  private readonly additions = new Map<string, Student[]>();
  private readonly admissions = new Map<string, Admission[]>();
  private readonly previews = new Map<string, { school: string; preview: ImportPreview }>();
  private readonly guardians = new Map<string, Guardian>();
  private readonly documents = new Map<string, StudentDocument[]>();
  private readonly allocations = new Map<string, { classId: string; sectionId: string }>();
  private readonly photos = new Map<string, string>();

  async list(query: StudentQuery): Promise<Page<Student>> {
    const students = await this.scopedRoster();
    const term = query.q.trim().toLowerCase();
    return paginate(students.filter(student =>
      (!query.grade || classLabel(student.classId) === query.grade) &&
      `${student.name} ${student.admissionNumber}`.toLowerCase().includes(term),
    ), query.page, query.pageSize);
  }

  async get(id: string): Promise<Student | null> {
    return (await this.scopedRoster()).find(student => student.id === id) ?? null;
  }

  async profile(id: string): Promise<StudentDetails | null> {
    const school = await this.school();
    const student = this.rosterFor(school).find(row => row.id === id);
    if (!student) return null;
    const key = school + '/' + id;
    const guardian = this.guardians.get(key);
    const recordNumber = Number(id.slice(-12));
    const surname = student.name.split(' ').slice(-1)[0];
    return structuredClone({
      student,
      guardian,
      fatherName: guardian?.relationship.toLowerCase() === 'father' ? guardian.name : `Rajesh ${surname}`,
      bloodGroup: ['A+', 'B+', 'O+', 'AB+', 'A−', 'B−'][recordNumber % 6],
      dateOfBirth: `${2012 + Math.floor((recordNumber - 1) % 12 / 3)}-${String((recordNumber % 12) + 1).padStart(2, '0')}-${String((recordNumber % 27) + 1).padStart(2, '0')}`,
      address: 'School record · Delhi',
      phone: guardian?.phone ?? 'Not recorded',
      photoUrl: this.photos.get(key),
      documents: this.documents.get(key) ?? [],
    });
  }

  async setGuardian(id: string, guardian: Guardian): Promise<void> {
    const key = await this.studentKey(id);
    if (!guardian.name.trim() || !guardian.relationship.trim() || !/^[6-9]\d{9}$/.test(guardian.phone)) {
      throw new Error('Enter the guardian name, relationship and a valid Indian mobile number.');
    }
    const saved = { ...guardian, name: guardian.name.trim(), relationship: guardian.relationship.trim() };
    this.guardians.set(key, saved);
    const [schoolId] = key.split('/');
    this.bridge?.setStudentGuardian(schoolId, id, saved.name);
  }

  async allocate(id: string, grade: number, section: number): Promise<void> {
    const key = await this.studentKey(id);
    if (!Number.isInteger(grade) || grade < 1 || grade > 12 || !Number.isInteger(section) || section < 1 || section > 3) {
      throw new Error('Select a valid class and section.');
    }
    this.allocations.set(key, { classId: uuid(2, grade), sectionId: uuid(3, (grade - 1) * 3 + section) });
    const [schoolId] = key.split('/');
    this.bridge?.setStudentClass(schoolId, id, `${grade}-${'ABC'[section - 1]}`);
  }

  async addDocument(id: string, file: File): Promise<void> {
    const key = await this.studentKey(id);
    if (!file.size || file.size > 5_000_000 || !['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
      throw new Error('Choose a PDF, JPEG or PNG under 5 MB.');
    }
    const documents = this.documents.get(key) ?? [];
    if (documents.some(document => document.filename === file.name)) throw new Error('A document with that filename already exists.');
    this.documents.set(key, [...documents, { id: crypto.randomUUID(), filename: file.name, mimeType: file.type }]);
  }

  async setPhoto(id: string, file: File): Promise<void> {
    const key = await this.studentKey(id);
    if (!file.size || file.size > 5_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Choose a JPEG, PNG or WebP photo under 5 MB.');
    }
    const previous = this.photos.get(key);
    if (previous) URL.revokeObjectURL(previous);
    this.photos.set(key, URL.createObjectURL(file));
  }

  async listAdmissions(page: number): Promise<Page<Admission>> {
    return paginate(this.admissionRows(await this.school()).map(row => ({ ...row })), page, 10);
  }

  async createEnquiry(input: Enquiry): Promise<void> {
    const school = await this.school();
    if (!input.name.trim() || !input.guardianName.trim() || !/^[6-9]\d{9}$/.test(input.phone)) {
      throw new Error('Enter the student and guardian names and a valid Indian mobile number.');
    }
    this.admissionRows(school).unshift({ ...input, id: crypto.randomUUID(), status: 'enquiry' });
  }

  async advanceAdmission(id: string, expected: AdmissionStatus): Promise<void> {
    const admission = this.admissionRows(await this.school()).find(row => row.id === id);
    if (!admission || admission.status !== expected) throw new Error('This application has changed. Reload and try again.');
    if (expected === 'enquiry') admission.status = 'application';
    else if (expected === 'application') admission.status = 'approved';
    else throw new Error('This application cannot be advanced.');
  }

  async enroll(id: string, admissionNumber: string, grade: number, section: number): Promise<Student> {
    const school = await this.school();
    const admission = this.admissionRows(school).find(row => row.id === id);
    const number = admissionNumber.trim().toUpperCase();
    if (!admission || admission.status !== 'approved') throw new Error('Choose an approved application.');
    if (!number || !Number.isInteger(grade) || grade < 1 || grade > 12 || !Number.isInteger(section) || section < 1 || section > 3) {
      throw new Error('Enter an admission number and select a valid class and section.');
    }
    if (this.rosterFor(school).some(student => student.admissionNumber === number)) throw new Error('That admission number is already in use.');
    const student: Student = {
      id: crypto.randomUUID(), school_id: school, name: admission.name, admissionNumber: number,
      classId: uuid(2, grade), sectionId: uuid(3, (grade - 1) * 3 + section), status: 'active',
    };
    const guardian = { name: admission.guardianName.trim(), phone: admission.phone, relationship: 'Guardian' };
    this.additions.set(school, [...(this.additions.get(school) ?? []), student]);
    this.guardians.set(school + '/' + student.id, guardian);
    this.bridge?.addStudents(school, [{
      id: student.id,
      school_id: school,
      name: student.name,
      admissionNumber: student.admissionNumber,
      classLabel: `${grade}-${'ABC'[section - 1]}`,
      guardian: guardian.name,
      admissionDate: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()),
    }]);
    admission.status = 'enrolled';
    return { ...student };
  }

  private async scopedRoster(): Promise<Student[]> {
    return this.rosterFor(await this.school());
  }

  async previewImport(records: readonly ImportRecord[]): Promise<ImportPreview> {
    const school = await this.school();
    const ids = new Set(this.rosterFor(school).map(row => row.admissionNumber));
    const valid: ImportRecord[] = [];
    const errors: ImportIssue[] = [];
    for (const input of records) {
      const record = { ...input, name: input.name.trim(), admissionNumber: input.admissionNumber.trim().toUpperCase(), section: input.section.trim().toUpperCase() };
      let detail = '';
      if (!record.name || !record.admissionNumber) detail = 'Student name and admission number are required.';
      else if (!/^(?:[1-9]|1[0-2])$/.test(record.grade) || !/^[ABC]$/.test(record.section)) detail = 'Use Classes 1–12 and Sections A–C.';
      else if (ids.has(record.admissionNumber)) detail = 'Duplicate admission number.';
      if (detail) errors.push({ row: record.row, detail });
      else valid.push(record);
      if (record.admissionNumber) ids.add(record.admissionNumber);
    }
    const preview = { id: crypto.randomUUID(), valid, errors };
    this.previews.set(preview.id, { school, preview: structuredClone(preview) });
    return preview;
  }

  async commitImport(id: string): Promise<number> {
    const school = await this.school();
    const saved = this.previews.get(id);
    if (!saved || saved.school !== school || saved.preview.errors.length || !saved.preview.valid.length) {
      throw new Error('Create a new error-free import preview before committing.');
    }
    const existing = new Set(this.rosterFor(school).map(row => row.admissionNumber));
    if (saved.preview.valid.some(row => existing.has(row.admissionNumber))) throw new Error('The roster changed. Review a new preview before committing.');
    const rows: Student[] = saved.preview.valid.map(row => ({
      id: crypto.randomUUID(), school_id: school, name: row.name, admissionNumber: row.admissionNumber,
      classId: uuid(2, Number(row.grade)),
      sectionId: uuid(3, (Number(row.grade) - 1) * 3 + 'ABC'.indexOf(row.section) + 1), status: 'active',
    }));
    this.additions.set(school, [...(this.additions.get(school) ?? []), ...rows]);
    const admissionDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    this.bridge?.addStudents(school, saved.preview.valid.map((row, index) => ({
      id: rows[index].id,
      school_id: school,
      name: row.name,
      admissionNumber: row.admissionNumber,
      classLabel: `${row.grade}-${row.section}`,
      guardian: 'On school record',
      admissionDate,
    })));
    this.previews.delete(id);
    return rows.length;
  }

  private async school(): Promise<string> {
    const user = this.session.current();
    await new Promise(resolve => setTimeout(resolve, 140));
    if (!user || user.role !== 'admin' || this.session.current() !== user) {
      throw new Error('Student directory access expired.');
    }
    return user.school_id;
  }

  private rosterFor(school: string): Student[] {
    const isPrimary = school === '3196776c-c975-405f-a221-29de31943cd8';
    return [...(isPrimary ? roster(school) : []), ...(this.additions.get(school) ?? [])]
      .map(student => ({ ...student, ...this.allocations.get(school + '/' + student.id) }));
  }

  private async studentKey(id: string): Promise<string> {
    const school = await this.school();
    if (!this.rosterFor(school).some(row => row.id === id)) throw new Error('Student not found.');
    return school + '/' + id;
  }

  private admissionRows(school: string): Admission[] {
    const rows = this.admissions.get(school) ?? [];
    this.admissions.set(school, rows);
    return rows;
  }
}
