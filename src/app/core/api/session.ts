import { Injectable, InjectionToken, signal } from '@angular/core';
import type { Signal } from '@angular/core';

export const roles = ['admin', 'accountant', 'teacher', 'parent'] as const;
export type Role = (typeof roles)[number];
export interface Session {
  readonly school_id: string;
  readonly schoolName: string;
  readonly role: Role;
  readonly displayName: string;
}
export interface Login {
  schoolCode: string;
  email: string;
  password: string;
}
export interface SessionApi {
  readonly current: Signal<Session | null>;
  login(input: Login): Promise<Session>;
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

@Injectable()
export class MockSessionApi implements SessionApi {
  private readonly state = signal<Session | null>(null);
  private password = 'SchoolDemo2026';
  private generation = 0;
  readonly current = this.state.asReadonly();

  async login(input: Login): Promise<Session> {
    const generation = ++this.generation;
    await new Promise(resolve => setTimeout(resolve, 180));
    const school = Object.entries(schools).find(([code]) => code === input.schoolCode.trim().toLowerCase())?.[1];
    const role = roles.find(value => input.email.trim().toLowerCase() === value + '@schooled.test');
    if (!school || !role || input.password !== this.password || generation !== this.generation) {
      throw new Error('Check your school code, email and password.');
    }
    const session = { school_id: school[0], schoolName: school[1], role, displayName: names[role] };
    this.state.set(session);
    return session;
  }

  async forgotPassword(): Promise<void> {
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
