import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FEES_API, MockFeesApi } from '../../core/api/fees';
import { NOTICES_API, MockNoticesApi } from '../../core/api/notices';
import { MockParentApi, PARENT_API } from '../../core/api/parent';
import { MockSessionApi, SESSION_API } from '../../core/api/session';
import { FeeSettingsView } from '../fees/settings';
import { ParentPortal } from './parent';

describe('ParentPortal and FeeSettingsView integration', () => {
  it('links ParentPortal to Transport with active studentId', async () => {
    TestBed.configureTestingModule({
      imports: [ParentPortal],
      providers: [
        provideRouter([]),
        { provide: SESSION_API, useClass: MockSessionApi },
        { provide: PARENT_API, useClass: MockParentApi },
        { provide: FEES_API, useClass: MockFeesApi },
        { provide: NOTICES_API, useClass: MockNoticesApi },
      ],
    });
    await TestBed.inject(SESSION_API).login({
      schoolCode: 'dps',
      email: 'parent@schooled.test',
      password: 'SchoolDemo2026',
    });

    const fixture = TestBed.createComponent(ParentPortal);
    await vi.waitFor(() => {
      fixture.detectChanges();
      const links = [...(fixture.nativeElement as HTMLElement).querySelectorAll('nav.family-links a')]
        .map(link => ({ text: link.textContent?.trim(), href: link.getAttribute('href') }));
      expect(links).toContainEqual({
        text: 'School transport',
        href: '/transport?studentId=00000000-0000-4000-8001-000000000001',
      });
      expect(links).toContainEqual({ text: 'Timetable', href: '/timetable' });
    });
  });

  it('loads all school students in FeeSettingsView concessions instead of truncating at 8', async () => {
    TestBed.configureTestingModule({
      imports: [FeeSettingsView],
      providers: [
        { provide: SESSION_API, useClass: MockSessionApi },
        { provide: FEES_API, useClass: MockFeesApi },
      ],
    });
    await TestBed.inject(SESSION_API).login({
      schoolCode: 'dps',
      email: 'admin@schooled.test',
      password: 'SchoolDemo2026',
    });

    const fixture = TestBed.createComponent(FeeSettingsView);
    fixture.componentRef.setInput('resource', 'concessions');
    await vi.waitFor(() => {
      fixture.detectChanges();
      const options = (fixture.nativeElement as HTMLElement).querySelectorAll('select[name="student"] option');
      expect(options.length).toBeGreaterThan(200);
    }, { timeout: 10000 });
  });
});
