import { Injectable, InjectionToken, inject } from '@angular/core';
import { paginate } from './pagination';
import type { Page } from './pagination';
import { MockSchoolBridge } from './school-data';
import { roles, SESSION_API } from './session';
import type { Role } from './session';

export interface SchoolProfile { name: string; code: string; email: string; phone: string; timezone: string; logo: string | null }
export interface StaffUser { id: string; name: string; email: string; role: Role; status: 'active' | 'disabled' }
export interface NotificationTemplate { id: string; name: string; channel: 'Portal' | 'SMS' | 'Email'; body: string }
export interface SettingsApi {
  profile(): Promise<SchoolProfile>;
  users(page: number): Promise<Page<StaffUser>>;
  templates(page: number): Promise<Page<NotificationTemplate>>;
  saveProfile(profile: SchoolProfile): Promise<void>;
  saveUser(user: StaffUser): Promise<void>;
  saveTemplate(template: NotificationTemplate): Promise<void>;
}
export const SETTINGS_API = new InjectionToken<SettingsApi>('Settings API');
const samples: Record<string, string> = { student_name: 'Kabir Singh', school_name: 'Delhi Public School', amount: '₹8,500', due_date: '15 December' };
export function previewTemplate(text: string): string {
  return text.replace(/\{\{\s*([\w]+)\s*\}\}/g, (_, name: string) => samples[name] ?? `{{${name}}}`);
}
interface SettingsData { profile: SchoolProfile; users: StaffUser[]; templates: NotificationTemplate[] }
const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class MockSettingsApi implements SettingsApi {
  private readonly session = inject(SESSION_API);
  private readonly bridge = inject(MockSchoolBridge, { optional: true });
  private readonly schools = new Map<string, SettingsData>();

  async profile() { return { ...(await this.data()).profile }; }
  async users(page: number) { return paginate((await this.data()).users.map(row => ({ ...row })), page, 10); }
  async templates(page: number) { return paginate((await this.data()).templates.map(row => ({ ...row })), page, 10); }

  async saveProfile(profile: SchoolProfile): Promise<void> {
    const data = await this.data();
    if (!profile.name.trim() || !email.test(profile.email) || !/^[0-9+ ()-]{10,16}$/.test(profile.phone)) throw new Error('Enter a school name, email and phone number.');
    await this.session.saveSchoolBrand(profile.name, profile.logo);
    data.profile = { ...profile, code: data.profile.code, timezone: 'Asia/Kolkata' };
  }

  async saveUser(user: StaffUser): Promise<void> {
    const data = await this.data();
    const normalized = user.email.trim().toLowerCase();
    if (!user.name.trim() || !email.test(normalized) || !roles.includes(user.role) || !['active', 'disabled'].includes(user.status)) throw new Error('Enter a valid user and role.');
    if (data.users.some(row => row.id !== user.id && row.email === normalized)) throw new Error('This email already belongs to a user.');
    if (user.id && !data.users.some(row => row.id === user.id)) throw new Error('User not found.');
    const rows = [...data.users.filter(row => row.id !== user.id), { ...user, id: user.id || crypto.randomUUID(), email: normalized }];
    if (!rows.some(row => row.role === 'admin' && row.status === 'active')) throw new Error('Keep at least one active administrator.');
    data.users = rows;
    const schoolId = this.session.current()?.school_id;
    if (schoolId) {
      this.bridge?.setStaffTeachers(
        schoolId,
        rows.filter(row => row.role === 'teacher' && row.status === 'active').map(row => ({ id: row.id, label: row.name.trim() })),
      );
    }
  }

  async saveTemplate(template: NotificationTemplate): Promise<void> {
    const data = await this.data();
    if (!template.name.trim() || !template.body.trim() || !['Portal', 'SMS', 'Email'].includes(template.channel)) throw new Error('Enter a template name, channel and message.');
    if (/\{\{|\}\}/.test(previewTemplate(template.body))) throw new Error('Use only supported placeholders with two braces on each side.');
    if (template.id && !data.templates.some(row => row.id === template.id)) throw new Error('Template not found.');
    data.templates = [...data.templates.filter(row => row.id !== template.id), { ...template, id: template.id || crypto.randomUUID() }];
  }

  private async data(): Promise<SettingsData> {
    const user = this.session.current();
    await new Promise(resolve => setTimeout(resolve, 100));
    if (!user || user.role !== 'admin' || this.session.current() !== user) throw new Error('School settings access expired.');
    const prior = this.schools.get(user.school_id);
    if (prior) return prior;
    const brand = await this.session.schoolBrand(user.schoolCode);
    if (!brand || this.session.current() !== user) throw new Error('School settings access expired.');
    const data: SettingsData = {
      profile: { name: brand.name, code: brand.schoolCode.toUpperCase(), email: 'office@schooled.test', phone: '011 23456789', timezone: 'Asia/Kolkata', logo: brand.logo },
      users: [{ id: crypto.randomUUID(), name: user.displayName, email: 'admin@schooled.test', role: 'admin', status: 'active' }],
      templates: [{ id: crypto.randomUUID(), name: 'Fee reminder', channel: 'Portal', body: 'Dear guardian, fees of {{amount}} for {{student_name}} are due on {{due_date}}.' }],
    };
    this.schools.set(user.school_id, data);
    return data;
  }
}
