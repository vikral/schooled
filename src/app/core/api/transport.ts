import { DestroyRef, Injectable, InjectionToken, inject } from '@angular/core';
import { PARENT_API } from './parent';
import type { Child } from './parent';
import { SESSION_API } from './session';

export interface Bus {
  id: string;
  busNumber: string;
  routeId: string;
  routeName: string;
  capacity: number;
  status: 'active' | 'maintenance';
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  licenseNo: string;
  photo?: string;
  busId: string;
}

export interface BusAttendant {
  name: string;
  phone: string;
}

export interface BusStop {
  id: string;
  routeId: string;
  name: string;
  lat: number;
  lng: number;
  sequence: number;
  scheduledPickupTime: string;
  scheduledDropTime: string;
}

export interface BusLocation {
  busId: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  updatedAt: string;
}

export interface SchoolDaySettings {
  schoolStartTime: string;
  schoolEndTime: string;
  busDepartureTime: string;
  busMorningStartTime: string;
}

export interface Coordinates { lat: number; lng: number }
export interface SchoolLocation extends Coordinates { name: string }

export interface StudentTransport {
  student: Child;
  bus: Bus;
  driver: Driver;
  attendant?: BusAttendant;
  stops: readonly BusStop[];
  pickupStop: BusStop;
  schoolDay: SchoolDaySettings;
  schoolLocation: SchoolLocation;
}

export type BusState =
  | { kind: 'moving'; status: 'Moving'; banner: string; etaMinutes: number }
  | { kind: 'parked'; status: 'Parked'; banner: string }
  | { kind: 'before-morning'; status: 'Scheduled'; banner: string }
  | { kind: 'before-afternoon'; status: 'Parked'; banner: string }
  | { kind: 'trip-finished'; status: 'Completed'; banner: string }
  | { kind: 'stale'; status: 'Location unavailable'; banner: string; minutesAgo: number; lastKnownPlace: string }
  | { kind: 'stopped'; status: 'Stopped'; banner: string };

export interface BusLocationSnapshot {
  location: BusLocation;
  state: BusState;
}

export interface BusLocationUpdate extends Coordinates {
  busId: string;
  speed: number;
  heading: number;
  updatedAt?: string;
}

export interface TransportApi {
  /** Mock adapter for GET /api/students/:id/transport. */
  getStudentTransport(studentId: string): Promise<StudentTransport | null>;
  /** Mock adapter for GET /api/buses/:id/location, scoped to the requesting child. */
  getBusLocation(busId: string, studentId: string): Promise<BusLocationSnapshot>;
  /** Mock adapter for POST /api/bus-location; a backend provider must verify the device key server-side. */
  postBusLocation(deviceKey: string, update: BusLocationUpdate): Promise<BusLocation>;
}

export const TRANSPORT_API = new InjectionToken<TransportApi>('Transport API');
export const MOCK_GPS_DEVICE_KEY = 'schooled-local-demo-device-key';

const schoolDay: SchoolDaySettings = {
  schoolStartTime: '08:00',
  schoolEndTime: '14:30',
  busDepartureTime: '14:45',
  busMorningStartTime: '07:15',
};

const primarySchoolId = '3196776c-c975-405f-a221-29de31943cd8';
const schoolLocation: SchoolLocation = { name: 'Delhi Public School, Dwarka', lat: 28.5818, lng: 77.0442 };

const buses: readonly Bus[] = [
  { id: 'bus-dps-001', busNumber: 'DL-1PC-4521', routeId: 'route-dwarka-sectors', routeName: 'Dwarka Sectors · DPS Dwarka', capacity: 40, status: 'active' },
  { id: 'bus-dps-002', busNumber: 'DL-1PC-6384', routeId: 'route-janakpuri', routeName: 'Janakpuri · DPS Dwarka', capacity: 36, status: 'active' },
  { id: 'bus-dps-003', busNumber: 'DL-1PC-7216', routeId: 'route-uttam-nagar', routeName: 'Uttam Nagar · DPS Dwarka', capacity: 40, status: 'active' },
];

const drivers: readonly Driver[] = [
  { id: 'driver-001', name: 'Rohit Verma', phone: '9876543210', licenseNo: 'DL-0420110012345', busId: 'bus-dps-001' },
  { id: 'driver-002', name: 'Arjun Yadav', phone: '9876543212', licenseNo: 'DL-0720130045678', busId: 'bus-dps-002' },
  { id: 'driver-003', name: 'Suresh Kumar', phone: '9876543213', licenseNo: 'DL-0920090078912', busId: 'bus-dps-003' },
];

