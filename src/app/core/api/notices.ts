import { Injectable, InjectionToken, inject } from '@angular/core';
import { paginate } from './pagination';
import type { Page } from './pagination';
import { SESSION_API } from './session';
import type { Session } from './session';

export type Audience = 'school' | '8-C' | '7-A' | '1-A' | '1-B';
export interface NoticeDraft { title: string; body: string; audience: Audience }
export interface Notice extends NoticeDraft {
  id: string;
  school_id: string;
  author: string;
  publishedAt: string | null;
}
export interface Delivery { channel: string; recipients: number; status: 'Delivered' }
export interface NoticesApi {
  list(page: number): Promise<Page<Notice>>;
  save(draft: NoticeDraft, id?: string): Promise<Notice>;
  publish(id: string): Promise<Notice>;
  deliveries(id: string): Promise<readonly Delivery[]>;
}
export const NOTICES_API = new InjectionToken<NoticesApi>('Notices API');

@Injectable()
export class MockNoticesApi implements NoticesApi {
  private readonly auth = inject(SESSION_API);
  private readonly schools = new Map<string, Notice[]>();
  private readonly logs = new Map<string, Delivery[]>();

  async list(page: number): Promise<Page<Notice>> {
    const user = await this.session();
    const items = this.notices(user).filter(item => this.visible(item, user)).map(item => ({ ...item }));
    return paginate(items, page, 10);
  }

  async save(draft: NoticeDraft, id?: string): Promise<Notice> {
    const user = await this.session();
    if (user.role === 'parent' || (user.role === 'teacher' && draft.audience !== '8-C')) throw new Error('This audience is outside your assignment.');
    if (!draft.title.trim() || !draft.body.trim()) throw new Error('Enter a title and message.');
    const rows = this.notices(user);
    const previous = rows.find(item => item.id === id);
    if (id && (!previous || previous.author !== user.displayName || previous.publishedAt)) throw new Error('This draft cannot be changed.');
    const record = { ...draft, title: draft.title.trim(), body: draft.body.trim(), id: id ?? crypto.randomUUID(), school_id: user.school_id, author: user.displayName, publishedAt: null };
    if (previous) rows.splice(rows.indexOf(previous), 1, record);
    else rows.unshift(record);
    return { ...record };
  }

  async publish(id: string): Promise<Notice> {
    const user = await this.session();
    const notice = this.notices(user).find(item => item.id === id);
    if (!notice || user.role === 'parent' || notice.author !== user.displayName) throw new Error('This notice cannot be published.');
    if (!notice.publishedAt) {
      notice.publishedAt = new Date().toISOString();
      this.logs.set(user.school_id + id, [{ channel: 'Parent portal', recipients: notice.audience === 'school' ? 300 : 8, status: 'Delivered' }]);
    }
    return { ...notice };
  }

  async deliveries(id: string): Promise<readonly Delivery[]> {
    const user = await this.session();
    const notice = this.notices(user).find(item => item.id === id);
    if (!notice || user.role === 'parent' || (user.role !== 'admin' && notice.author !== user.displayName)) throw new Error('Delivery status is unavailable.');
    return (this.logs.get(user.school_id + id) ?? []).map(log => ({ ...log }));
  }

  private visible(notice: Notice, user: Session): boolean {
    if (!notice.publishedAt) return notice.author === user.displayName;
    if (user.role === 'admin' || notice.audience === 'school') return true;
    return user.role === 'teacher' ? notice.audience === '8-C' : ['1-A', '1-B'].includes(notice.audience);
  }

  private notices(user: Session): Notice[] {
    const existing = this.schools.get(user.school_id);
    if (existing) return existing;
    const rows: Notice[] = user.schoolName === 'Delhi Public School' ? [{
      id: 'notice-ptm', school_id: user.school_id, title: 'Parent–teacher meeting',
      body: 'Families can meet their teachers on Saturday from 9:30 am to 12:30 pm. Please bring the student diary.',
      audience: 'school', author: 'Ananya Sharma', publishedAt: '2026-11-30T12:00:00Z',
    }] : [];
    this.schools.set(user.school_id, rows);
    return rows;
  }

  private async session(): Promise<Session> {
    const user = this.auth.current();
    await new Promise(resolve => setTimeout(resolve, 120));
    if (!user || user.role === 'accountant' || this.auth.current() !== user) throw new Error('Notice access expired.');
    return user;
  }
}
