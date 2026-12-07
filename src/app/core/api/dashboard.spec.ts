import { TestBed } from '@angular/core/testing';
import { MockDashboardApi } from './dashboard';
import { ATTENDANCE_API, MockAttendanceApi, schoolToday } from './attendance';
import { FEES_API, MockFeesApi } from './fees';
import { MockSessionApi, SESSION_API } from './session';
import { MockStudentApi, STUDENT_API } from './students';

describe('MockDashboardApi', () => {
  const login = (role: 'admin' | 'accountant' | 'teacher' | 'parent', schoolCode = 'dps') =>
    TestBed.inject(SESSION_API).login({ schoolCode, email: role + '@schooled.test', password: 'SchoolDemo2026' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        MockDashboardApi,
        { provide: SESSION_API, useClass: MockSessionApi },
        { provide: STUDENT_API, useClass: MockStudentApi },
        { provide: FEES_API, useClass: MockFeesApi },
        { provide: ATTENDANCE_API, useClass: MockAttendanceApi },
      ],
    });
  });

  it('aggregates the active school directory, fees, and attendance records', async () => {
    const dashboard = TestBed.inject(MockDashboardApi);
    await login('admin');
    const result = await dashboard.read('2026–27');
    expect(result?.enrolled).toBe(300);
    expect(result?.school_id).toBe('3196776c-c975-405f-a221-29de31943cd8');
    expect(result?.outstandingPaise).toBe(schoolToday() > '2026-11-30' ? 31_450_000 : 31_200_000);
    expect(result?.pendingStudents).toBe(25);
    expect(result?.recentPayments).toHaveLength(2);
    expect(result?.recentPayments[0]).toMatchObject({
      student: 'Kabir Singh', className: '1-A', note: expect.stringContaining('R-20817'),
    });
    expect(result?.attendanceRate).toBeNull();
  });

  it('returns an empty dashboard for another school without leaking tenant records', async () => {
    const dashboard = TestBed.inject(MockDashboardApi);
    await login('admin', 'demo');
    const result = await dashboard.read('2026–27');
    expect(result?.enrolled).toBe(0);
    expect(result?.recentPayments).toEqual([]);
    expect(result?.school_id).toBe('b7bcd69e-0c42-418a-a295-963b7780a8a8');
  });

  it('rejects dashboard access for non-administrator roles', async () => {
    const dashboard = TestBed.inject(MockDashboardApi);
    await login('teacher');
    await expect(dashboard.read('2026–27')).rejects.toThrow('Dashboard access expired.');
  });
});
