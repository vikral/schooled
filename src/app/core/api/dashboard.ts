import { Injectable, InjectionToken, inject } from '@angular/core';
import { SESSION_API } from './session';

export interface DashboardSnapshot {
  enrolled: number;
  collectedPaise: number;
  outstandingPaise: number;
  attendanceRate: number | null;
  monthlyCollections: readonly { month: string; amountPaise: number }[];
  recentPayments: readonly { id: string; student: string; amountPaise: number; status: 'Paid' | 'Due' }[];
}

export interface DashboardApi {
  read(year: string): Promise<DashboardSnapshot | null>;
}

export const DASHBOARD_API = new InjectionToken<DashboardApi>('Dashboard API');

@Injectable()
export class MockDashboardApi implements DashboardApi {
  private readonly session = inject(SESSION_API);

  async read(year: string): Promise<DashboardSnapshot | null> {
    const session = this.session.current();
    await new Promise(resolve => setTimeout(resolve, 160));
    if (!session || session.role !== 'admin' || this.session.current() !== session) throw new Error('Dashboard access expired.');
    if (year !== '2026–27' || session.schoolName !== 'Delhi Public School') return null;
    return {
      enrolled: 300, collectedPaise: 124500000, outstandingPaise: 18400000, attendanceRate: 94,
      monthlyCollections: [
        { month: 'Jul', amountPaise: 14000000 }, { month: 'Aug', amountPaise: 19500000 },
        { month: 'Sep', amountPaise: 17200000 }, { month: 'Oct', amountPaise: 23800000 },
        { month: 'Nov', amountPaise: 21600000 }, { month: 'Dec', amountPaise: 28400000 },
      ],
      recentPayments: [
        { id: '1', student: 'Kabir Singh', amountPaise: 850000, status: 'Paid' },
        { id: '2', student: 'Diya Patel', amountPaise: 720000, status: 'Paid' },
        { id: '3', student: 'Ishaan Rao', amountPaise: 920000, status: 'Due' },
      ],
    };
  }
}