const attendants: Readonly<Record<string, BusAttendant>> = {
  'bus-dps-001': { name: 'Poonam Devi', phone: '9876543214' },
  'bus-dps-003': { name: 'Sunita Rao', phone: '9876543215' },
};

const stops: readonly BusStop[] = [
  { id: 'dwarka-01', routeId: 'route-dwarka-sectors', name: 'Dwarka Sector 21 Metro', lat: 28.5524, lng: 77.0582, sequence: 1, scheduledPickupTime: '07:15', scheduledDropTime: '15:52' },
  { id: 'dwarka-02', routeId: 'route-dwarka-sectors', name: 'Dwarka Sector 12 Metro', lat: 28.5920, lng: 77.0400, sequence: 2, scheduledPickupTime: '07:21', scheduledDropTime: '15:44' },
  { id: 'dwarka-03', routeId: 'route-dwarka-sectors', name: 'Dwarka Sector 10 Metro', lat: 28.5818, lng: 77.0580, sequence: 3, scheduledPickupTime: '07:27', scheduledDropTime: '15:36' },
  { id: 'dwarka-04', routeId: 'route-dwarka-sectors', name: 'Palam Extension', lat: 28.5876, lng: 77.0698, sequence: 4, scheduledPickupTime: '07:33', scheduledDropTime: '15:28' },
  { id: 'dwarka-05', routeId: 'route-dwarka-sectors', name: 'Dwarka Sector 6', lat: 28.5925, lng: 77.0650, sequence: 5, scheduledPickupTime: '07:39', scheduledDropTime: '15:20' },
  { id: 'dwarka-06', routeId: 'route-dwarka-sectors', name: 'Dwarka Sector 5', lat: 28.5942, lng: 77.0524, sequence: 6, scheduledPickupTime: '07:45', scheduledDropTime: '15:12' },
  { id: 'janakpuri-01', routeId: 'route-janakpuri', name: 'Janakpuri West Metro', lat: 28.6293, lng: 77.0776, sequence: 1, scheduledPickupTime: '07:20', scheduledDropTime: '15:58' },
  { id: 'janakpuri-02', routeId: 'route-janakpuri', name: 'Janakpuri District Centre', lat: 28.6275, lng: 77.0840, sequence: 2, scheduledPickupTime: '07:26', scheduledDropTime: '15:50' },
  { id: 'janakpuri-03', routeId: 'route-janakpuri', name: 'Dabri Mor', lat: 28.6108, lng: 77.0864, sequence: 3, scheduledPickupTime: '07:32', scheduledDropTime: '15:42' },
  { id: 'janakpuri-04', routeId: 'route-janakpuri', name: 'Palam', lat: 28.5865, lng: 77.0820, sequence: 4, scheduledPickupTime: '07:38', scheduledDropTime: '15:34' },
  { id: 'janakpuri-05', routeId: 'route-janakpuri', name: 'Dwarka Sector 1', lat: 28.5910, lng: 77.0630, sequence: 5, scheduledPickupTime: '07:44', scheduledDropTime: '15:26' },
  { id: 'janakpuri-06', routeId: 'route-janakpuri', name: 'Dwarka Sector 2', lat: 28.5862, lng: 77.0532, sequence: 6, scheduledPickupTime: '07:50', scheduledDropTime: '15:18' },
  { id: 'uttam-01', routeId: 'route-uttam-nagar', name: 'Uttam Nagar East Metro', lat: 28.6248, lng: 77.0653, sequence: 1, scheduledPickupTime: '07:10', scheduledDropTime: '15:50' },
  { id: 'uttam-02', routeId: 'route-uttam-nagar', name: 'Nawada Metro', lat: 28.6207, lng: 77.0509, sequence: 2, scheduledPickupTime: '07:16', scheduledDropTime: '15:42' },
  { id: 'uttam-03', routeId: 'route-uttam-nagar', name: 'Dwarka Mor Metro', lat: 28.6190, lng: 77.0330, sequence: 3, scheduledPickupTime: '07:22', scheduledDropTime: '15:34' },
  { id: 'uttam-04', routeId: 'route-uttam-nagar', name: 'Dwarka Sector 14 Metro', lat: 28.6031, lng: 77.0259, sequence: 4, scheduledPickupTime: '07:28', scheduledDropTime: '15:26' },
  { id: 'uttam-05', routeId: 'route-uttam-nagar', name: 'Dwarka Sector 13', lat: 28.6066, lng: 77.0416, sequence: 5, scheduledPickupTime: '07:34', scheduledDropTime: '15:18' },
  { id: 'uttam-06', routeId: 'route-uttam-nagar', name: 'Dwarka Sector 3', lat: 28.5839, lng: 77.0443, sequence: 6, scheduledPickupTime: '07:40', scheduledDropTime: '15:10' },
];

