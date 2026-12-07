import { Injectable, InjectionToken, inject } from '@angular/core';
import { ATTENDANCE_API, schoolToday } from './attendance';
import { FEES_API } from './fees';
import type { PaymentStatus } from './fees';
import { SESSION_API } from './session';
import { STUDENT_API } from './students';

export interface DashboardSnapshot {
  id: string;
  school_id: string;
  asOfDate: string;
  enrolled: number;
  collectedPaise: number;
  paymentsThisMonth: number;
  outstandingPaise: number;
  pendingStudents: number;
  attendanceRate: number | null;
  presentCount: number | null;
  monthlyCollections: readonly { month: string; amountPaise: number }[];
  attendanceByClass: readonly { className: string; rate: number | null }[];
  recentPayments: readonly {
    id: string;
    studentId: string;
    student: string;
    className: string;
    note: string;
    amountPaise: number;
    status: 'Paid' | 'Partially refunded' | 'Refunded' | 'Reversed';
  }[];
}

export interface DashboardApi {
  read(year: string): Promise<DashboardSnapshot | null>;
}

export const DASHBOARD_API = new InjectionToken<DashboardApi>('Dashboard API');

const paymentStatus: Record<PaymentStatus, DashboardSnapshot['recentPayments'][number]['status']> = {
  successful: 'Paid',
  partially_refunded: 'Partially refunded',
  refunded: 'Refunded',
  reversed: 'Reversed',
};

@Injectable()
export class MockDashboardApi implements DashboardApi {
  private readonly session = inject(SESSION_API);
  private readonly students = inject(STUDENT_API);
  private readonly fees = inject(FEES_API);
  private readonly attendance = inject(ATTENDANCE_API);

  async read(year: string): Promise<DashboardSnapshot | null> {
    const session = this.session.current();
    await new Promise(resolve => setTimeout(resolve, 160));
    if (!session || session.role !== 'admin' || this.session.current() !== session) {
      throw new Error('Dashboard access expired.');
    }
    if (year !== '2026–27') return null;

    const asOfDate = schoolToday();
    const [directory, fees, reports] = await Promise.all([
      this.students.list({ page: 1, pageSize: 1, q: '' }),
      this.fees.overview(),
      this.attendance.reports({ page: 1, pageSize: 100, date: asOfDate }),
    ]);
    if (this.session.current() !== session) throw new Error('Dashboard access expired.');

    const presentCount = reports.items.reduce((total, row) => total + row.presentCount, 0);
    const attendanceCount = reports.items.reduce(
      (total, row) => total + row.presentCount + row.absentCount + row.otherCount,
      0,
    );

    return {
      id: '00000000-0000-4000-8000-000000000301',
      school_id: session.school_id,
      asOfDate,
      enrolled: directory.pagination.total,
      collectedPaise: fees.collectedPaise,
      paymentsThisMonth: fees.paymentsThisMonth,
      outstandingPaise: fees.outstandingPaise,
      pendingStudents: fees.pendingStudents,
      attendanceRate: attendanceCount
        ? Number((presentCount / attendanceCount * 100).toFixed(1))
        : null,
      presentCount: attendanceCount ? presentCount : null,
      monthlyCollections: fees.monthlyCollections,
      attendanceByClass: reports.items.map(row => {
        const total = row.presentCount + row.absentCount + row.otherCount;
        return {
          className: row.sectionName,
          rate: total ? Number((row.presentCount / total * 100).toFixed(1)) : null,
        };
      }),
      recentPayments: fees.recentPayments.map(payment => ({
        id: payment.id,
        studentId: payment.studentId,
        student: payment.student,
        className: payment.classLabel,
        note: payment.note,
        amountPaise: payment.amountPaise,
        status: paymentStatus[payment.status],
      })),
    };
  }
}
