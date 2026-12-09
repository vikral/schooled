import { inject } from '@angular/core';
import { Router } from '@angular/router';
import type { CanActivateFn } from '@angular/router';
import { SESSION_API } from './api/session';
import type { Role } from './api/session';

export const roleHomes: Record<Role, string> = {
  admin: '/dashboard', accountant: '/fees', teacher: '/attendance', parent: '/parent',
};

export const sections = [
  { path: 'dashboard', title: 'Dashboard', icon: '▦', roles: ['admin'] },
  { path: 'students', title: 'Students', icon: '♙', roles: ['admin'] },
  { path: 'students/admissions', title: 'Admissions', icon: '▤', roles: ['admin'] },
  { path: 'academics', title: 'Academics', icon: '⊞', roles: ['admin'] },
  { path: 'fees', title: 'Fees', icon: '₹', roles: ['admin', 'accountant', 'parent'] },
  { path: 'transport', title: 'Transport', icon: '▰', roles: ['parent'] },
  { path: 'attendance', title: 'Attendance', icon: '✓', roles: ['admin', 'teacher', 'parent'] },
  { path: 'notifications', title: 'Notifications', icon: '♢', roles: ['admin', 'accountant', 'teacher', 'parent'] },
  { path: 'notices', title: 'Notices', icon: '♢', roles: ['admin', 'teacher', 'parent'] },
  { path: 'parent', title: 'Home', icon: '⌂', roles: ['parent'] },
  { path: 'exams', title: 'Exams', icon: '▧', roles: ['admin', 'teacher', 'parent'] },
  { path: 'timetable', title: 'Timetable', icon: '▦', roles: ['admin', 'teacher', 'parent'] },
  { path: 'settings', title: 'Settings', icon: '⚙', roles: ['admin'] },
] satisfies { path: string; title: string; icon: string; roles: Role[] }[];

export function safeInternalUrl(url: string | null | undefined): string | null {
  if (!url || !url.startsWith('/') || url.startsWith('//') || /[\s\\]/.test(url)) return null;
  const path = url.split(/[?#]/, 1)[0];
  if (['/login', '/forgot-password', '/reset-password', '/access-denied'].includes(path)) return null;
  return url;
}

export const allowRoles = (roles: readonly Role[]): CanActivateFn => (_route, state) => {
  const session = inject(SESSION_API).current();
  const router = inject(Router);
  if (!session) {
    const returnUrl = safeInternalUrl(state.url);
    return router.createUrlTree(['/login'], returnUrl ? { queryParams: { returnUrl } } : undefined);
  }
  return roles.includes(session.role) || router.createUrlTree(['/access-denied']);
};
