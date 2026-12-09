import { TestBed } from '@angular/core/testing';
import { ACADEMICS_API, MockAcademicsApi } from './academics';
import { ATTENDANCE_API, MockAttendanceApi } from './attendance';
import { DASHBOARD_API, MockDashboardApi } from './dashboard';
import { EXAMS_API, MockExamsApi } from './exams';
import { FEES_API, MockFeesApi } from './fees';
import { MockSessionApi, SESSION_API } from './session';
import { MockSettingsApi, SETTINGS_API } from './settings';
import { MockStudentApi, STUDENT_API } from './students';
import { MockTimetableApi, TIMETABLE_API } from './timetable';

describe('Cross-module school state connections', () => {
  const login = (email: string) =>
    TestBed.inject(SESSION_API).login({ schoolCode: 'dps', email, password: 'SchoolDemo2026' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: SESSION_API, useClass: MockSessionApi },
        { provide: STUDENT_API, useClass: MockStudentApi },
        { provide: FEES_API, useClass: MockFeesApi },
        { provide: DASHBOARD_API, useClass: MockDashboardApi },
        { provide: ACADEMICS_API, useClass: MockAcademicsApi },
        { provide: TIMETABLE_API, useClass: MockTimetableApi },
        { provide: EXAMS_API, useClass: MockExamsApi },
        { provide: ATTENDANCE_API, useClass: MockAttendanceApi },
        { provide: SETTINGS_API, useClass: MockSettingsApi },
      ],
    });
  });

  it('syncs enrolled students, allocations, and guardian updates into fees and dashboard', async () => {
    await login('admin@schooled.test');
    const students = TestBed.inject(STUDENT_API);
    const fees = TestBed.inject(FEES_API);
    const dashboard = TestBed.inject(DASHBOARD_API);

    await students.createEnquiry({ name: 'Asha Rao', guardianName: 'Sunita Rao', phone: '9876543210' });
    const admission = (await students.listAdmissions(1)).items[0];
    await students.advanceAdmission(admission.id, 'enquiry');
    await students.advanceAdmission(admission.id, 'application');
    const enrolled = await students.enroll(admission.id, 'DPS-0301', 1, 2);

    const feeMatches = await fees.students('DPS-0301', 1);
    expect(feeMatches.items).toHaveLength(1);
    expect(feeMatches.items[0]).toMatchObject({
      id: enrolled.id,
      name: 'Asha Rao',
      classLabel: '1-B',
      guardian: 'Sunita Rao',
    });

    await students.allocate(enrolled.id, 3, 1);
    await students.setGuardian(enrolled.id, { name: 'Ramesh Rao', relationship: 'Father', phone: '9876543219' });
    const updatedFeeMatch = (await fees.students('DPS-0301', 1)).items[0];
    expect(updatedFeeMatch).toMatchObject({ classLabel: '3-A', guardian: 'Ramesh Rao' });

    const overview = await dashboard.read('2026–27');
    expect(overview?.enrolled).toBe(301);
  });

  it('syncs academics subjects, sections, and teacher assignments into timetable, exams, and attendance', async () => {
    await login('admin@schooled.test');
    const academics = TestBed.inject(ACADEMICS_API);
    const settings = TestBed.inject(SETTINGS_API);
    const timetable = TestBed.inject(TIMETABLE_API);
    const exams = TestBed.inject(EXAMS_API);
    const attendance = TestBed.inject(ATTENDANCE_API);

    await settings.saveUser({
      id: '',
      name: 'Meera Nair',
      email: 'meera.nair@schooled.test',
      role: 'teacher',
      status: 'active',
    });
    const subject = await academics.save('subjects', { name: 'Computer Science', code: 'CSC' });
    const choices = await academics.choices();
    expect(choices.teachers.some(t => t.label === 'Meera Nair')).toBe(true);

    const section1A = choices.sections.find(s => s.label === 'Class 1-A')!;
    const priya = choices.teachers.find(t => t.label === 'Priya Menon')!;
    await academics.save('assignments', {
      teacherId: priya.id,
      subjectId: subject.id,
      sectionId: section1A.id,
      yearId: choices.years[0].id,
    });

    const ttChoices = await timetable.choices();
    expect(ttChoices.subjects.some(s => s.id === subject.id)).toBe(true);
    expect(ttChoices.teachers.some(t => t.label === 'Meera Nair')).toBe(true);

    await login('teacher@schooled.test');
    const examSetup = await exams.setup();
    expect(examSetup.subjects.some(s => s.id === subject.id)).toBe(true);
    expect(examSetup.sections.some(s => s.id === section1A.id)).toBe(true);
    const attendanceSections = await attendance.sections();
    expect(attendanceSections.some(s => s.id === section1A.id)).toBe(true);
  });
});
