import { DatePipe, TitleCasePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { EXAMS_API } from '../../core/api/exams';
import type { Exam, ExamSetup, GradeBand, GradingScheme, Mark, MarkRow, ReportCard } from '../../core/api/exams';
import type { Page } from '../../core/api/pagination';
import { SESSION_API } from '../../core/api/session';
import { Pagination } from '../../shared/ui/pagination';

type View = 'exams' | 'schemes' | 'marks' | 'cards';
const views = [
  { id: 'exams', label: 'Exams' }, { id: 'schemes', label: 'Grading schemes' },
  { id: 'marks', label: 'Marks entry' }, { id: 'cards', label: 'Report cards' },
] as const;

@Component({
  imports: [DatePipe, TitleCasePipe, FormsModule, Pagination],
  templateUrl: './exams.html',
  styleUrl: './exams.css',
})
export class Exams {
  private readonly api = inject(EXAMS_API);
  private readonly route = inject(ActivatedRoute);
  protected readonly role = inject(SESSION_API).current()?.role;
  protected readonly views = views.filter(item => this.role === 'admin' ||
    (this.role === 'teacher' ? item.id === 'marks' || item.id === 'cards' : item.id === 'cards'));
  protected readonly view = signal<View>(this.views[0]?.id ?? 'cards');
  protected readonly busy = signal(true);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly setup = signal<ExamSetup | null>(null);
  protected readonly availableExams = signal<readonly Exam[]>([]);
  protected readonly availableSchemes = signal<readonly GradingScheme[]>([]);
  protected readonly examList = signal<Page<Exam> | null>(null);
  protected readonly schemeList = signal<Page<GradingScheme> | null>(null);
  protected readonly marks = signal<Page<MarkRow> | null>(null);
  protected readonly cards = signal<Page<ReportCard> | null>(null);
  protected readonly selectedCard = signal<ReportCard | null>(null);
  protected readonly page = signal(1);
  protected readonly pageSize = 8;
  protected readonly subjects = computed(() => this.setup()?.subjects ?? []);
  protected readonly activeExam = computed(() => this.availableExams().find(exam => exam.id === this.examId()));
  protected readonly examId = signal('');
  protected sectionId = '';
  protected subjectId = '';
  protected studentId = '';
  protected examForm: { id?: string; name: string; yearId: string; status: Exam['status'] } | null = null;
  protected schemeForm: { id?: string; name: string; bands: GradeBand[] } | null = null;
  protected publishing = false;
  protected schemeId = '';
  private readonly edited = new Map<string, Mark>();

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const requested = params.get('studentId');
      const children = this.setup()?.children;
      if (!children) return;
      const next = children.find(child => child.id === requested)?.id ?? children[0]?.id ?? '';
      if (next !== this.studentId) {
        this.studentId = next;
        if (this.view() === 'cards') this.filtersChanged();
      }
    });
    void this.initialize();
  }

  protected async initialize(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const setup = await this.api.setup();
      if (this.role === 'admin' || this.role === 'teacher') await this.refreshExamChoices();
      if (this.role === 'admin') await this.refreshSchemeChoices();
      this.sectionId = setup.sections[0]?.id ?? '';
      this.subjectId = setup.subjects[0]?.id ?? '';
      const requested = this.route.snapshot.queryParamMap.get('studentId');
      this.studentId = setup.children.find(child => child.id === requested)?.id ?? setup.children[0]?.id ?? '';
      this.setup.set(setup);
      await this.load();
    } catch {
      this.error.set('Exams could not be opened. Try again.');
      this.setup.set(null);
    } finally {
      this.busy.set(false);
    }
  }

  protected switchView(view: View): void {
    if (this.busy()) return;
    this.view.set(view);
    this.selectedCard.set(null);
    this.examForm = null;
    this.schemeForm = null;
    this.publishing = false;
    this.filtersChanged();
  }

  protected filtersChanged(): void {
    if (this.busy()) return;
    this.edited.clear();
    this.page.set(1);
    this.notice.set('');
    void this.run(() => this.load());
  }

  protected changePage(page: number): void {
    if (this.busy()) return;
    this.page.set(page);
    void this.run(() => this.load());
  }

  protected startExam(exam?: Exam): void {
    this.examForm = exam ? { ...exam } : { name: '', yearId: this.setup()?.years[0]?.id ?? '', status: 'draft' };
    this.error.set('');
  }

  protected saveExam(): void {
    const form = this.examForm;
    if (!form) return;
    void this.run(async () => {
      await this.api.saveExam({ name: form.name, yearId: form.yearId, status: form.status }, form.id);
      this.examForm = null;
      this.notice.set('Exam saved.');
      await this.refreshExamChoices();
      await this.load();
    });
  }

  protected startScheme(scheme?: GradingScheme): void {
    this.schemeForm = scheme ? { id: scheme.id, name: scheme.name, bands: structuredClone([...scheme.bands]) } :
      { name: '', bands: [{ label: '', minimum: 0, maximum: 100 }] };
    this.error.set('');
  }

  protected addBand(): void { this.schemeForm?.bands.push({ label: '', minimum: 0, maximum: 100 }); }
  protected removeBand(index: number): void { this.schemeForm?.bands.splice(index, 1); }
  protected saveScheme(): void {
    const form = this.schemeForm;
    if (!form) return;
    void this.run(async () => {
      await this.api.saveScheme(form.name, form.bands, form.id);
      this.schemeForm = null;
      this.notice.set('Grading scheme saved.');
      await this.refreshSchemeChoices();
      await this.load();
    });
  }

  protected updateAbsent(mark: MarkRow, absent: boolean): void {
    mark.absent = absent;
    if (absent) mark.score = null;
    this.trackEdit(mark);
  }
  protected updateScore(mark: MarkRow, score: number | null): void {
    mark.score = score;
    this.trackEdit(mark);
  }
  protected saveMarks(): void {
    const edits = [...this.edited.values()];
    if (!edits.length) { this.notice.set('There are no changes to save.'); return; }
    void this.run(async () => {
      await this.api.saveMarks(this.examId(), this.sectionId, edits);
      this.edited.clear();
      this.notice.set('Marks saved.');
      await this.load();
    });
  }

  private trackEdit(mark: MarkRow): void {
    this.edited.set(mark.id, {
      studentId: mark.studentId,
      subjectId: mark.subjectId,
      score: mark.score,
      maximum: mark.maximum,
      absent: mark.absent,
    });
  }

  protected openCard(id: string): void {
    void this.run(async () => {
      const card = await this.api.card(id);
      if (!card) throw new Error('This report card is unavailable.');
      this.selectedCard.set(card);
    });
  }

  protected print(): void { window.print(); }

  protected publish(): void {
    void this.run(async () => {
      await this.api.publish(this.examId(), this.sectionId, this.schemeId);
      this.publishing = false;
      this.notice.set('Report cards published for the selected section.');
      await this.refreshExamChoices();
      await this.load();
    });
  }

  private async refreshExamChoices(): Promise<void> {
    const exams = (await this.api.list(1, 100)).items;
    this.availableExams.set(exams);
    if (!exams.some(exam => exam.id === this.examId())) this.examId.set(exams[0]?.id ?? '');
  }

  private async refreshSchemeChoices(): Promise<void> {
    const schemes = (await this.api.schemes(1, 100)).items;
    this.availableSchemes.set(schemes);
    if (!schemes.some(scheme => scheme.id === this.schemeId)) this.schemeId = schemes[0]?.id ?? '';
  }

  private async load(): Promise<void> {
    const page = this.page();
    switch (this.view()) {
      case 'exams':
        this.examList.set(await this.api.list(page, this.pageSize));
        break;
      case 'schemes':
        this.schemeList.set(await this.api.schemes(page, this.pageSize));
        break;
      case 'marks': {
        if (!this.examId() || !this.sectionId || !this.subjectId) {
          this.marks.set(null);
          break;
        }
        const result = await this.api.marks(this.examId(), this.sectionId, this.subjectId, page, this.pageSize);
        this.marks.set({
          ...result,
          items: result.items.map(row => {
            const pending = this.edited.get(row.id);
            return pending ? { ...row, score: pending.score, absent: pending.absent } : row;
          }),
        });
        break;
      }
      case 'cards':
        this.cards.set(await this.api.cards({ page, pageSize: this.pageSize, studentId: this.studentId }));
        break;
    }
  }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'The exams request failed.'); }
    finally { this.busy.set(false); }
  }
}
