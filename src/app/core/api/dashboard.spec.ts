import { TestBed } from '@angular/core/testing';
import { MockDashboardApi } from './dashboard';
import { MockSessionApi, SESSION_API } from './session';

describe('MockDashboardApi', () => {
  it('reads reconciled metrics for the active school without exposing them to another tenant', async () => {
    TestBed.configureTestingModule({
      providers: [MockDashboardApi, { provide: SESSION_API, useClass: MockSessionApi }],
    });
    const dashboard = TestBed.inject(MockDashboardApi);
    const session = TestBed.inject(SESSION_API);
    const login = { email: 'admin@schooled.test', password: 'SchoolDemo2026' };
    await session.login({ ...login, schoolCode: 'dps' });
    const result = await dashboard.read('2026–27');
    expect(result?.enrolled).toBe(300);
    expect(result?.monthlyCollections.reduce((sum, month) => sum + month.amountPaise, 0)).toBe(result?.collectedPaise);
    await session.login({ ...login, schoolCode: 'demo' });
    expect(await dashboard.read('2026–27')).toBeNull();
  });
});
