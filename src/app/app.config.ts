import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { MockSessionApi, SESSION_API } from './core/api/session';
import { DASHBOARD_API, MockDashboardApi } from './core/api/dashboard';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: SESSION_API, useClass: MockSessionApi },
    { provide: DASHBOARD_API, useClass: MockDashboardApi },
  ]
};