const assignments: Readonly<Record<string, { busId: string; pickupStopId: string } | null>> = {
  '00000000-0000-4000-8001-000000000001': { busId: 'bus-dps-001', pickupStopId: 'dwarka-01' },
  '00000000-0000-4000-8001-000000000002': null,
  '00000000-0000-4000-8001-000000000003': { busId: 'bus-dps-002', pickupStopId: 'janakpuri-01' },
  '00000000-0000-4000-8001-000000000004': { busId: 'bus-dps-002', pickupStopId: 'janakpuri-04' },
  '00000000-0000-4000-8001-000000000005': { busId: 'bus-dps-003', pickupStopId: 'uttam-02' },
  '00000000-0000-4000-8001-000000000006': { busId: 'bus-dps-003', pickupStopId: 'uttam-05' },
  '00000000-0000-4000-8001-000000000007': null,
  '00000000-0000-4000-8001-000000000008': { busId: 'bus-dps-001', pickupStopId: 'dwarka-04' },
  '00000000-0000-4000-8001-000000000009': null,
};

interface SchoolTransportSeed {
  buses: readonly Bus[];
  drivers: readonly Driver[];
  stops: readonly BusStop[];
  assignments: Readonly<Record<string, { busId: string; pickupStopId: string } | null>>;
}

interface SimulatedFeed {
  seed: SchoolTransportSeed;
  bus: Bus;
  location: BusLocation;
  source: 'simulated' | 'device';
}

