import type { Routes } from '@angular/router';
import { allowRoles, sections } from './core/access';

const workspace = () => import('./features/workspace/workspace').then(m => m.Workspace);
const auth = () => import('./features/auth/auth').then(m => m.Auth);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', loadComponent: auth, data: { mode: 'login' } },
  { path: 'forgot-password', loadComponent: auth, data: { mode: 'forgot' } },
  { path: 'reset-password', loadComponent: auth, data: { mode: 'reset' } },
  ...sections.map(item => ({
    path: item.path,
    loadComponent: item.path === 'dashboard' ? () => import('./features/dashboard/dashboard').then(m => m.Dashboard) : workspace,
    canActivate: [allowRoles(item.roles)],
    data: { title: item.title },
  })),
  { path: 'access-denied', loadComponent: workspace, data: { title: 'Access denied', message: 'Your role cannot open this page.' } },
  { path: '**', loadComponent: workspace, data: { title: 'Page not found', message: 'Check the address or return to your workspace.' } },
];
