import type { Route, Routes } from '@angular/router';
import { allowRoles, sections } from './core/access';

const workspace = () => import('./features/workspace/workspace').then(m => m.Workspace);
const auth = () => import('./features/auth/auth').then(m => m.Auth);
const screens: Record<string, Route['loadComponent']> = {
  dashboard: () => import('./features/dashboard/dashboard').then(m => m.Dashboard),
  notifications: () => import('./features/notifications/notifications').then(m => m.Notifications),
  students: () => import('./features/students/students').then(m => m.Students),
  'students/admissions': () => import('./features/students/admissions').then(m => m.Admissions),
  academics: () => import('./features/academics/academics').then(m => m.Academics),
  fees: () => import('./features/fees/fees').then(m => m.Fees),
  transport: () => import('./features/transport/transport').then(m => m.Transport),
  attendance: () => import('./features/attendance/attendance').then(m => m.Attendance),
  notices: () => import('./features/notices/notices').then(m => m.Notices),
  parent: () => import('./features/parent/parent').then(m => m.ParentPortal),
  settings: () => import('./features/settings/settings').then(m => m.Settings),
  timetable: () => import('./features/timetable/timetable').then(m => m.Timetable),
  exams: () => import('./features/exams/exams').then(m => m.Exams),
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', loadComponent: auth, data: { mode: 'login', title: 'Sign in' } },
  { path: 'forgot-password', loadComponent: auth, data: { mode: 'forgot', title: 'Forgot password' } },
  { path: 'reset-password', loadComponent: auth, data: { mode: 'reset', title: 'Reset password' } },
  { path: 'students/import', loadComponent: () => import('./features/students/import').then(m => m.StudentImport), canActivate: [allowRoles(['admin'])], data: { title: 'Import students' } },
  { path: 'students/:id', loadComponent: () => import('./features/students/profile').then(m => m.StudentProfile), canActivate: [allowRoles(['admin'])], data: { title: 'Student profile' } },
  ...sections.map(item => ({
    path: item.path,
    loadComponent: screens[item.path] ?? workspace,
    canActivate: [allowRoles(item.roles)],
    data: { title: item.title },
  })),
  { path: 'access-denied', loadComponent: workspace, data: { title: 'Access denied', message: 'Your role cannot open this page.' } },
  { path: '**', loadComponent: workspace, data: { title: 'Page not found', message: 'Check the address or return to your workspace.' } },
];
