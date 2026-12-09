import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { PARENT_API } from '../../core/api/parent';
import type { Child } from '../../core/api/parent';
import { formatSchoolTime, TRANSPORT_API } from '../../core/api/transport';
import type { BusLocationSnapshot, StudentTransport } from '../../core/api/transport';
import { BusMap } from './bus-map';

@Component({
  imports: [BusMap],
  templateUrl: './transport.html',
  styleUrl: './transport.css',
})
export class Transport implements OnDestroy {
  private readonly parentApi = inject(PARENT_API);
  private readonly transportApi = inject(TRANSPORT_API);
  private readonly route = inject(ActivatedRoute);
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private ageTimer: ReturnType<typeof setInterval> | null = null;
  private request = 0;

  protected readonly children = signal<readonly Child[]>([]);
  protected readonly studentId = signal('');
  protected readonly student = computed(() => this.children().find(child => child.id === this.studentId()) ?? null);
  protected readonly transport = signal<StudentTransport | null>(null);
  protected readonly tracking = signal<BusLocationSnapshot | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly locationError = signal('');
  protected readonly updatedLabel = signal('');

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const requested = params.get('studentId');
      if (requested && requested !== this.studentId() && this.children().some(child => child.id === requested)) {
        void this.selectStudent(requested);
      }
    });
    void this.loadChildren();
    this.ageTimer = setInterval(() => this.updateAge(), 1_000);
  }

  ngOnDestroy(): void {
    this.clearPolling();
    if (this.ageTimer) clearInterval(this.ageTimer);
  }

  protected async selectStudent(studentId: string): Promise<void> {
    if (!this.children().some(child => child.id === studentId)) return;
    this.studentId.set(studentId);
    await this.loadTransport(studentId);
  }

  protected retry(): void {
    const studentId = this.studentId();
    if (studentId) void this.loadTransport(studentId);
    else void this.loadChildren();
  }

  protected readonly formatTime = formatSchoolTime;

  protected initials(name: string): string {
    return name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase();
  }

  private async loadChildren(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const children = await this.parentApi.children();
      this.children.set(children);
      const requested = this.route.snapshot.queryParamMap.get('studentId');
      const selected = children.find(child => child.id === requested) ??
        children.find(child => child.id === this.studentId()) ?? children[0];
      if (selected) {
        this.studentId.set(selected.id);
        await this.loadTransport(selected.id);
      }
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Students could not be loaded.');
    } finally {
      this.busy.set(false);
    }
  }

  private async loadTransport(studentId: string): Promise<void> {
    const request = ++this.request;
    this.clearPolling();
    this.busy.set(true);
    this.error.set('');
    this.locationError.set('');
    this.transport.set(null);
    this.tracking.set(null);
    this.updatedLabel.set('');
    try {
      const result = await this.transportApi.getStudentTransport(studentId);
      if (request !== this.request) return;
      this.transport.set(result);
      if (result) {
        await this.refreshLocation(studentId, result, request);
        if (request === this.request) {
          this.pollTimer = setInterval(() => void this.refreshLocation(studentId, result, request), 7_000);
        }
      }
    } catch (error) {
      if (request === this.request) this.error.set(error instanceof Error ? error.message : 'Transport details could not be loaded.');
    } finally {
      if (request === this.request) this.busy.set(false);
    }
  }

  private async refreshLocation(studentId: string, route: StudentTransport, request: number): Promise<void> {
    try {
      const snapshot = await this.transportApi.getBusLocation(route.bus.id, studentId);
      if (request !== this.request) return;
      this.tracking.set(snapshot);
      this.locationError.set('');
      this.updateAge();
    } catch (error) {
      if (request === this.request) {
        this.locationError.set(error instanceof Error ? error.message : 'Live bus location is unavailable.');
      }
    }
  }

  private updateAge(): void {
    const snapshot = this.tracking();
    if (!snapshot) return;
    const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(snapshot.location.updatedAt)) / 1_000));
    this.updatedLabel.set(`Updated ${seconds} second${seconds === 1 ? '' : 's'} ago`);
  }

  private clearPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
  }
}
