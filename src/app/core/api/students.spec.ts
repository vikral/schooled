import { TestBed } from '@angular/core/testing';
import { MockStudentApi } from './students';
import { MockSessionApi, SESSION_API } from './session';

describe('MockStudentApi', () => {
  it('paginates and filters the school roster and hides its profiles from another school', async () => {
    TestBed.configureTestingModule({
      providers: [MockStudentApi, { provide: SESSION_API, useClass: MockSessionApi }],
    });
    const api = TestBed.inject(MockStudentApi);
    const session = TestBed.inject(SESSION_API);
    const login = { email: 'admin@schooled.test', password: 'SchoolDemo2026' };
    await session.login({ ...login, schoolCode: 'dps' });
    const query = { page: 2, pageSize: 15, q: '', grade: 12 };
    const roster = await api.list(query);
    expect(roster.pagination.total).toBe(25);
    expect(roster.items).toHaveLength(10);
    const id = roster.items[0].id;
    expect(await api.get(id)).toEqual(roster.items[0]);
    await session.login({ ...login, schoolCode: 'demo' });
    expect(await api.get(id)).toBeNull();
  });

  it('provides student identity details for the ID card', async () => {
    TestBed.configureTestingModule({
      providers: [MockStudentApi, { provide: SESSION_API, useClass: MockSessionApi }],
    });
    const api = TestBed.inject(MockStudentApi);
    await TestBed.inject(SESSION_API).login({ schoolCode: 'dps', email: 'admin@schooled.test', password: 'SchoolDemo2026' });
    const student = (await api.list({ page: 1, pageSize: 15, q: '', grade: 8 })).items[0];
    const details = await api.profile(student.id);

    expect(details).toMatchObject({
      student: { id: student.id },
      fatherName: expect.any(String),
      bloodGroup: expect.any(String),
      dateOfBirth: expect.any(String),
      address: expect.any(String),
    });
  });

  it('enrolls an approved enquiry once and adds it to the directory', async () => {
    TestBed.configureTestingModule({
      providers: [MockStudentApi, { provide: SESSION_API, useClass: MockSessionApi }],
    });
    const api = TestBed.inject(MockStudentApi);
    await TestBed.inject(SESSION_API).login({ schoolCode: 'dps', email: 'admin@schooled.test', password: 'SchoolDemo2026' });
    await api.createEnquiry({ name: 'Asha Rao', guardianName: 'Sunita Rao', phone: '9876543210' });
    const id = (await api.listAdmissions(1)).items[0].id;
    await api.advanceAdmission(id, 'enquiry');
    await api.advanceAdmission(id, 'application');
    await expect(api.enroll(id, 'DPS-0001', 8, 3)).rejects.toThrow('already in use');
    const student = await api.enroll(id, 'DPS-0301', 8, 3);
    expect(await api.get(student.id)).toEqual(student);
    await expect(api.enroll(id, 'DPS-0302', 8, 3)).rejects.toThrow('approved application');
  });

  it('blocks duplicate rows and commits a clean preview only once', async () => {
    TestBed.configureTestingModule({
      providers: [MockStudentApi, { provide: SESSION_API, useClass: MockSessionApi }],
    });
    const api = TestBed.inject(MockStudentApi);
    await TestBed.inject(SESSION_API).login({ schoolCode: 'dps', email: 'admin@schooled.test', password: 'SchoolDemo2026' });
    const record = { row: 2, name: 'Neha Rao', admissionNumber: 'DPS-0302', grade: '8', section: 'C' };
    const duplicate = await api.previewImport([record, { ...record, row: 3 }]);
    expect(duplicate.errors[0].row).toBe(3);
    await expect(api.commitImport(duplicate.id)).rejects.toThrow('error-free');
    const clean = await api.previewImport([record]);
    expect(await api.commitImport(clean.id)).toBe(1);
    await expect(api.commitImport(clean.id)).rejects.toThrow('error-free');
    expect((await api.list({ page: 1, pageSize: 15, q: record.admissionNumber })).items[0].name).toBe(record.name);
  });
});
