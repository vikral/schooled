import { TestBed } from '@angular/core/testing';
import { MockAcademicsApi } from './academics';
import { MockSessionApi, SESSION_API } from './session';

describe('MockAcademicsApi', () => {
  let mockSession: MockSessionApi;
  let api: MockAcademicsApi;
  const credentials = { schoolCode: 'dps', email: 'admin@schooled.test', password: 'SchoolDemo2026' };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [MockAcademicsApi, MockSessionApi, { provide: SESSION_API, useExisting: MockSessionApi }],
    });
    mockSession = TestBed.inject(MockSessionApi);
    api = TestBed.inject(MockAcademicsApi);
    await mockSession.login(credentials);
  });

  it('paginates classes and saves a teacher assignment for a valid section and year', async () => {
    const first = await api.list('classes', 1, '');
    expect(first.pagination.total).toBe(12);
    expect(first.items).toHaveLength(10);
    const { years, sections, teachers, subjects } = await api.choices();
    const assignment = await api.save('assignments', {
      teacherId: teachers[0].id, yearId: years[0].id, sectionId: sections[0].id, subjectId: subjects[0].id,
    });
    expect(await api.get('assignments', assignment.id)).toEqual(assignment);
    await expect(api.save('assignments', {
      teacherId: 'outside-school', yearId: years[0].id, sectionId: sections[0].id, subjectId: subjects[1].id,
    })).rejects.toThrow('selected school year');
  });

  it('protects active years and prevents stale edits', async () => {
    const { items: [active] } = await api.list('years', 1, '');
    await expect(api.save('years', { ...active, active: false }, active)).rejects.toThrow('has classes');
    const next = await api.save('years', { name: '2027–28', startDate: '2027-04-01', endDate: '2028-03-31', active: true });
    const { items } = await api.list('years', 1, '');
    expect(items.filter(year => year.active)).toEqual([next]);
    expect(await api.get('years', active.id)).toMatchObject({ active: false, version: active.version + 1 });
    const subject = await api.save('subjects', { name: 'Hindi', code: 'HIN' });
    await api.save('subjects', { name: 'Hindi literature', code: 'HIN' }, subject);
    await expect(api.save('subjects', { name: 'Hindi', code: 'HIN' }, subject)).rejects.toThrow('changed');
  });

  it('isolates school records and denies non-admin roles', async () => {
    const { items: [row] } = await api.list('classes', 1, '');
    await mockSession.login({ ...credentials, schoolCode: 'demo' });
    expect(await api.get('classes', row.id)).toBeNull();
    await mockSession.login({ ...credentials, email: 'teacher@schooled.test' });
    await expect(api.list('classes', 1, '')).rejects.toThrow('access expired');
  });
});
