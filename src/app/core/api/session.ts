import { Injectable, InjectionToken, signal } from '@angular/core';
import type { Signal } from '@angular/core';

export const roles = ['admin', 'accountant', 'teacher', 'parent'] as const;
export type Role = (typeof roles)[number];
export interface Session {
  readonly school_id: string;
  readonly schoolCode: string;
  readonly schoolName: string;
  readonly role: Role;
  readonly displayName: string;
}
export interface SchoolBrand { schoolCode: string; name: string; logo: string | null }
export interface Login {
  schoolCode: string;
  email: string;
  password: string;
}
export interface SessionApi {
  readonly current: Signal<Session | null>;
  login(input: Login): Promise<Session>;
  schoolBrand(schoolCode: string): Promise<SchoolBrand | null>;
  saveSchoolBrand(name: string, logo: string | null): Promise<void>;
  forgotPassword(schoolCode: string, email: string): Promise<void>;
  resetPassword(token: string, password: string): Promise<void>;
  logout(): void;
}

export const SESSION_API = new InjectionToken<SessionApi>('Session API');
const names: Record<Role, string> = {
  admin: 'Ananya Sharma', accountant: 'Meera Iyer', teacher: 'Priya Menon', parent: 'Rajesh Singh',
};
const schools = {
  'dps': ['3196776c-c975-405f-a221-29de31943cd8', 'Delhi Public School'],
  'demo': ['b7bcd69e-0c42-418a-a295-963b7780a8a8', 'Vidya Mandir School'],
} as const;
const brandKey = (schoolCode: string) => `schooled.school-brand.${schoolCode}`;
const isStoredBrand = (value: unknown): value is { name: string; logo: string | null } =>
  typeof value === 'object' && value !== null &&
  'name' in value && typeof value.name === 'string' &&
  'logo' in value && (typeof value.logo === 'string' || value.logo === null);
const validLogo = (logo: string | null) =>
  logo === null || (logo.length <= 2_800_000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(logo));

@Injectable()
export class MockSessionApi implements SessionApi {
  private readonly state = signal<Session | null>(null);
  private password = 'SchoolDemo2026';
  private generation = 0;
  readonly current = this.state.asReadonly();

  async login(input: Login): Promise<Session> {
    const generation = ++this.generation;
    const schoolCode = input.schoolCode.trim().toLowerCase();
    const email = input.email.trim().toLowerCase();
    if (!schoolCode || !email || !input.password) {
      throw new Error('Enter a school code, email and password.');
    }
    await new Promise(resolve => setTimeout(resolve, 180));
    const school = Object.entries(schools).find(([code]) => code === schoolCode)?.[1];
    const role = roles.find(value => email === value + '@schooled.test');
    if (!school || !role || input.password !== this.password || generation !== this.generation) {
      throw new Error('Check your school code, email and password.');
    }
    const brand = await this.schoolBrand(schoolCode);
    if (!brand || generation !== this.generation) throw new Error('Check your school code, email and password.');
    const session = { school_id: school[0], schoolCode: schoolCode, schoolName: brand.name, role, displayName: names[role] };
    this.state.set(session);
    return session;
  }

  async schoolBrand(schoolCode: string): Promise<SchoolBrand | null> {
    const code = schoolCode.trim().toLowerCase();
    const school = Object.entries(schools).find(([candidate]) => candidate === code);
    if (!school) return null;
    const stored = localStorage.getItem(brandKey(code));
    if (!stored) return { schoolCode: code, name: school[1][1], logo: null };
    const value: unknown = JSON.parse(stored);
    if (!isStoredBrand(value) || !value.name.trim() || !validLogo(value.logo)) {
      throw new Error('Saved school branding is invalid. Ask an administrator to update it.');
    }
    return { schoolCode: code, name: value.name, logo: value.logo };
  }

  async saveSchoolBrand(name: string, logo: string | null): Promise<void> {
    const user = this.state();
    if (!user || user.role !== 'admin' || this.state() !== user) throw new Error('Only an administrator can update school branding.');
    const school = Object.entries(schools).find(([, details]) => details[0] === user.school_id);
    const normalizedName = name.trim();
    if (!school || !normalizedName || !validLogo(logo)) throw new Error('Enter a school name and choose a supported logo image.');
    localStorage.setItem(brandKey(school[0]), JSON.stringify({ name: normalizedName, logo }));
    this.state.set({ ...user, schoolName: normalizedName });
  }

  async forgotPassword(schoolCode: string, email: string): Promise<void> {
    void schoolCode;
    void email;
    await new Promise(resolve => setTimeout(resolve, 180));
  }

  async resetPassword(token: string, password: string): Promise<void> {
    if (token !== 'demo-reset' || password.length < 12) throw new Error('Use a valid reset token and at least 12 characters.');
    this.password = password;
    this.logout();
  }

  logout(): void {
    this.generation++;
    this.state.set(null);
  }
}
