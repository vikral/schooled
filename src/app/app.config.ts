import { ApplicationConfig, Injectable, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { provideRouter, RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { routes } from './app.routes';
import { MockSessionApi, SESSION_API } from './core/api/session';
import { DASHBOARD_API, MockDashboardApi } from './core/api/dashboard';
import { STUDENT_API, MockStudentApi } from './core/api/students';
import { MockNoticesApi, NOTICES_API } from './core/api/notices';
import { MockNotificationsApi, NOTIFICATIONS_API } from './core/api/notifications';
import { MockParentApi, PARENT_API } from './core/api/parent';
import { ACADEMICS_API, MockAcademicsApi } from './core/api/academics';
import { ATTENDANCE_API, MockAttendanceApi } from './core/api/attendance';
import { MockSettingsApi, SETTINGS_API } from './core/api/settings';
import { FEES_API, MockFeesApi } from './core/api/fees';
import { TIMETABLE_API, MockTimetableApi } from './core/api/timetable';
import { EXAMS_API, MockExamsApi } from './core/api/exams';
import { MockTransportApi, TRANSPORT_API } from './core/api/transport';

@Injectable()
export class SchooledTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    let route = snapshot.root;
    while (route.firstChild) route = route.firstChild;
    const pageTitle = route.data['title'] as string | undefined;
    this.title.setTitle(pageTitle ? `${pageTitle} | Schooled` : 'Schooled | School Management System');
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: TitleStrategy, useClass: SchooledTitleStrategy },
    { provide: SESSION_API, useClass: MockSessionApi },
    { provide: DASHBOARD_API, useClass: MockDashboardApi },
    { provide: STUDENT_API, useClass: MockStudentApi },
    { provide: NOTICES_API, useClass: MockNoticesApi },
    { provide: NOTIFICATIONS_API, useClass: MockNotificationsApi },
    { provide: PARENT_API, useClass: MockParentApi },
    { provide: ACADEMICS_API, useClass: MockAcademicsApi },
    { provide: ATTENDANCE_API, useClass: MockAttendanceApi },
    { provide: SETTINGS_API, useClass: MockSettingsApi },
    { provide: FEES_API, useClass: MockFeesApi },
    { provide: TIMETABLE_API, useClass: MockTimetableApi },
    { provide: EXAMS_API, useClass: MockExamsApi },
    { provide: TRANSPORT_API, useClass: MockTransportApi },
  ]
};
