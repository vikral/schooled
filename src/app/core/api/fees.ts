import { Injectable, InjectionToken, inject } from '@angular/core';
import { MockSchoolBridge } from './school-data';
import { SESSION_API } from './session';
import { paginate } from './pagination';
import type { Page } from './pagination';
import type { Role, Session } from './session';
import { classLabel, roster, sectionLabel } from './students';

export interface FeeStudent {
  id: string;
  name: string;
  admissionNumber: string;
  classLabel: string;
  guardian: string;
  admissionDate: string;
}
export const FEES_CHILDREN: readonly FeeStudent[] = [
  { id: '00000000-0000-4000-8001-000000000001', name: 'Kabir Singh', admissionNumber: 'DPS-0001', classLabel: '1-A', guardian: 'Rajesh Singh', admissionDate: '2026-04-01' },
  { id: '00000000-0000-4000-8001-000000000002', name: 'Diya Patel', admissionNumber: 'DPS-0002', classLabel: '1-B', guardian: 'Rajesh Singh', admissionDate: '2026-08-10' },
];

export type PaymentMethod = 'cash' | 'bank_transfer' | 'upi' | 'razorpay';
export type PaymentStatus = 'successful' | 'partially_refunded' | 'refunded' | 'reversed';
export interface FeeDue {
  id: string;
  studentId: string;
  head: string;
  dueDate: string;
  amountPaise: number;
  concessionPaise: number;
  finePaise: number;
  balancePaise: number;
  status: 'paid' | 'due' | 'overdue';
}
export interface FeePayment {
  id: string;
  studentId: string;
  amountPaise: number;
  method: PaymentMethod;
  status: PaymentStatus;
  receiptNumber: string;
  date: string;
  refundedPaise: number;
  allocations: readonly { dueId: string; amountPaise: number }[];
}
export interface FeeAdjustment { id: string; paymentId: string; amountPaise: number; reason: string; kind: 'refund' | 'reversal' }
export interface FeeDefaulter { student: FeeStudent; overduePaise: number; oldestDue: string }
export interface FeeSummary { original: number; concession: number; fine: number; paid: number; balance: number }
export interface FeeDashboardPayment {
  id: string;
  studentId: string;
  student: string;
  classLabel: string;
  receiptNumber: string;
  note: string;
  amountPaise: number;
  status: PaymentStatus;
}
export interface FeeOverview {
  collectedPaise: number;
  paymentsThisMonth: number;
  outstandingPaise: number;
  pendingStudents: number;
  monthlyCollections: readonly { month: string; amountPaise: number }[];
  recentPayments: readonly FeeDashboardPayment[];
}
export type CheckoutStatus = 'pending' | 'successful' | 'failed' | 'cancelled';
export interface FeeCheckout { id: string; studentId: string; amountPaise: number; status: CheckoutStatus; paymentId?: string }
export type FeeResource = 'fee-heads' | 'fee-structures' | 'installments' | 'concessions' | 'reminders';
export interface FeeSettings {
  'fee-heads': { name: string; active: boolean };
  'fee-structures': { name: string; classId: string; yearId: string; amountPaise: number };
  installments: { structureId: string; dueDate: string; amountPaise: number };
  concessions: { studentId: string; amountPaise: number; reason: string };
  reminders: { studentId: string; channel: 'whatsapp' | 'email' | 'sms'; status: 'queued' | 'sent' };
}
export type Identified<T> = T & { id: string };
export interface FeesApi {
  students(q: string, page: number, className?: string, pageSize?: number): Promise<Page<FeeStudent>>;
  dues(studentId: string, page: number, overdueOnly?: boolean): Promise<Page<FeeDue>>;
  defaulters(page: number): Promise<Page<FeeDefaulter>>;
  overview(): Promise<FeeOverview>;
  dueSummary(studentId: string): Promise<FeeSummary>;
  payments(studentId: string, page: number): Promise<Page<FeePayment>>;
  receipt(paymentId: string): Promise<FeePayment>;
  collect(studentId: string, amountPaise: number, method: Exclude<PaymentMethod, 'razorpay'>, key: string): Promise<FeePayment>;
  refund(paymentId: string, amountPaise: number, reason: string, key: string): Promise<FeeAdjustment>;
  reverse(paymentId: string, reason: string, key: string): Promise<FeeAdjustment>;
  checkout(studentId: string, amountPaise: number, key: string): Promise<FeeCheckout>;
  completeCheckout(id: string, outcome: Exclude<CheckoutStatus, 'pending'>, key: string): Promise<FeeCheckout>;
  settings<K extends FeeResource>(resource: K, page: number, pageSize?: number): Promise<Page<Identified<FeeSettings[K]>>>;
  save<K extends FeeResource>(resource: K, input: FeeSettings[K], id?: string): Promise<Identified<FeeSettings[K]>>;
}