export function formatSchoolTime(value: string): string {
  const [hours, minutes] = value.split(':').map(Number);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export function computeBusState(
  location: BusLocation,
  transport: StudentTransport,
  now: Date,
): BusState {
  const minute = schoolMinutes(now);
  const schedule = transport.schoolDay;
  const morningStart = timeMinutes(schedule.busMorningStartTime);
  const schoolStart = timeMinutes(schedule.schoolStartTime);
  const schoolEnd = timeMinutes(schedule.schoolEndTime);
  const departure = timeMinutes(schedule.busDepartureTime);
  const dropTime = timeMinutes(transport.pickupStop.scheduledDropTime);
  const morningTrip = minute >= morningStart && minute < schoolStart;
  const afternoonTrip = minute >= departure && minute < dropTime;
  const ageMs = Math.max(0, now.getTime() - Date.parse(location.updatedAt));
  const ageMinutes = Math.max(1, Math.floor(ageMs / 60_000));

  if ((morningTrip || afternoonTrip) && ageMs > 120_000) {
    const place = nearestPlace(location, transport);
    return {
      kind: 'stale',
      status: 'Location unavailable',
      minutesAgo: ageMinutes,
      lastKnownPlace: place,
      banner: `Live location is temporarily unavailable. Last seen ${ageMinutes} min ago at ${place}.`,
    };
  }
  if (minute < morningStart) {
    return {
      kind: 'before-morning',
      status: 'Scheduled',
      banner: `Morning pickup starts at ${formatSchoolTime(schedule.busMorningStartTime)}.`,
    };
  }
  if (morningTrip || afternoonTrip) {
    if (location.speed <= 0) {
      return { kind: 'stopped', status: 'Stopped', banner: `The bus is temporarily stopped near ${nearestPlace(location, transport)}.` };
    }
    const distance = distanceKm(location, transport.pickupStop);
    const etaMinutes = Math.max(1, Math.ceil(distance / (location.speed / 60)));
    return {
      kind: 'moving',
      status: 'Moving',
      etaMinutes,
      banner: `On the way. Arriving at ${transport.pickupStop.name} in ~${etaMinutes} min.`,
    };
  }
  if (minute >= schoolStart && minute < departure && location.speed <= 0) {
    return {
      kind: 'parked',
      status: 'Parked',
      banner: `School is still in session. School ends at ${formatSchoolTime(schedule.schoolEndTime)} and the bus will leave at ${formatSchoolTime(schedule.busDepartureTime)}. Please check back later.`,
    };
  }
  if (minute >= schoolEnd && minute < departure) {
    return {
      kind: 'before-afternoon',
      status: 'Parked',
      banner: `School ends at ${formatSchoolTime(schedule.schoolEndTime)}. The bus will leave at ${formatSchoolTime(schedule.busDepartureTime)}.`,
    };
  }
  if (minute >= dropTime) {
    return {
      kind: 'trip-finished',
      status: 'Completed',
      banner: `${transport.student.name} has been dropped off at ${transport.pickupStop.name} at ${formatSchoolTime(transport.pickupStop.scheduledDropTime)}.`,
    };
  }
  return { kind: 'parked', status: 'Parked', banner: 'The bus is parked at school.' };
}

@Injectable()
export class MockTransportApi implements TransportApi {
  private readonly session = inject(SESSION_API);
  private readonly parents = inject(PARENT_API);
  private readonly destroyRef = inject(DestroyRef);
  private readonly feeds = new Map<string, SimulatedFeed>();
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.timer) clearInterval(this.timer);
    });
  }

  async getStudentTransport(studentId: string): Promise<StudentTransport | null> {
    const { student, seed } = await this.authorizedStudent(studentId);
    const assignment = seed.assignments[student.id];
    if (!assignment) return null;
    return this.transportRecord(student, assignment, seed);
  }

  async getBusLocation(busId: string, studentId: string): Promise<BusLocationSnapshot> {
    const { student, seed, schoolId } = await this.authorizedStudent(studentId);
    const assignment = seed.assignments[student.id];
    if (!assignment || assignment.busId !== busId) throw new Error('Bus location is not available for this student.');
    const record = this.transportRecord(student, assignment, seed);
    const feed = this.feedFor(schoolId, seed, record.bus);
    const now = new Date();
    if (feed.source === 'simulated') feed.location = simulatedLocation(seed, record.bus, now);
    return { location: { ...feed.location }, state: computeBusState(feed.location, record, now) };
  }

  async postBusLocation(deviceKey: string, update: BusLocationUpdate): Promise<BusLocation> {
    if (deviceKey !== MOCK_GPS_DEVICE_KEY) throw new Error('Invalid bus device key.');
    if (!Number.isFinite(update.lat) || update.lat < -90 || update.lat > 90 ||
      !Number.isFinite(update.lng) || update.lng < -180 || update.lng > 180 ||
      !Number.isFinite(update.speed) || update.speed < 0 ||
      !Number.isFinite(update.heading) || update.heading < 0 || update.heading >= 360) {
      throw new Error('The bus location payload is invalid.');
    }
    const seed = this.seed(primarySchoolId);
    const bus = seed.buses.find(row => row.id === update.busId);
    if (!bus) throw new Error('Bus not found in this school.');
    const updatedAt = update.updatedAt ?? new Date().toISOString();
    if (!Number.isFinite(Date.parse(updatedAt))) throw new Error('Enter a valid location update time.');
    const feed = this.feedFor(primarySchoolId, seed, bus);
    feed.location = { ...update, updatedAt };
    feed.source = 'device';
    return { ...feed.location };
  }

  private async authorizedStudent(studentId: string): Promise<{ student: Child; seed: SchoolTransportSeed; schoolId: string }> {
    const session = this.session.current();
    if (!session || session.role !== 'parent') throw new Error('Transport data is available to parent accounts only.');
    const children = await this.parents.children();
    if (this.session.current() !== session) throw new Error('The parent session changed. Reload and try again.');
    const student = children.find(child => child.id === studentId);
    if (!student) throw new Error('Transport record not found for this student.');
    return { student, seed: this.seed(session.school_id), schoolId: session.school_id };
  }

  private transportRecord(
    student: Child,
    assignment: { busId: string; pickupStopId: string },
    seed: SchoolTransportSeed,
  ): StudentTransport {
    const bus = seed.buses.find(row => row.id === assignment.busId);
    const driver = seed.drivers.find(row => row.busId === assignment.busId);
    const routeStops = seed.stops.filter(stop => stop.routeId === bus?.routeId).sort((a, b) => a.sequence - b.sequence);
    const pickupStop = routeStops.find(stop => stop.id === assignment.pickupStopId);
    if (!bus || !driver || !pickupStop) throw new Error('Transport assignment is incomplete.');
    return {
      student,
      bus,
      driver,
      attendant: attendants[bus.id],
      stops: routeStops,
      pickupStop,
      schoolDay,
      schoolLocation,
    };
  }

  private feedFor(schoolId: string, seed: SchoolTransportSeed, bus: Bus): SimulatedFeed {
    const key = `${schoolId}:${bus.id}`;
    let feed = this.feeds.get(key);
    if (!feed) {
      feed = { seed, bus, location: simulatedLocation(seed, bus, new Date()), source: 'simulated' };
      this.feeds.set(key, feed);
      this.startSimulation();
    }
    return feed;
  }

  private startSimulation(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      const now = new Date();
      for (const feed of this.feeds.values()) {
        if (feed.source === 'simulated') feed.location = simulatedLocation(feed.seed, feed.bus, now);
      }
    }, 5_000);
  }

  private seed(schoolId: string): SchoolTransportSeed {
    const primarySchool = schoolId === primarySchoolId;
    return primarySchool ? { buses, drivers, stops, assignments } : { buses: [], drivers: [], stops: [], assignments: {} };
  }
}

