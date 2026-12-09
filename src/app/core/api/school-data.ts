import { Injectable } from '@angular/core';

export interface SyncedStudent {
  id: string;
  school_id: string;
  name: string;
  admissionNumber: string;
  classLabel: string;
  guardian: string;
  admissionDate: string;
}

export interface SyncedTeacher {
  id: string;
  label: string;
}

export interface SyncedSection {
  id: string;
  label: string;
  yearId?: string;
}

export interface SyncedSubject {
  id: string;
  name: string;
  code: string;
}

export interface SyncedAssignment {
  teacherId: string;
  subjectId: string;
  sectionId: string;
  yearId: string;
}

export interface SyncedAcademics {
  sections: readonly SyncedSection[];
  subjects: readonly SyncedSubject[];
  assignments: readonly SyncedAssignment[];
}

/**
 * Coordinates in-memory mutations across mock domain adapters when multiple
 * modules run in the same injector, while remaining optional for isolated unit tests.
 */
@Injectable({ providedIn: 'root' })
export class MockSchoolBridge {
  private readonly addedStudents = new Map<string, SyncedStudent[]>();
  private readonly classOverrides = new Map<string, string>();
  private readonly guardianOverrides = new Map<string, string>();
  private readonly staffTeachers = new Map<string, SyncedTeacher[]>();
  private readonly academics = new Map<string, SyncedAcademics>();

  addStudents(schoolId: string, rows: readonly SyncedStudent[]): void {
    const existing = this.addedStudents.get(schoolId) ?? [];
    const seen = new Set(existing.map(row => row.id));
    const additions = rows.filter(row => !seen.has(row.id));
    if (additions.length) {
      this.addedStudents.set(schoolId, [...existing, ...additions]);
    }
  }

  getAddedStudents(schoolId: string): readonly SyncedStudent[] {
    return this.addedStudents.get(schoolId) ?? [];
  }

  setStudentClass(schoolId: string, studentId: string, classLabel: string): void {
    this.classOverrides.set(`${schoolId}/${studentId}`, classLabel);
  }

  getStudentClass(schoolId: string, studentId: string): string | undefined {
    return this.classOverrides.get(`${schoolId}/${studentId}`);
  }

  setStudentGuardian(schoolId: string, studentId: string, guardianName: string): void {
    this.guardianOverrides.set(`${schoolId}/${studentId}`, guardianName);
  }

  getStudentGuardian(schoolId: string, studentId: string): string | undefined {
    return this.guardianOverrides.get(`${schoolId}/${studentId}`);
  }

  setStaffTeachers(schoolId: string, teachers: readonly SyncedTeacher[]): void {
    this.staffTeachers.set(schoolId, [...teachers]);
  }

  getStaffTeachers(schoolId: string): readonly SyncedTeacher[] {
    return this.staffTeachers.get(schoolId) ?? [];
  }

  setAcademics(schoolId: string, snapshot: SyncedAcademics): void {
    this.academics.set(schoolId, snapshot);
  }

  getAcademics(schoolId: string): SyncedAcademics | undefined {
    return this.academics.get(schoolId);
  }
}
