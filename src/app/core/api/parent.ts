import { Injectable, InjectionToken, inject } from '@angular/core';
import { SESSION_API } from './session';

export interface Child { id: string; name: string; section: string }
export interface ParentContact { name: string; email: string; phone: string }
export interface ParentApi {
  children(): Promise<readonly Child[]>;
  contact(): Promise<ParentContact>;
  update(contact: ParentContact): Promise<ParentContact>;
}
export const PARENT_API = new InjectionToken<ParentApi>('Parent API');

@Injectable()
export class MockParentApi implements ParentApi {
  private readonly auth = inject(SESSION_API);
  private readonly contacts = new Map<string, ParentContact>();

  async children(): Promise<readonly Child[]> {
    const parent = await this.parent();
    return parent.schoolName === 'Delhi Public School' ? [
      { id: '00000000-0000-4000-8001-000000000001', name: 'Kabir Singh', section: '1-A' },
      { id: '00000000-0000-4000-8001-000000000002', name: 'Diya Patel', section: '1-B' },
    ] : [];
  }

  async contact(): Promise<ParentContact> {
    const parent = await this.parent();
    return { ...(this.contacts.get(parent.school_id) ?? { name: parent.displayName, email: 'parent@schooled.test', phone: '9876543210' }) };
  }

  async update(contact: ParentContact): Promise<ParentContact> {
    const parent = await this.parent();
    if (!contact.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email) || !/^[6-9]\d{9}$/.test(contact.phone)) {
      throw new Error('Enter your name, a valid email address and an Indian mobile number.');
    }
    this.contacts.set(parent.school_id, { ...contact, name: contact.name.trim() });
    return { ...contact, name: contact.name.trim() };
  }

  private async parent() {
    const user = this.auth.current();
    await new Promise(resolve => setTimeout(resolve, 120));
    if (!user || user.role !== 'parent' || this.auth.current() !== user) throw new Error('Parent portal access expired.');
    return user;
  }
}
