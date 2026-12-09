import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { FEES_API } from '../../core/api/fees';
import type { CheckoutStatus, FeeCheckout, FeeDefaulter, FeeDue, FeePayment, FeeResource, FeeStudent, FeeSummary, PaymentMethod } from '../../core/api/fees';
import type { Page } from '../../core/api/pagination';
import { SESSION_API } from '../../core/api/session';
import { TRANSPORT_API } from '../../core/api/transport';
import { Pagination } from '../../shared/ui/pagination';
import { FeeSettingsView } from './settings';
import { money, toPaise } from './money';

type View = 'collect' | 'dues' | 'defaulters' | FeeResource;
const labels: Record<PaymentMethod, string> = { upi: 'UPI', cash: 'Cash', bank_transfer: 'Bank transfer', razorpay: 'Razorpay' };

@Component({
  imports: [DatePipe, FormsModule, Pagination, FeeSettingsView],
  templateUrl: './fees.html',
  styleUrl: './fees.css',
})
export class Fees {
  private readonly api = inject(FEES_API);
  private readonly route = inject(ActivatedRoute);
  private readonly session = inject(SESSION_API);
  private readonly transportApi = inject(TRANSPORT_API);
  protected readonly parent = computed(() => this.session.current()?.role === 'parent');
  protected readonly tabs: readonly { id: View; title: string }[] = [
    { id: 'collect', title: 'Collect fee' }, { id: 'dues', title: 'Outstanding dues' }, { id: 'defaulters', title: 'Defaulters' },
    { id: 'fee-heads', title: 'Fee heads' }, { id: 'fee-structures', title: 'Fee structures' },
    { id: 'installments', title: 'Installments' }, { id: 'concessions', title: 'Concessions' }, { id: 'reminders', title: 'Reminders' },
  ];
  protected readonly view = signal<View>('collect');
  protected readonly heading = computed(() =>
    this.parent() ? 'School fees' : this.tabs.find(tab => tab.id === this.view())?.title ?? 'Fees',
  );
  protected readonly configuration = computed<FeeResource | null>(() => {
    const view = this.view();
    return view === 'collect' || view === 'dues' || view === 'defaulters' ? null : view;
  });
  protected readonly methods = ['upi', 'cash', 'bank_transfer'] as const;
  protected readonly paymentMethod = signal<(typeof this.methods)[number]>('upi');
  protected readonly students = signal<Page<FeeStudent> | null>(null);
  protected readonly defaulters = signal<Page<FeeDefaulter> | null>(null);
  protected readonly selected = signal<FeeStudent | null>(null);
  protected readonly dues = signal<Page<FeeDue> | null>(null);
  protected readonly payments = signal<Page<FeePayment> | null>(null);
  protected readonly summary = signal<FeeSummary | null>(null);
  protected readonly studentUsesBus = signal(false);
  protected readonly transportLookupError = signal(false);
  protected readonly receipt = signal<FeePayment | null>(null);
  protected readonly activeCheckout = signal<FeeCheckout | null>(null);
  protected readonly requiresStudentSelection = computed(() => {
    const role = this.session.current()?.role;
    return role === 'accountant' || role === 'admin';
  });
  protected readonly classOptions = ['Nursery', 'LKG', 'UKG', ...Array.from({ length: 12 }, (_, index) => String(index + 1))];
  protected readonly classStudents = signal<readonly FeeStudent[] | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly money = money;
  protected query = '';
  protected selectedClass = '';
  protected studentSearch = '';
  protected amount = '';
  protected refundAmount = '';
  protected reason = '';
  protected adjustment: 'refund' | 'reverse' = 'refund';

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const admissionNumber = params.get('admissionNumber') ?? '';
      const studentId = params.get('studentId');
      if (admissionNumber !== this.query || (studentId && studentId !== this.selected()?.id)) {
        this.selected.set(null);
      }
      this.query = admissionNumber;
      void this.find(1, studentId);
    });
  }

  protected methodLabel(method: PaymentMethod): string { return labels[method]; }
  protected statusLabel(status: FeePayment['status']): string { return status === 'successful' ? 'Paid' : status.replaceAll('_', ' '); }
  protected initials(name: string): string { return name.split(' ').map(word => word[0]).slice(0, 2).join(''); }

  protected find(page: number, requestedId: string | null = null): Promise<void> {
    return this.run(async () => {
      const result = await this.api.students(this.query, page);
      this.students.set(result);
      const requested = requestedId ?? this.selected()?.id ?? this.route.snapshot.queryParamMap.get('studentId');
      const match = result.items.find(student => student.id === requested);
      await this.selectStudent(match ?? (this.requiresStudentSelection() && !this.query.trim() ? null : result.items[0] ?? null));
    });
  }

  protected chooseClass(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedClass = select.value;
    this.studentSearch = '';
    this.classStudents.set(null);
    void this.run(async () => {
      await this.selectStudent(null);
      if (this.selectedClass) this.classStudents.set((await this.api.students('', 1, this.selectedClass)).items);
      else this.classStudents.set([]);
    });
  }

  protected classStudentMatches(): readonly FeeStudent[] {
    const term = this.studentSearch.trim().toLowerCase();
    return (this.classStudents() ?? []).filter(student =>
      `${student.name} ${student.admissionNumber}`.toLowerCase().includes(term),
    );
  }

  protected chooseClassStudent(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const student = this.classStudents()?.find(row => row.id === select.value);
    void this.run(() => this.selectStudent(student ?? null));
  }

  protected changeStudent(): void {
    const student = this.selected();
    this.selectedClass = student?.classLabel.split('-')[0] ?? this.selectedClass;
    this.studentSearch = '';
    this.classStudents.set(null);
    void this.run(async () => {
      await this.selectStudent(null);
      if (this.selectedClass) this.classStudents.set((await this.api.students('', 1, this.selectedClass)).items);
    });
  }

  protected choose(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const student = this.students()?.items.find(row => row.id === select.value);
    void this.run(() => this.selectStudent(student ?? null));
  }

  protected selectView(view: View): void {
    if (this.busy()) return;
    this.view.set(view);
    this.error.set('');
    if (view === 'defaulters') void this.loadDefaulters(1);
    else if (!this.configuration() && this.selected()) void this.run(() => this.refresh());
  }

  protected loadDefaulters(page: number): Promise<void> {
    return this.run(async () => this.defaulters.set(await this.api.defaulters(page)));
  }

  protected viewAccount(student: FeeStudent): Promise<void> {
    return this.run(async () => {
      this.view.set('collect');
      this.query = student.admissionNumber;
      this.students.set(await this.api.students(this.query, 1));
      this.selectedClass = student.classLabel.split('-')[0];
      await this.selectStudent(student);
    });
  }

  protected loadDues(page: number): Promise<void> {
    return this.run(async () => {
      const student = this.selected();
      if (student) this.dues.set(await this.api.dues(student.id, page, this.view() === 'defaulters'));
    });
  }

  protected loadPayments(page: number): Promise<void> {
    return this.run(async () => {
      const student = this.selected();
      if (student) this.payments.set(await this.api.payments(student.id, page));
    });
  }

  protected openReceipt(id: string): Promise<void> {
    return this.run(async () => {
      this.resetAdjustment();
      this.receipt.set(await this.api.receipt(id));
    });
  }

  protected pay(studentId: string): Promise<void> {
    return this.run(async () => {
      const amount = toPaise(this.amount);
      if (this.parent()) {
        this.activeCheckout.set(await this.api.checkout(studentId, amount, crypto.randomUUID()));
      } else {
        this.resetAdjustment();
        this.receipt.set(await this.api.collect(studentId, amount, this.paymentMethod(), crypto.randomUUID()));
        await this.refresh();
        this.notice.set('Payment recorded. Receipt is ready.');
      }
    });
  }

  protected finishCheckout(checkout: FeeCheckout, outcome: Exclude<CheckoutStatus, 'pending'>): Promise<void> {
    return this.run(async () => {
      const result = await this.api.completeCheckout(checkout.id, outcome, crypto.randomUUID());
      this.activeCheckout.set(null);
      if (result.paymentId) {
        this.receipt.set(await this.api.receipt(result.paymentId));
        await this.refresh();
      }
      this.notice.set(outcome === 'successful' ? 'Test payment successful.' : outcome === 'failed' ? 'Test payment failed. No fees were charged.' : 'Test payment cancelled.');
    });
  }

  protected adjust(payment: FeePayment): Promise<void> {
    return this.run(async () => {
      if (this.adjustment === 'refund') await this.api.refund(payment.id, toPaise(this.refundAmount), this.reason, crypto.randomUUID());
      else await this.api.reverse(payment.id, this.reason, crypto.randomUUID());
      this.receipt.set(await this.api.receipt(payment.id));
      this.resetAdjustment();
      await this.refresh();
      this.notice.set('Payment adjustment recorded.');
    });
  }

  protected remind(studentId: string): Promise<void> {
    return this.run(async () => {
      await this.api.save('reminders', { studentId, channel: 'whatsapp', status: 'queued' });
      this.notice.set('Test reminder queued.');
    });
  }

  protected printReceipt(): void { window.print(); }
  protected retry(): void {
    if (this.view() === 'defaulters') void this.loadDefaulters(this.defaulters()?.pagination.page ?? 1);
    else if (this.selected()) void this.run(() => this.refresh());
    else void this.find(1);
  }

  private async selectStudent(student: FeeStudent | null): Promise<void> {
    this.selected.set(student);
    if (student) this.selectedClass = student.classLabel.split('-')[0];
    this.dues.set(null);
    this.payments.set(null);
    this.summary.set(null);
    this.receipt.set(null);
    this.activeCheckout.set(null);
    await this.refresh();
  }

  private async refresh(): Promise<void> {
    const student = this.selected();
    if (!student) return;
    const [dues, payments, summary] = await Promise.all([
      this.api.dues(student.id, 1, this.view() === 'defaulters'), this.api.payments(student.id, 1), this.api.dueSummary(student.id),
    ]);
    this.dues.set(dues);
    this.payments.set(payments);
    this.summary.set(summary);
    this.amount = summary.balance ? (summary.balance / 100).toFixed(2) : '';
    this.studentUsesBus.set(false);
    this.transportLookupError.set(false);
    if (this.parent()) {
      try {
        this.studentUsesBus.set((await this.transportApi.getStudentTransport(student.id)) !== null);
      } catch {
        this.transportLookupError.set(true);
      }
    }
  }

  private resetAdjustment(): void { this.adjustment = 'refund'; this.reason = ''; this.refundAmount = ''; }

  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try { await action(); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'Could not complete the fee request.'); }
    finally { this.busy.set(false); }
  }
}