function simulatedLocation(seed: SchoolTransportSeed, bus: Bus, now: Date): BusLocation {
  const routeStops = seed.stops.filter(stop => stop.routeId === bus.routeId).sort((a, b) => a.sequence - b.sequence);
  const minute = schoolMinutes(now);
  const morningStart = timeMinutes(schoolDay.busMorningStartTime);
  const schoolStart = timeMinutes(schoolDay.schoolStartTime);
  const departure = timeMinutes(schoolDay.busDepartureTime);
  const firstStop = routeStops[0];
  let waypoints: Coordinates[];
  let times: number[];

  if (minute < morningStart) return locationAt(firstStop, bus.id, 0, 0, now);
  if (minute < schoolStart) {
    waypoints = [...routeStops, schoolLocation];
    times = [...routeStops.map(stop => timeMinutes(stop.scheduledPickupTime)), schoolStart];
    return interpolateLocation(bus.id, waypoints, times, minute, now);
  }
  if (minute < departure) return locationAt(schoolLocation, bus.id, 0, 0, now);
  const afternoonStops = [...routeStops].reverse();
  waypoints = [schoolLocation, ...afternoonStops];
  times = [departure, ...afternoonStops.map(stop => timeMinutes(stop.scheduledDropTime))];
  if (minute >= times[times.length - 1]) return locationAt(firstStop, bus.id, 0, 0, now);
  return interpolateLocation(bus.id, waypoints, times, minute, now);
}

function locationAt(point: Coordinates, busId: string, speed: number, heading: number, now: Date): BusLocation {
  return { busId, lat: point.lat, lng: point.lng, speed, heading, updatedAt: now.toISOString() };
}

function interpolateLocation(
  busId: string,
  points: readonly Coordinates[],
  times: readonly number[],
  minute: number,
  now: Date,
): BusLocation {
  const index = Math.max(0, Math.min(times.findIndex(time => time > minute) - 1, points.length - 2));
  const duration = Math.max(1, times[index + 1] - times[index]);
  const progress = Math.max(0, Math.min(1, (minute - times[index]) / duration));
  const from = points[index];
  const to = points[index + 1];
  return locationAt(
    { lat: from.lat + (to.lat - from.lat) * progress, lng: from.lng + (to.lng - from.lng) * progress },
    busId,
    28,
    bearing(from, to),
    now,
  );
}

function bearing(from: Coordinates, to: Coordinates): number {
  const lat1 = from.lat * Math.PI / 180;
  const lat2 = to.lat * Math.PI / 180;
  const deltaLng = (to.lng - from.lng) * Math.PI / 180;
  const y = Math.sin(deltaLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLng);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function schoolMinutes(date: Date): number {
  const values = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hour = Number(values.find(part => part.type === 'hour')?.value ?? 0);
  const minute = Number(values.find(part => part.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

function timeMinutes(value: string): number {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

function distanceKm(from: Coordinates, to: Coordinates): number {
  const radiusKm = 6371;
  const dLat = (to.lat - from.lat) * Math.PI / 180;
  const dLng = (to.lng - from.lng) * Math.PI / 180;
  const lat1 = from.lat * Math.PI / 180;
  const lat2 = to.lat * Math.PI / 180;
  const value = Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * radiusKm * Math.asin(Math.sqrt(value));
}

function nearestPlace(location: Coordinates, transport: StudentTransport): string {
  const places = [...transport.stops, transport.schoolLocation];
  return places.reduce((nearest, place) =>
    distanceKm(location, place) < distanceKm(location, nearest) ? place : nearest,
  ).name;
}
