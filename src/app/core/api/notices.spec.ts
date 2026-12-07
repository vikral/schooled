import { TestBed } from '@angular/core/testing';
import { MockNoticesApi } from './notices';
import { MockSessionApi, SESSION_API } from './session';
import type { Role } from './session';

describe('MockNoticesApi', () => {
  it('publishes once, freezes delivery, and enforces family and teacher scope', async () => {
    TestBed.configureTestingModule({ providers: [MockNoticesApi, { provide: SESSION_API, useClass: MockSessionApi }] });
    const session = TestBed.inject(SESSION_API);
    const api = TestBed.inject(MockNoticesApi);
    const login = (role: Role) => session.login({ schoolCode: 'dps', email: role + '@schooled.test', password: 'SchoolDemo2026' });
    await login('admin');
    const draft = await api.save({ title: 'Library hours', body: 'The library opens at 8 am.', audience: '1-A' });
    const unrelated = await api.save({ title: 'Class trip', body: 'Bring lunch.', audience: '7-A' });
    await api.publish(unrelated.id);
    await login('parent');
    expect((await api.list(1)).items.map(item => item.id)).not.toContain(draft.id);
    expect((await api.list(1)).items.map(item => item.id)).not.toContain(unrelated.id);
    await login('admin');
    const published = await api.publish(draft.id);
    expect(await api.publish(draft.id)).toEqual(published);
    expect(await api.deliveries(draft.id)).toHaveLength(1);
    await login('parent');
    expect((await api.list(1)).items.map(item => item.id)).toContain(draft.id);
    await login('teacher');
    await expect(api.save({ title: 'School notice', body: 'Message', audience: 'school' })).rejects.toThrow('outside your assignment');
  });
});
