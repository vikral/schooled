import { TestBed } from '@angular/core/testing';
import { FEES_CHILDREN, MockFeesApi } from './fees';
import { schoolToday } from './attendance';
import { MockSessionApi, SESSION_API } from './session';
import type { Role } from './session';

describe('MockFeesApi', () => {
  const [first, second] = FEES_CHILDREN;
  const login = (role: Role, schoolCode = 'dps') =>
    TestBed.inject(SESSION_API).login({ schoolCode, email: role + '@schooled.test', password: 'SchoolDemo2026' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MockFeesApi, { provide: SESSION_API, useClass: MockSessionApi }],
    });
  });

  it('allocates partial payments once, preserves the receipt and restores the balance on reversal', async () => {
    await login('accountant');
    const api = TestBed.inject(MockFeesApi);
    const before = await api.dueSummary(first.id);
    const payment = await api.collect(first.id, 100000, 'upi', 'collect-1');
    expect(payment.allocations).toHaveLength(1);
    expect(await api.collect(first.id, 100000, 'upi', 'collect-1')).toEqual(payment);
    await expect(api.collect(first.id, 200000, 'upi', 'collect-1')).rejects.toThrow('different action');
    expect((await api.dueSummary(first.id)).balance).toBe(before.balance - 100000);
    await api.reverse(payment.id, 'Duplicate bank entry', 'reverse-1');
    expect((await api.dueSummary(first.id)).balance).toBe(before.balance);
    expect(await api.receipt(payment.id)).toMatchObject({ receiptNumber: payment.receiptNumber, status: 'reversed' });
  });

  it('filters accountant student choices by class and search term', async () => {
    await login('accountant');
    const api = TestBed.inject(MockFeesApi);
    const classEight = await api.students('', 1, '8');
    expect(classEight.items).toHaveLength(25);
    expect(classEight.items.every(student => student.classLabel.startsWith('8-'))).toBe(true);

    const matches = await api.students('DPS-0181', 1, '8');
    expect(matches.items).toHaveLength(1);
    expect(matches.items[0].admissionNumber).toBe('DPS-0181');
  });

  it('caps concessions and refunds, and disallows a reversal after a refund', async () => {
    await login('admin');
    const api = TestBed.inject(MockFeesApi);
    const invoice = await api.dueSummary(second.id);
    expect(invoice.concession).toBe(50000);
    const payment = await api.collect(second.id, 100000, 'cash', 'collect-2');
    await api.refund(payment.id, 50000, 'Approved adjustment', 'refund-1');
    await expect(api.refund(payment.id, 50001, 'Invalid amount', 'refund-2')).rejects.toThrow('refundable amount');
    await expect(api.reverse(payment.id, 'Invalid adjustment', 'reverse-2')).rejects.toThrow('unadjusted');
    expect(await api.receipt(payment.id)).toMatchObject({ status: 'partially_refunded', refundedPaise: 50000 });
  });

  it('scopes parent checkouts by child and tenant and leaves dues unchanged on failure', async () => {
    await login('parent');
    const api = TestBed.inject(MockFeesApi);
    await expect(api.dues('00000000-0000-4000-8001-000000000003', 1)).rejects.toThrow('not found');
    const balance = (await api.dueSummary(first.id)).balance;
    const failed = await api.checkout(first.id, 100000, 'checkout-1');
    expect((await api.completeCheckout(failed.id, 'failed', 'failed-1')).status).toBe('failed');
    expect((await api.dueSummary(first.id)).balance).toBe(balance);
    const successful = await api.checkout(first.id, 100000, 'checkout-2');
    const result = await api.completeCheckout(successful.id, 'successful', 'successful-1');
    expect(result.paymentId).toBeDefined();
    expect((await api.dueSummary(first.id)).balance).toBe(balance - 100000);
    await login('parent', 'demo');
    await expect(api.receipt(result.paymentId ?? '')).rejects.toThrow('not found');
  });

  it('provides dashboard totals from the fee ledger and restricts them to administrators', async () => {
    await login('admin');
    const api = TestBed.inject(MockFeesApi);
    const overview = await api.overview();
    expect(overview.outstandingPaise).toBe(schoolToday() > '2026-11-30' ? 31_450_000 : 31_200_000);
    expect(overview.pendingStudents).toBe(25);
    expect(overview.recentPayments).toHaveLength(2);
    expect(overview.recentPayments[0]).toMatchObject({
      student: 'Kabir Singh', classLabel: '1-A', receiptNumber: 'R-20817',
    });

    await login('accountant');
    await expect(api.overview()).rejects.toThrow('access');
  });

  it('excludes a mid-year admission from earlier installments and rejects a schedule above the structure total', async () => {
    await login('accountant');
    const api = TestBed.inject(MockFeesApi);
    const original = await api.dueSummary(second.id);
    const structure = await api.save('fee-structures', {
      name: 'Class 1 additional tuition', classId: '1', yearId: '2026–27', amountPaise: 150000,
    });
    await api.save('installments', { structureId: structure.id, dueDate: '2026-07-01', amountPaise: 100000 });
    expect((await api.dueSummary(second.id)).balance).toBe(original.balance);
    await expect(api.save('installments', { structureId: structure.id, dueDate: '2027-01-10', amountPaise: 50001 }))
      .rejects.toThrow('cannot exceed');
    await api.save('installments', { structureId: structure.id, dueDate: '2027-01-10', amountPaise: 50000 });
    expect((await api.dueSummary(second.id)).balance).toBe(original.balance + 50000);
  });
});
