import { TestBed } from '@angular/core/testing';
import { MockParentApi, PARENT_API } from './parent';
import { MockSessionApi, SESSION_API } from './session';
import type { Role } from './session';
import { computeBusState, MOCK_GPS_DEVICE_KEY, MockTransportApi, TRANSPORT_API } from './transport';

describe('MockTransportApi', () => {
  const kabirId = '00000000-0000-4000-8001-000000000001';
  const diyaId = '00000000-0000-4000-8001-000000000002';
  const otherStudentId = '00000000-0000-4000-8001-000000000003';
  const login = (role: Role) =>
    TestBed.inject(SESSION_API).login({ schoolCode: 'dps', email: role + '@schooled.test', password: 'SchoolDemo2026' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: SESSION_API, useClass: MockSessionApi },
        { provide: PARENT_API, useClass: MockParentApi },
        { provide: TRANSPORT_API, useClass: MockTransportApi },
      ],
    });
  });

  it('returns transport only for a parent-linked child and shows the no-bus case', async () => {
    await login('parent');
    const api = TestBed.inject(TRANSPORT_API);
    const kabir = await api.getStudentTransport(kabirId);

    expect(kabir).toMatchObject({
      student: { name: 'Kabir Singh', section: '1-A' },
      bus: { busNumber: 'DL-1PC-4521', routeName: 'Dwarka Sectors · DPS Dwarka' },
      driver: { name: 'Rohit Verma', phone: '9876543210' },
      pickupStop: { name: 'Dwarka Sector 21 Metro' },
    });
    expect(kabir?.stops).toHaveLength(6);
    expect(await api.getStudentTransport(diyaId)).toBeNull();
    await expect(api.getStudentTransport(otherStudentId)).rejects.toThrow('not found');
  });

  it('denies transport access to non-parent accounts', async () => {
    await login('accountant');
    await expect(TestBed.inject(TRANSPORT_API).getStudentTransport(kabirId)).rejects.toThrow('parent accounts only');
  });

  it('accepts authenticated device location updates and rejects an invalid key', async () => {
    await login('parent');
    const api = TestBed.inject(TRANSPORT_API);
    const update = {
      busId: 'bus-dps-001',
      lat: 28.57,
      lng: 77.06,
      speed: 24,
      heading: 120,
    };

    await expect(api.postBusLocation('wrong-key', update)).rejects.toThrow('Invalid bus device key');
    await expect(api.postBusLocation(MOCK_GPS_DEVICE_KEY, update)).resolves.toMatchObject(update);
  });

  it('computes moving, parked, scheduled, completed and stale GPS states from school times', async () => {
    await login('parent');
    const transport = await TestBed.inject(TRANSPORT_API).getStudentTransport(kabirId);
    if (!transport) throw new Error('Kabir should have an assigned bus.');

    const location = (updatedAt: string, speed = 24) => ({
      busId: transport.bus.id,
      lat: 28.56,
      lng: 77.06,
      speed,
      heading: 90,
      updatedAt,
    });

    expect(computeBusState(
      location('2026-12-01T02:00:00.000Z'),
      transport,
      new Date('2026-12-01T02:00:00.000Z'),
    )).toMatchObject({ kind: 'moving', status: 'Moving' });

    expect(computeBusState(
      location('2026-12-01T06:30:00.000Z', 0),
      transport,
      new Date('2026-12-01T06:30:00.000Z'),
    )).toMatchObject({ kind: 'parked', banner: expect.stringContaining('School is still in session') });

    expect(computeBusState(
      location('2026-12-01T09:05:00.000Z', 0),
      transport,
      new Date('2026-12-01T09:05:00.000Z'),
    )).toMatchObject({ kind: 'before-afternoon', status: 'Parked', banner: expect.stringContaining('School ends at 2:30 PM') });

    expect(computeBusState(
      location('2026-12-01T00:00:00.000Z', 0),
      transport,
      new Date('2026-12-01T00:00:00.000Z'),
    )).toMatchObject({ kind: 'before-morning', banner: 'Morning pickup starts at 7:15 AM.' });

    expect(computeBusState(
      location('2026-12-01T10:23:00.000Z', 0),
      transport,
      new Date('2026-12-01T10:23:00.000Z'),
    )).toMatchObject({
      kind: 'trip-finished',
      banner: 'Kabir Singh has been dropped off at Dwarka Sector 21 Metro at 3:52 PM.',
    });

    expect(computeBusState(
      location('2026-12-01T01:57:00.000Z'),
      transport,
      new Date('2026-12-01T02:00:00.000Z'),
    )).toMatchObject({ kind: 'stale', banner: expect.stringContaining('Last seen 3 min ago') });
  });
});
