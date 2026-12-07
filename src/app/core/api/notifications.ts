import { Injectable, InjectionToken, inject } from '@angular/core';
import { paginate } from './pagination';
import type { Page } from './pagination';
import { roles, SESSION_API } from './session';
import type { Role, Session } from './session';

export type NotificationAudience = 'all' | readonly Role[];
export type NotificationStatus = 'scheduled' | 'published';

export interface NotificationDraft {
  title: string;
  body: string;
  audience: NotificationAudience;
  scheduledAt: string;
  pinned: boolean;
}

export interface SchoolNotification extends Omit<NotificationDraft, 'scheduledAt'> {
  id: string;
  school_id: string;
  author: string;
  createdAt: string;
  scheduledAt: string;
  status: NotificationStatus;
}

interface NotificationRecord extends Omit<SchoolNotification, 'status'> {}

export interface NotificationsApi {
  inbox(page: number): Promise<Page<SchoolNotification>>;
  managed(page: number): Promise<Page<SchoolNotification>>;
  create(draft: NotificationDraft): Promise<SchoolNotification>;
  setPinned(id: string, pinned: boolean): Promise<SchoolNotification>;
}

export const NOTIFICATIONS_API = new InjectionToken<NotificationsApi>('Notifications API');

@Injectable()
export class MockNotificationsApi implements NotificationsApi {
  private readonly auth = inject(SESSION_API);
  private readonly schools = new Map<string, NotificationRecord[]>();

  async inbox(page: number): Promise<Page<SchoolNotification>> {
    const user = await this.session();
    const items = this.notifications(user)
      .filter(notification => this.isPublished(notification) && this.canReceive(notification, user))
      .sort((left, right) => Number(right.pinned) - Number(left.pinned) || right.scheduledAt.localeCompare(left.scheduledAt))
      .map(notification => this.present(notification));
    return paginate(items, page, 10);
  }

  async managed(page: number): Promise<Page<SchoolNotification>> {
    const user = await this.admin();
    const now = Date.now();
    const items = [...this.notifications(user)].sort((left, right) => {
      const leftScheduled = Date.parse(left.scheduledAt) > now;
      const rightScheduled = Date.parse(right.scheduledAt) > now;
      if (leftScheduled !== rightScheduled) return leftScheduled ? -1 : 1;
      return leftScheduled
        ? left.scheduledAt.localeCompare(right.scheduledAt)
        : right.scheduledAt.localeCompare(left.scheduledAt);
    }).map(notification => this.present(notification));
    return paginate(items, page, 10);
  }

  async create(draft: NotificationDraft): Promise<SchoolNotification> {
    const user = await this.admin();
    const title = draft.title.trim();
    const body = draft.body.trim();
    if (!title || title.length > 120 || !body || body.length > 4000) {
      throw new Error('Enter a title (up to 120 characters) and message (up to 4,000 characters).');
    }

    const audience = draft.audience === 'all' ? 'all' : [...new Set(draft.audience)];
    if (audience !== 'all' && (!audience.length || audience.some(role => !roles.includes(role)))) {
      throw new Error('Choose at least one valid recipient role.');
    }

    const now = Date.now();
    const requestedSchedule = draft.scheduledAt.trim();
    const scheduledTime = requestedSchedule ? Date.parse(requestedSchedule) : now;
    if (!Number.isFinite(scheduledTime) || (requestedSchedule && scheduledTime <= now)) {
      throw new Error('Choose a valid future date and time, or leave scheduling blank to publish now.');
    }

    const record: NotificationRecord = {
      id: crypto.randomUUID(),
      school_id: user.school_id,
      title,
      body,
      audience,
      scheduledAt: new Date(scheduledTime).toISOString(),
      pinned: draft.pinned,
      author: user.displayName,
      createdAt: new Date(now).toISOString(),
    };
    this.notifications(user).unshift(record);
    return this.present(record);
  }

  async setPinned(id: string, pinned: boolean): Promise<SchoolNotification> {
    const user = await this.admin();
    const notification = this.notifications(user).find(item => item.id === id);
    if (!notification) throw new Error('Notification not found in this school.');
    notification.pinned = pinned;
    return this.present(notification);
  }

  private async admin(): Promise<Session> {
    const user = await this.session();
    if (user.role !== 'admin') throw new Error('Only administrators can manage school notifications.');
    return user;
  }

  private async session(): Promise<Session> {
    const user = this.auth.current();
    await new Promise(resolve => setTimeout(resolve, 100));
    if (!user || this.auth.current() !== user) throw new Error('Notification access expired.');
    return user;
  }

  private notifications(user: Session): NotificationRecord[] {
    const existing = this.schools.get(user.school_id);
    if (existing) return existing;
    const records: NotificationRecord[] = [];
    this.schools.set(user.school_id, records);
    return records;
  }

  private isPublished(notification: NotificationRecord): boolean {
    return Date.parse(notification.scheduledAt) <= Date.now();
  }

  private canReceive(notification: NotificationRecord, user: Session): boolean {
    return notification.author === user.displayName ||
      notification.audience === 'all' ||
      notification.audience.includes(user.role);
  }

  private present(notification: NotificationRecord): SchoolNotification {
    return {
      ...notification,
      audience: notification.audience === 'all' ? 'all' : [...notification.audience],
      status: this.isPublished(notification) ? 'published' : 'scheduled',
    };
  }
}
