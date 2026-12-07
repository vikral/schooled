import { TestBed } from '@angular/core/testing';
import { MockParentApi } from './parent';
import { MockSessionApi, SESSION_API } from './session';

describe('MockParentApi', () => {
  it('keeps family contacts and linked children scoped to the active school', async () => {
    TestBed.configureTestingModule({ providers: [MockParentApi, { provide: SESSION_API, useClass: MockSessionApi }] });
    const api = TestBed.inject(MockParentApi);
    const auth = TestBed.inject(SESSION_API);
    const login = { email: 'parent@schooled.test', password: 'SchoolDemo2026' };
    await auth.login({ ...login, schoolCode: 'dps' });
    expect(await api.children()).toHaveLength(2);
    const contact = await api.contact();
    await api.update({ ...contact, phone: '9876543211' });
    expect((await api.contact()).phone).toBe('9876543211');
    await auth.login({ ...login, schoolCode: 'demo' });
    expect(await api.children()).toEqual([]);
    expect((await api.contact()).phone).toBe(contact.phone);
  });
});