export const FEES_API = new InjectionToken<FeesApi>('Fees API');
const workers: readonly Role[] = ['admin', 'accountant'];
const readers: readonly Role[] = ['admin', 'accountant', 'parent'];
type DuesRow = Omit<FeeDue, 'status' | 'balancePaise'> & { paidPaise: number; installmentId?: string };
type SchoolFees = {
  students: FeeStudent[];
  dues: DuesRow[];
  payments: FeePayment[];
  adjustments: FeeAdjustment[];
  checkouts: FeeCheckout[];
  settings: { [K in FeeResource]: Identified<FeeSettings[K]>[] };
  attempts: Map<string, { signature: string; result: unknown }>;
};
const schoolDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
const today = () => schoolDate.format(new Date());
const id = () => crypto.randomUUID();
const validatePaise = (amount: number) => {
  if (!Number.isSafeInteger(amount) || amount < 1) throw new Error('Enter a positive amount with no more than two decimal places.');
};

@Injectable()
export class MockFeesApi implements FeesApi {
  private readonly session = inject(SESSION_API);
  private readonly bridge = inject(MockSchoolBridge, { optional: true });
  private readonly schools = new Map<string, SchoolFees>();

  async students(q: string, page: number, className?: string, pageSize?: number): Promise<Page<FeeStudent>> {
    const [user, school] = await this.scope(readers);
    const term = q.trim().toLowerCase();
    return paginate(school.students.filter(student =>
      this.canRead(user, school, student.id) &&
      (!className || student.classLabel.startsWith(`${className}-`)) &&
      `${student.name} ${student.admissionNumber}`.toLowerCase().includes(term),
    ), page, pageSize ?? (className ? 100 : 8));
  }

  async dues(studentId: string, page: number, overdueOnly = false): Promise<Page<FeeDue>> {
    const [user, school] = await this.scope(readers);
    this.student(user, school, studentId);
    return paginate(this.dueRows(school, studentId).map(row => this.present(row)).filter(row => overdueOnly ? row.status === 'overdue' : row.balancePaise > 0), page, 6);
  }

  async defaulters(page: number): Promise<Page<FeeDefaulter>> {
    const [, school] = await this.scope(workers);
    const totals = new Map<string, { overduePaise: number; oldestDue: string }>();
    for (const row of school.dues) {
      const due = this.present(row);
      if (due.status !== 'overdue') continue;
      const previous = totals.get(row.studentId);
      totals.set(row.studentId, {
        overduePaise: (previous?.overduePaise ?? 0) + due.balancePaise,
        oldestDue: previous && previous.oldestDue < due.dueDate ? previous.oldestDue : due.dueDate,
      });
    }
    const result = school.students.flatMap(student => {
      const total = totals.get(student.id);
      return total ? [{ student, ...total }] : [];
    }).sort((a, b) => a.oldestDue.localeCompare(b.oldestDue) || b.overduePaise - a.overduePaise || a.student.name.localeCompare(b.student.name));
    return paginate(result, page, 10);
  }

