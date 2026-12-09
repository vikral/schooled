import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EXAMS_API, MockExamsApi } from '../../core/api/exams';
import { MockSessionApi, SESSION_API } from '../../core/api/session';
import { Exams } from './exams';

describe('Exams component', () => {
  it('preserves unsaved marks across pagination and saves all edited pages together', async () => {
    TestBed.configureTestingModule({
      imports: [Exams],
      providers: [
        provideRouter([]),
        { provide: SESSION_API, useClass: MockSessionApi },
        { provide: EXAMS_API, useClass: MockExamsApi },
      ],
    });
    await TestBed.inject(SESSION_API).login({
      schoolCode: 'dps',
      email: 'teacher@schooled.test',
      password: 'SchoolDemo2026',
    });

    const fixture = TestBed.createComponent(Exams);
    const el = fixture.nativeElement as HTMLElement;
    const component = fixture.componentInstance as unknown as {
      busy: () => boolean;
      page: () => number;
      marks: () => { items: { id: string; score: number | null; absent: boolean }[] } | null;
      updateScore: (mark: unknown, score: number | null) => void;
      changePage: (page: number) => void;
      saveMarks: () => void;
    };

    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(component.busy()).toBe(false);
      expect(component.marks()?.items.length).toBeGreaterThan(0);
    });

    const page1First = component.marks()!.items[0];
    component.updateScore(page1First, 91);

    component.changePage(2);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(component.busy()).toBe(false);
      expect(component.page()).toBe(2);
    });
    component.changePage(1);
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(component.busy()).toBe(false);
      expect(component.page()).toBe(1);
      expect(component.marks()?.items[0].score).toBe(91);
    });

    component.saveMarks();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(component.busy()).toBe(false);
      expect(el.querySelector('.exam-success')?.textContent).toContain('Marks saved.');
    });
  });
});
