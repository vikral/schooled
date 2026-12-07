import { TestBed } from '@angular/core/testing';
import { MockNotificationsApi } from './notifications';
import { MockSessionApi, SESSION_API } from './session';
import type { Role } from './session';

describe('MockNotificationsApi', () => {
  let api: MockNotificationsApi;
  const login = (role: Role, schoolCode = 'dps') =>
    TestBed.inject(SESSION_API).login({ schoolCode, email: role + '@schooled.test', password: 'SchoolDemo2026' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MockNotificationsApi, { provide: SESSION_API, useClass: MockSessionApi }],
    });
    api = TestBed.inject(MockNotificationsApi);
  });

  it('delivers selected notifications to their roles and gives the publishing admin a copy', async () => {
    await login('admin');
    const notification = await api.create({
      title: 'Teacher and parent meeting',
      body: 'The meeting starts at 3 pm.',
      audience: ['teacher', 'parent'],
      scheduledAt: '',
      pinned: true,
    });
    const global = await api.create({
      title: 'School holiday',
      body: 'The school is closed tomorrow.',
      audience: 'all',
      scheduledAt: '',
      pinned: false,
    });

    expect(notification.status).toBe('published');
    expect((await api.inbox(1)).items[0]).toMatchObject({ id: notification.id, pinned: true });

    await login('teacher');
    expect((await api.inbox(1)).items.map(item => item.id)).toContain(notification.id);

    await login('parent');
    expect((await api.inbox(1)).items.map(item => item.id)).toContain(notification.id);

    await login('accountant');
    const accountantInbox = (await api.inbox(1)).items.map(item => item.id);
    expect(accountantInbox).not.toContain(notification.id);
    expect(accountantInbox).toContain(global.id);
  });

  it('keeps scheduled notifications out of inboxes until their scheduled time', async () => {
    await login('admin');
    const scheduled = await api.create({
      title: "Tomorrow's assembly",
      body: 'Please arrive by 8:30 am.',
      audience: 'all',
      scheduledAt: new Date(Date.now() + 60 * 60_000).toISOString(),
      pinned: false,
    });
    expect(scheduled.status).toBe('scheduled');
    expect((await api.managed(1)).items.map(item => item.id)).toContain(scheduled.id);
    expect((await api.inbox(1)).items.map(item => item.id)).not.toContain(scheduled.id);

    await login('teacher');
    expect((await api.inbox(1)).items.map(item => item.id)).not.toContain(scheduled.id);
  });

  it('restricts creating, managing and pinning notifications to admins and scopes them by school', async () => {
    await login('admin');
    const notification = await api.create({
      title: 'School update',
      body: 'A general update.',
      audience: 'all',
      scheduledAt: '',
      pinned: false,
    });
    expect((await api.setPinned(notification.id, true)).pinned).toBe(true);

    await login('teacher');
    await expect(api.create({
      title: 'Unauthorized',
      body: 'Not allowed.',
      audience: 'all',
      scheduledAt: '',
      pinned: false,
    })).rejects.toThrow('Only administrators');
    await expect(api.managed(1)).rejects.toThrow('Only administrators');
    await expect(api.setPinned(notification.id, false)).rejects.toThrow('Only administrators');

    await login('parent', 'demo');
    expect((await api.inbox(1)).items).toEqual([]);
  });
});
