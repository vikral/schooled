import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { MockSessionApi, SESSION_API } from './core/api/session';
import { DASHBOARD_API, MockDashboardApi } from './core/api/dashboard';
import { STUDENT_API, MockStudentApi } from './core/api/students';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: SESSION_API, useClass: MockSessionApi },
    { provide: DASHBOARD_API, useClass: MockDashboardApi },
    { provide: STUDENT_API, useClass: MockStudentApi },
  ]
};
