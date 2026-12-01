import type { Routes } from '@angular/router';
import { allowRoles, sections } from './core/access';

const workspace = () => import('./features/workspace/workspace').then(m => m.Workspace);
const auth = () => import('./features/auth/auth').then(m => m.Auth);
const screens = {
  dashboard: () => import('./features/dashboard/dashboard').then(m => m.Dashboard),
  students: () => import('./features/students/students').then(m => m.Students),
};

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', loadComponent: auth, data: { mode: 'login' } },
  { path: 'forgot-password', loadComponent: auth, data: { mode: 'forgot' } },
  { path: 'reset-password', loadComponent: auth, data: { mode: 'reset' } },
  { path: 'students/admissions', loadComponent: () => import('./features/students/admissions').then(m => m.Admissions), canActivate: [allowRoles(['admin'])] },
  { path: 'students/import', loadComponent: () => import('./features/students/import').then(m => m.StudentImport), canActivate: [allowRoles(['admin'])] },
  { path: 'students/:id', loadComponent: () => import('./features/students/profile').then(m => m.StudentProfile), canActivate: [allowRoles(['admin'])] },
  ...sections.map(item => ({
    path: item.path,
    loadComponent: item.path === 'dashboard' || item.path === 'students' ? screens[item.path] : workspace,
    canActivate: [allowRoles(item.roles)],
    data: { title: item.title },
  })),
  { path: 'access-denied', loadComponent: workspace, data: { title: 'Access denied', message: 'Your role cannot open this page.' } },
  { path: '**', loadComponent: workspace, data: { title: 'Page not found', message: 'Check the address or return to your workspace.' } },
];
