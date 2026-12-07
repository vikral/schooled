import { TestBed } from '@angular/core/testing';
import { MockExamsApi } from './exams';
import { MockSessionApi, SESSION_API } from './session';
import type { Role } from './session';

describe('MockExamsApi', () => {
  const login = (role: Role, schoolCode = 'dps') =>
    TestBed.inject(SESSION_API).login({ schoolCode, email: role + '@schooled.test', password: 'SchoolDemo2026' });
  const page = { page: 1, pageSize: 10 };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MockExamsApi, { provide: SESSION_API, useClass: MockSessionApi }],
    });
  });

  it('protects teacher assignments, preserves a zero score and rejects scores outside the maximum', async () => {
    const api = TestBed.inject(MockExamsApi);
    await login('admin');
    const config = await api.setup();
    await login('teacher');
    const [exam] = (await api.list(1, 10)).items;
    const [section] = (await api.setup()).sections;
    const [subject] = (await api.setup()).subjects;
    const [student] = (await api.marks(exam.id, section.id, subject.id, 1, 10)).items;
    const mark = { studentId: student.studentId, subjectId: subject.id, score: 0, maximum: 100, absent: false };
    await expect(api.saveMarks(exam.id, section.id, [{ ...mark, score: 101 }])).rejects.toThrow('valid score');
    await expect(api.marks(exam.id, section.id, config.subjects[1].id, 1, 10)).rejects.toThrow('cannot access');
    await api.saveMarks(exam.id, section.id, [mark]);
    expect((await api.marks(exam.id, section.id, subject.id, 1, 10)).items[0]).toMatchObject({ score: 0, absent: false });
    await api.saveMarks(exam.id, section.id, [{ ...mark, score: null, absent: true }]);
    expect((await api.marks(exam.id, section.id, subject.id, 1, 10)).items[0]).toMatchObject({ score: null, absent: true });
  });

  it('publishes complete marks using contiguous bands and restricts results to linked parents and tenants', async () => {
    const api = TestBed.inject(MockExamsApi);
    await login('admin');
    const config = await api.setup();
    const section = config.sections.find(section => section.name === 'Class 1-A')!;
    const [exam] = (await api.list(1, 10)).items;
    await expect(api.saveScheme('Invalid', [
      { label: 'A', minimum: 50, maximum: 100 }, { label: 'B', minimum: 0, maximum: 51 },
    ])).rejects.toThrow('contiguous');
    const scheme = await api.saveScheme('Pass/fail', [
      { label: 'F', minimum: 0, maximum: 50 }, { label: 'P', minimum: 50, maximum: 100 },
    ]);
    await expect(api.publish(exam.id, section.id, scheme.id)).rejects.toThrow('each required');
    for (const subject of config.subjects) {
      const [row] = (await api.marks(exam.id, section.id, subject.id, 1, 10)).items;
      await api.saveMarks(exam.id, section.id, [{ studentId: row.studentId, subjectId: subject.id, absent: false, score: 50, maximum: 100 }]);
    }
    await api.publish(exam.id, section.id, scheme.id);
    await api.publish(exam.id, section.id, scheme.id);

    await login('parent');
    const [kabir, diya] = (await api.setup()).children;
    const kabirCards = await api.cards({ ...page, studentId: kabir.id });
    const card = kabirCards.items.find(item => item.examId === exam.id)!;
    expect(card.grade).toBe('P');
    expect((await api.cards({ ...page, studentId: diya.id })).items.some(item => item.examId === exam.id)).toBe(false);
    expect(await api.card(card.id)).toEqual(card);
    await login('parent', 'demo');
    expect(await api.card(card.id)).toBeNull();
  });
});
