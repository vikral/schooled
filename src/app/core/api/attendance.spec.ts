import { TestBed } from '@angular/core/testing';
import { MockAttendanceApi, schoolToday } from './attendance';
import { MockSessionApi, SESSION_API } from './session';
import type { Role } from './session';

describe('MockAttendanceApi', () => {
  const query = { date: schoolToday(), page: 1, pageSize: 1 };
  const session = () => TestBed.inject(SESSION_API);
  const login = (role: Role, schoolCode = 'dps') =>
    session().login({ schoolCode, email: role + '@schooled.test', password: 'SchoolDemo2026' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MockAttendanceApi, { provide: SESSION_API, useClass: MockSessionApi }],
    });
  });

  it('submits the whole assigned roster, retries without duplicating alerts, and reports corrections', async () => {
    const api = TestBed.inject(MockAttendanceApi);
    await login('teacher');
    const [section] = await api.sections();
    const roster = await api.roster(section.id, query.date);
    const marks = roster.map(({ id }, index) => ({ studentId: id, status: index ? 'present' as const : 'absent' as const }));
    const first = await api.mark({ sectionId: section.id, date: query.date, marks });
    const second = await api.mark({ sectionId: section.id, date: query.date, marks });
    expect(second).toEqual(first);

    await login('admin');
    expect((await api.alerts(query)).pagination.total).toBe(1);
    expect((await api.reports(query)).items[0]).toMatchObject({ presentCount: roster.length - 1, absentCount: 1 });

    await login('teacher');
    await api.mark({ sectionId: section.id, date: query.date, marks: marks.map(mark => ({ ...mark, status: 'present' })) });
    await login('admin');
    expect((await api.alerts(query)).items[0].status).toBe('withdrawn');
  });

  it('rejects future dates and incomplete submissions and restricts teacher sections and parent records', async () => {
    const api = TestBed.inject(MockAttendanceApi);
    await login('teacher');
    const [section] = await api.sections();
    await expect(api.roster(section.id, '2099-01-01')).rejects.toThrow('no later than today');
    await expect(api.mark({ date: query.date, sectionId: section.id, marks: [] })).rejects.toThrow('every student');
    const roster = await api.roster(section.id, query.date);
    await login('parent');
    expect(await api.linkedStudents()).toHaveLength(2);
    expect((await api.list({ page: 1, pageSize: 10, studentId: roster[0].id })).items).toHaveLength(0);
    expect((await api.list({ page: 1, pageSize: 10 })).items).toHaveLength(2);
    await expect(api.roster(section.id, query.date)).rejects.toThrow('cannot mark');
    await login('admin', 'demo');
    expect((await api.list({ page: 1, pageSize: 10 })).items).toHaveLength(0);
  });
});