  async overview(): Promise<FeeOverview> {
    const [, school] = await this.scope(['admin']);
    const currentMonth = today().slice(0, 7);
    const netAmount = (payment: FeePayment) =>
      payment.status === 'reversed' ? 0 : payment.amountPaise - payment.refundedPaise;
    const current = new Date(currentMonth + '-01T12:00:00Z');
    const monthlyCollections = Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - 5 + index, 1));
      const key = monthDate.toISOString().slice(0, 7);
      const month = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(monthDate);
      const amountPaise = school.payments
        .filter(payment => payment.date.slice(0, 7) === key)
        .reduce((total, payment) => total + netAmount(payment), 0);
      return { month, amountPaise };
    });
    const monthPayments = school.payments.filter(payment =>
      payment.date.slice(0, 7) === currentMonth && netAmount(payment) > 0,
    );
    const balances = school.dues.map(due => this.present(due)).filter(due => due.balancePaise > 0);
    const studentById = new Map(school.students.map(student => [student.id, student]));
    const recentPayments = [...school.payments]
      .sort((left, right) => right.date.localeCompare(left.date) || right.receiptNumber.localeCompare(left.receiptNumber))
      .slice(0, 5)
      .flatMap(payment => {
        const student = studentById.get(payment.studentId);
        if (!student) return [];
        const method = payment.method === 'upi' ? 'UPI' :
          payment.method === 'bank_transfer' ? 'Bank transfer' :
            payment.method === 'razorpay' ? 'Online' : 'Cash';
        const date = new Intl.DateTimeFormat('en-IN', {
          day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
        }).format(new Date(payment.date + 'T12:00:00Z'));
        return [{
          id: payment.id,
          studentId: student.id,
          student: student.name,
          classLabel: student.classLabel,
          receiptNumber: payment.receiptNumber,
          note: `${method} · ${date} · ${payment.receiptNumber}`,
          amountPaise: payment.amountPaise,
          status: payment.status,
        }];
      });

    return {
      collectedPaise: monthPayments.reduce((total, payment) => total + netAmount(payment), 0),
      paymentsThisMonth: monthPayments.length,
      outstandingPaise: balances.reduce((total, due) => total + due.balancePaise, 0),
      pendingStudents: new Set(balances.map(due => due.studentId)).size,
      monthlyCollections,
      recentPayments,
    };
  }

  async dueSummary(studentId: string): Promise<FeeSummary> {
    const [user, school] = await this.scope(readers);
    this.student(user, school, studentId);
    const total: FeeSummary = { original: 0, concession: 0, fine: 0, paid: 0, balance: 0 };
    for (const row of this.dueRows(school, studentId)) {
      const due = this.present(row);
      if (!due.balancePaise) continue;
      total.original += due.amountPaise;
      total.concession += due.concessionPaise;
      total.fine += due.finePaise;
      total.paid += row.paidPaise;
      total.balance += due.balancePaise;
    }
    return total;
  }

  async payments(studentId: string, page: number): Promise<Page<FeePayment>> {
    const [user, school] = await this.scope(readers);
    this.student(user, school, studentId);
    return paginate(school.payments.filter(payment => payment.studentId === studentId).map(payment => structuredClone(payment)), page, 6);
  }

  async receipt(paymentId: string): Promise<FeePayment> {
    const [user, school] = await this.scope(readers);
    const payment = this.payment(user, school, paymentId);
    return structuredClone(payment);
  }

  async collect(studentId: string, amountPaise: number, method: Exclude<PaymentMethod, 'razorpay'>, key: string): Promise<FeePayment> {
    const [user, school] = await this.scope(workers);
    this.student(user, school, studentId);
    return this.once(school, key, ['collect', studentId, amountPaise, method], () => this.record(school, studentId, amountPaise, method));
  }

  async refund(paymentId: string, amountPaise: number, reason: string, key: string): Promise<FeeAdjustment> {
    const [user, school] = await this.scope(workers);
    const payment = this.payment(user, school, paymentId);
    return this.once(school, key, ['refund', paymentId, amountPaise, reason], () => {
      validatePaise(amountPaise);
      if (payment.status === 'reversed' || amountPaise > payment.amountPaise - payment.refundedPaise) {
        throw new Error('Refund exceeds the refundable amount.');
      }
      this.restore(school, payment, payment.refundedPaise, amountPaise);
      payment.refundedPaise += amountPaise;
      payment.status = payment.refundedPaise === payment.amountPaise ? 'refunded' : 'partially_refunded';
      return this.adjust(school, paymentId, amountPaise, reason, 'refund');
    }, reason);
  }

  async reverse(paymentId: string, reason: string, key: string): Promise<FeeAdjustment> {
    const [user, school] = await this.scope(workers);
    const payment = this.payment(user, school, paymentId);
    return this.once(school, key, ['reverse', paymentId, reason], () => {
      if (payment.status !== 'successful') throw new Error('Only an unadjusted payment can be reversed.');
      this.restore(school, payment, 0, payment.amountPaise);
      payment.status = 'reversed';
      return this.adjust(school, paymentId, payment.amountPaise, reason, 'reversal');
    }, reason);
  }

  async checkout(studentId: string, amountPaise: number, key: string): Promise<FeeCheckout> {
    const [user, school] = await this.scope(['parent']);
    this.student(user, school, studentId);
    return this.once(school, key, ['checkout', studentId, amountPaise], () => {
      validatePaise(amountPaise);
      if (amountPaise > this.balance(school, studentId)) throw new Error('Amount exceeds the remaining balance.');
      const result: FeeCheckout = { id: id(), studentId, amountPaise, status: 'pending' };
      school.checkouts.push(result);
      return result;
    });
  }

  async completeCheckout(checkoutId: string, outcome: Exclude<CheckoutStatus, 'pending'>, key: string): Promise<FeeCheckout> {
    const [user, school] = await this.scope(['parent']);
    const checkout = school.checkouts.find(candidate => candidate.id === checkoutId);
    if (!checkout || !this.canRead(user, school, checkout.studentId)) throw new Error('Checkout not found.');
    return this.once(school, key, ['complete', checkoutId, outcome], () => {
      if (checkout.status !== 'pending') throw new Error('This checkout already has an outcome.');
      if (outcome === 'successful') {
        checkout.paymentId = this.record(school, checkout.studentId, checkout.amountPaise, 'razorpay').id;
      }
      checkout.status = outcome;
      return checkout;
    });
  }

  async settings<K extends FeeResource>(resource: K, page: number, pageSize = 8): Promise<Page<Identified<FeeSettings[K]>>> {
    const [, school] = await this.scope(workers);
    return paginate(school.settings[resource].map(row => structuredClone(row)), page, pageSize);
  }

  async save<K extends FeeResource>(resource: K, input: FeeSettings[K], recordId?: string): Promise<Identified<FeeSettings[K]>> {
    const [user, school] = await this.scope(workers);
    const records = school.settings[resource];
    const index = recordId ? records.findIndex(record => record.id === recordId) : -1;
    if (recordId && index < 0) throw new Error('Fee record not found.');
    if ('name' in input && !input.name.trim()) throw new Error('Enter a name.');
    if ('amountPaise' in input) validatePaise(input.amountPaise);
    if ('classId' in input && (!/^(?:[1-9]|1[0-2])$/.test(input.classId) || !input.yearId.trim())) {
      throw new Error('Choose a class and an academic year.');
    }
    if ('classId' in input && recordId) {
      const previous = school.settings['fee-structures'].find(row => row.id === recordId);
      const installments = school.settings.installments.filter(row => row.structureId === recordId);
      const scheduled = installments.reduce((total, row) => total + row.amountPaise, 0);
      if (scheduled > input.amountPaise) throw new Error('The fee structure cannot be less than its scheduled installments.');
      if (installments.length && previous && (previous.classId !== input.classId || previous.yearId !== input.yearId)) {
        throw new Error('Class and year cannot change after installments are scheduled.');
      }
    }
    if ('studentId' in input) this.student(user, school, input.studentId);
    if ('reason' in input && !input.reason.trim()) throw new Error('Enter a reason for the concession.');
    if ('structureId' in input) this.billInstallment(school, input, recordId);
    const result = { ...input, id: recordId ?? id() };
    if (index < 0) records.unshift(result);
    else records[index] = result;
    if ('structureId' in input) this.rebuildInstallment(school, { ...input, id: result.id });
    if ('reason' in input) this.applyConcessions(school, input.studentId);
    return structuredClone(result);
  }

  private async scope(roles: readonly Role[]): Promise<[Session, SchoolFees]> {
    const user = this.session.current();
    await new Promise(resolve => setTimeout(resolve, 100));
    if (!user || this.session.current() !== user || !roles.includes(user.role)) throw new Error('You do not have access to this fee record.');
    let school = this.schools.get(user.school_id);
    if (!school) {
      school = this.seed(user.school_id);
      this.schools.set(user.school_id, school);
    }
    this.syncStudents(user.school_id, school);
    return [user, school];
  }

  private syncStudents(schoolId: string, school: SchoolFees): void {
    if (!this.bridge) return;
    const known = new Set(school.students.map(student => student.id));
    for (const added of this.bridge.getAddedStudents(schoolId)) {
      if (known.has(added.id)) continue;
      const student: FeeStudent = {
        id: added.id,
        name: added.name,
        admissionNumber: added.admissionNumber,
        classLabel: added.classLabel,
        guardian: added.guardian,
        admissionDate: added.admissionDate,
      };
      school.students.push(student);
      known.add(student.id);
      for (const structure of school.settings['fee-structures']) {
        if (!student.classLabel.startsWith(structure.classId + '-')) continue;
        for (const installment of school.settings.installments) {
          if (installment.structureId !== structure.id || installment.dueDate < student.admissionDate) continue;
          school.dues.push({
            id: id(),
            installmentId: installment.id,
            studentId: student.id,
            head: 'Tuition fee',
            dueDate: installment.dueDate,
            amountPaise: installment.amountPaise,
            concessionPaise: 0,
            finePaise: 0,
            paidPaise: 0,
          });
        }
      }
    }
    for (const student of school.students) {
      const nextClass = this.bridge.getStudentClass(schoolId, student.id);
      if (nextClass) student.classLabel = nextClass;
      const nextGuardian = this.bridge.getStudentGuardian(schoolId, student.id);
      if (nextGuardian) student.guardian = nextGuardian;
    }
  }

  private canRead(user: Session, school: SchoolFees, studentId: string): boolean {
    return school.students.some(student => student.id === studentId) &&
      (user.role !== 'parent' || FEES_CHILDREN.some(child => child.id === studentId));
  }

  private student(user: Session, school: SchoolFees, studentId: string): void {
    if (!this.canRead(user, school, studentId)) throw new Error('Student not found in this workspace.');
  }

  private payment(user: Session, school: SchoolFees, paymentId: string): FeePayment {
    const payment = school.payments.find(candidate => candidate.id === paymentId);
    if (!payment || !this.canRead(user, school, payment.studentId)) throw new Error('Receipt not found.');
    return payment;
  }

  private dueRows(school: SchoolFees, studentId: string): DuesRow[] {
    return school.dues.filter(row => row.studentId === studentId).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  private present(row: DuesRow): FeeDue {
    if (!row.finePaise && row.head === 'Tuition fee' && row.dueDate < today() && row.paidPaise < row.amountPaise - row.concessionPaise) {
      row.finePaise = 10000;
    }
    const balancePaise = Math.max(0, row.amountPaise - row.concessionPaise + row.finePaise - row.paidPaise);
    return {
      id: row.id, studentId: row.studentId, head: row.head, dueDate: row.dueDate, amountPaise: row.amountPaise,
      concessionPaise: row.concessionPaise, finePaise: row.finePaise, balancePaise,
      status: balancePaise === 0 ? 'paid' : row.dueDate < today() ? 'overdue' : 'due',
    };
  }

  private balance(school: SchoolFees, studentId: string): number {
    return this.dueRows(school, studentId).reduce((sum, due) => sum + this.present(due).balancePaise, 0);
  }

  private record(school: SchoolFees, studentId: string, amountPaise: number, method: PaymentMethod): FeePayment {
    validatePaise(amountPaise);
    if (amountPaise > this.balance(school, studentId)) throw new Error('Amount exceeds the remaining balance.');
    let remaining = amountPaise;
    const allocations: { dueId: string; amountPaise: number }[] = [];
    for (const due of this.dueRows(school, studentId)) {
      if (!remaining) break;
      const allocated = Math.min(remaining, this.present(due).balancePaise);
      if (!allocated) continue;
      due.paidPaise += allocated;
      remaining -= allocated;
      allocations.push({ dueId: due.id, amountPaise: allocated });
    }
    const payment: FeePayment = {
      id: id(), studentId, amountPaise, method, status: 'successful',
      receiptNumber: 'R-' + (1 + school.payments.reduce((latest, row) => Math.max(latest, Number(row.receiptNumber.slice(2))), 20817)),
      date: today(), refundedPaise: 0, allocations,
    };
    school.payments.unshift(payment);
    return payment;
  }

  private restore(school: SchoolFees, payment: FeePayment, prior: number, amount: number): void {
    let skipped = prior;
    let remaining = amount;
    for (const allocation of [...payment.allocations].reverse()) {
      const excluded = Math.min(skipped, allocation.amountPaise);
      skipped -= excluded;
      const restore = Math.min(remaining, allocation.amountPaise - excluded);
      const due = school.dues.find(row => row.id === allocation.dueId);
      if (due) due.paidPaise -= restore;
      remaining -= restore;
    }
  }

  private adjust(school: SchoolFees, paymentId: string, amountPaise: number, reason: string, kind: FeeAdjustment['kind']): FeeAdjustment {
    const result = { id: id(), paymentId, amountPaise, reason: reason.trim(), kind };
    school.adjustments.unshift(result);
    return result;
  }

  private once<T>(school: SchoolFees, key: string, input: unknown[], work: () => T, reason?: string): T {
    if (!key.trim()) throw new Error('Payment request key is required.');
    if (reason !== undefined && !reason.trim()) throw new Error('Enter the reason for the adjustment.');
    const signature = JSON.stringify(input);
    const previous = school.attempts.get(key);
    if (previous) {
      if (previous.signature !== signature) throw new Error('This request key was used for a different action.');
      return structuredClone(previous.result) as T;
    }
    const result = structuredClone(work());
    school.attempts.set(key, { signature, result });
    return structuredClone(result);
  }

  private applyConcessions(school: SchoolFees, studentId: string): void {
    let balance = school.settings.concessions.filter(row => row.studentId === studentId).reduce((sum, row) => sum + row.amountPaise, 0);
    for (const due of this.dueRows(school, studentId).filter(row => row.head === 'Tuition fee')) {
      const eligible = Math.max(0, due.amountPaise - due.paidPaise);
      due.concessionPaise = Math.min(balance, eligible);
      balance -= due.concessionPaise;
    }
  }

  private billInstallment(school: SchoolFees, input: FeeSettings['installments'], installmentId: string | undefined): void {
    const structure = school.settings['fee-structures'].find(record => record.id === input.structureId);
    if (!structure) throw new Error('Choose an existing fee structure.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate) || Number.isNaN(Date.parse(input.dueDate)) ||
      new Date(input.dueDate).toISOString().slice(0, 10) !== input.dueDate) {
      throw new Error('Enter a valid due date.');
    }
    if (installmentId && school.dues.some(row => row.installmentId === installmentId && (
      row.paidPaise || school.payments.some(payment => payment.allocations.some(allocation => allocation.dueId === row.id))
    ))) throw new Error('A billed installment with payment history cannot be changed.');
    const scheduled = school.settings.installments.filter(row => row.structureId === structure.id && row.id !== installmentId);
    if (scheduled.reduce((total, row) => total + row.amountPaise, 0) + input.amountPaise > structure.amountPaise) {
      throw new Error('Installments cannot exceed the fee structure total.');
    }
  }

  private rebuildInstallment(school: SchoolFees, installment: Identified<FeeSettings['installments']>): void {
    const structure = school.settings['fee-structures'].find(record => record.id === installment.structureId);
    if (!structure) return;
    school.dues = school.dues.filter(row => row.installmentId !== installment.id);
    const eligible = school.students.filter(student => student.classLabel.startsWith(structure.classId + '-') && student.admissionDate <= installment.dueDate);
    school.dues.push(...eligible.map(student => ({
      id: id(), installmentId: installment.id, studentId: student.id, head: 'Tuition fee', dueDate: installment.dueDate,
      amountPaise: installment.amountPaise, concessionPaise: 0, finePaise: 0, paidPaise: 0,
    })));
    for (const student of eligible) this.applyConcessions(school, student.id);
  }

  private seed(schoolId: string): SchoolFees {
    const primary = schoolId === '3196776c-c975-405f-a221-29de31943cd8';
    const structureId = '7e9de813-8d07-41b5-846e-2957914f1220';
    const students = primary ? roster(schoolId).map(student => FEES_CHILDREN.find(child => student.id === child.id) ?? ({
      id: student.id, name: student.name, admissionNumber: student.admissionNumber,
      classLabel: `${classLabel(student.classId)}-${sectionLabel(student.sectionId)}`,
      guardian: 'On school record', admissionDate: '2026-04-01',
    })) : [];
    const settings: SchoolFees['settings'] = {
      'fee-heads': primary ? ['Tuition fee', 'Transport fee', 'Activity fee'].map(name => ({ id: id(), name, active: true })) : [],
      'fee-structures': primary ? [{ id: structureId, name: 'Class 1 · Term 3', classId: '1', yearId: '2026–27', amountPaise: 1250000 }] : [],
      installments: primary ? [{ id: id(), structureId, dueDate: '2026-11-30', amountPaise: 1250000 }] : [],
      concessions: primary ? [{ id: id(), studentId: students[1].id, amountPaise: 50000, reason: 'Younger sibling tuition concession' }] : [],
      reminders: [],
    };
    const dues: DuesRow[] = students.filter(student => student.classLabel.startsWith('1-')).flatMap(student => [
      { head: 'Tuition fee', amountPaise: 950000, dueDate: '2026-11-30' },
      { head: 'Transport fee', amountPaise: 200000, dueDate: '2026-11-30' },
      { head: 'Activity fee', amountPaise: 100000, dueDate: '2026-11-30' },
    ].filter(row => row.dueDate >= student.admissionDate).map(row => ({
      ...row, id: id(), installmentId: settings.installments[0]?.id, studentId: student.id, finePaise: 0,
      paidPaise: 0, concessionPaise: 0,
    })));
    const payments: FeePayment[] = [];
    if (primary) {
      for (const item of [
        { date: '2026-08-28', dueDate: '2026-08-31', amountPaise: 1250000, receiptNumber: 'R-20817', method: 'upi' },
        { date: '2026-04-06', dueDate: '2026-04-30', amountPaise: 1400000, receiptNumber: 'R-20144', method: 'bank_transfer' },
      ] as const) {
        const dueId = id();
        dues.push({
          id: dueId, head: 'Tuition fee', studentId: students[0].id, dueDate: item.dueDate,
          amountPaise: item.amountPaise, concessionPaise: 0, finePaise: 0, paidPaise: item.amountPaise,
        });
        payments.push({
          id: id(), studentId: students[0].id, status: 'successful', date: item.date, method: item.method,
          amountPaise: item.amountPaise, receiptNumber: item.receiptNumber, refundedPaise: 0,
          allocations: [{ dueId, amountPaise: item.amountPaise }],
        });
      }
    }
    const school: SchoolFees = { students, dues, settings, payments, adjustments: [], checkouts: [], attempts: new Map() };
    if (primary) this.applyConcessions(school, students[1].id);
    return school;
  }
}
