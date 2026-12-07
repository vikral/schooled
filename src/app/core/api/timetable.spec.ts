import { TestBed } from '@angular/core/testing';
import { MockTimetableApi } from './timetable';
import { MockSessionApi, SESSION_API } from './session';

describe('MockTimetableApi', () => {
  it('guards overlaps and role scopes and saves one dated substitution', async () => {
    TestBed.configureTestingModule({
      providers: [MockTimetableApi, MockSessionApi, { provide: SESSION_API, useExisting: MockSessionApi }],
    });
    const session = TestBed.inject(MockSessionApi);
    const api = TestBed.inject(MockTimetableApi);
    const login = { schoolCode: 'dps', email: 'admin@schooled.test', password: 'SchoolDemo2026' };
    await session.login(login);
    const choices = await api.choices();
    const { items: [period] } = await api.slots('teacher', choices.teachers[0].id, 1);
    await expect(api.saveSlot(period)).rejects.toThrow('already has a period');
    const input = { slotId: period.id, teacherId: choices.teachers[1].id, date: '2026-12-07', reason: 'Staff training' };
    await expect(api.saveSubstitution({ ...input, date: '2026-12-08' })).rejects.toThrow('weekday');
    const cover = await api.saveSubstitution(input);
    expect(cover.originalTeacherId).toBe(period.teacherId);
    await expect(api.saveSubstitution(input)).rejects.toThrow('already exists');
    await session.login({ ...login, email: 'parent@schooled.test' });
    expect((await api.substitutions(1)).items).toEqual([cover]);
    await expect(api.slots('class', choices.sections[0].id, 1)).rejects.toThrow('outside');
    await expect(api.saveSlot(period)).rejects.toThrow('unavailable');
    await session.login({ ...login, schoolCode: 'demo' });
    expect((await api.substitutions(1)).items).toEqual([]);
  });
});
