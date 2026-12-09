import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { classLabel, sectionLabel, STUDENT_API } from '../../core/api/students';
import type { Guardian, StudentDetails } from '../../core/api/students';
import { Pagination } from '../../shared/ui/pagination';

@Component({
  imports: [RouterLink, FormsModule, Pagination],
  template: `
    <header class="dashboard-heading">
      <div><p><a routerLink="/students">Students</a> / Profile</p><h1>Student profile</h1></div>
      @if (details(); as profile) {
        <a class="collect-button" [routerLink]="['/fees']" [queryParams]="{ studentId: profile.student.id, admissionNumber: profile.student.admissionNumber }">Collect fee</a>
      }
    </header>
    <section>
      @if (busy() && !details()) {
        <p role="status">Loading student…</p>
      } @else if (failed()) {
        <p role="alert">Could not load the student profile.</p>
        <button type="button" (click)="load()">Retry</button>
      } @else if (details(); as profile) {
        @let record = profile.student;
        <article class="student-id-card">
          <div class="id-card-top"><span class="id-school-mark">S</span><span><strong>Schooled</strong><small>STUDENT IDENTITY CARD</small></span><span class="id-year">2026–27</span></div>
          <div class="id-card-content">
            @if (profile.photoUrl) {
              <img class="student-photo" [src]="profile.photoUrl" [alt]="record.name + ' student photo'">
            } @else {
              <div class="student-photo" role="img" [attr.aria-label]="'Photo placeholder for ' + record.name">{{ initials(record.name) }}</div>
            }
            <div class="id-card-name"><h2>{{ record.name }}</h2><p>{{ record.admissionNumber }}</p></div>
            <dl class="id-card-details">
              <div><dt>Father's name</dt><dd>{{ profile.fatherName }}</dd></div>
              <div><dt>Class & section</dt><dd>{{ classLabel(record.classId) }}-{{ sectionLabel(record.sectionId) }}</dd></div>
              <div><dt>Blood group</dt><dd>{{ profile.bloodGroup }}</dd></div>
              <div><dt>Date of birth</dt><dd>{{ profile.dateOfBirth }}</dd></div>
              <div><dt>Contact</dt><dd>{{ profile.phone }}</dd></div>
              <div><dt>Status</dt><dd>{{ record.status }}</dd></div>
            </dl>
          </div>
          <label class="id-photo-upload">Student photo
            <input type="file" accept="image/jpeg,image/png,image/webp" [disabled]="busy()" (change)="setPhoto($event)">
          </label>
          <div class="id-card-footer"><span>{{ profile.address }}</span><span class="id-card-code">{{ record.admissionNumber }}</span></div>
        </article>
        <section class="surface profile-overview">
          <div><span>Admission number</span><strong>{{ record.admissionNumber }}</strong></div>
          <div><span>Class</span><strong>{{ classLabel(record.classId) }}-{{ sectionLabel(record.sectionId) }}</strong></div>
          <div><span>Status</span><strong class="student-status">{{ record.status }}</strong></div>
        </section>
        @if (message()) { <p role="status">{{ message() }}</p> }
        @if (error()) { <p role="alert" class="error">{{ error() }}</p> }
        <div class="profile-sections">
          <section><h2>Guardian</h2>
            @if (!profile.guardian) { <p>No guardian recorded.</p> }
            <form class="directory-filters" (ngSubmit)="saveGuardian()">
              <label>Name<input name="guardianName" [(ngModel)]="guardian.name" required></label>
              <label>Relationship<input name="relationship" [(ngModel)]="guardian.relationship" required></label>
              <label>Phone<input name="phone" type="tel" [(ngModel)]="guardian.phone" required></label>
              <button class="primary" type="submit" [disabled]="busy()">Save guardian</button>
            </form>
          </section>
          <section><h2>Class allocation</h2>
            <form class="directory-filters" (ngSubmit)="allocate()">
              <label>Class<select name="grade" [(ngModel)]="grade">
                @for (value of grades; track value) { <option [ngValue]="value">{{ value }}</option> }
              </select></label>
              <label>Section<select name="section" [(ngModel)]="section">
                <option [ngValue]="1">A</option><option [ngValue]="2">B</option><option [ngValue]="3">C</option>
              </select></label>
              <button class="primary" type="submit" [disabled]="busy()">Save allocation</button>
            </form>
          </section>
          <section><h2>Documents</h2>
            @if (!profile.documents.length) { <p>No documents recorded.</p> }
            <ul class="admission-list">
              @for (doc of profile.documents.slice((documentPage() - 1) * 10, documentPage() * 10); track doc.id) { <li>{{ doc.filename }}</li> }
            </ul>
            @if (profile.documents.length > 10) {
              <app-pagination [page]="documentPage()" [pageSize]="10" [total]="profile.documents.length" (changePage)="documentPage.set($event)" />
            }
            <label>Add document <input type="file" accept=".pdf,.jpeg,.jpg,.png" [disabled]="busy()" (change)="attach($event)"></label>
          </section>
        </div>
      } @else {
        <h1>Student not found</h1><p>The selected student is unavailable in this school.</p>
      }
    </section>
  `,
})
export class StudentProfile {
  private readonly api = inject(STUDENT_API);
  private readonly route = inject(ActivatedRoute);
  private id = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  protected readonly details = signal<StudentDetails | null>(null);
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly documentPage = signal(1);
  protected readonly grades = Array.from({ length: 12 }, (_, i) => i + 1);
  protected readonly classLabel = classLabel;
  protected readonly sectionLabel = sectionLabel;
  protected initials(name: string): string { return name.split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase(); }
  protected guardian: Guardian = { name: '', relationship: '', phone: '' };
  protected grade = 1;
  protected section = 1;

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const nextId = params.get('id') ?? '';
      if (nextId === this.id && this.details()) return;
      this.id = nextId;
      this.documentPage.set(1);
      this.message.set('');
      this.error.set('');
      void this.load();
    });
  }

  protected async load(): Promise<void> {
    this.busy.set(true);
    this.failed.set(false);
    try {
      await this.refresh();
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  protected saveGuardian(): Promise<void> {
    return this.save(() => this.api.setGuardian(this.id, this.guardian), 'Guardian saved.');
  }

  protected allocate(): Promise<void> {
    return this.save(() => this.api.allocate(this.id, this.grade, this.section), 'Class allocation saved.');
  }

  protected attach(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void this.save(() => this.api.addDocument(this.id, file), 'Document recorded.');
    input.value = '';
  }

  protected setPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) void this.save(() => this.api.setPhoto(this.id, file), 'Student photo updated.');
    input.value = '';
  }

  private async refresh(): Promise<void> {
    const profile = await this.api.profile(this.id);
    this.details.set(profile);
    if (!profile) return;
    this.guardian = profile.guardian ?? { name: '', relationship: '', phone: '' };
    this.grade = classLabel(profile.student.classId);
    this.section = 'ABC'.indexOf(sectionLabel(profile.student.sectionId)) + 1;
  }

  private async save(action: () => Promise<void>, message: string): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      await action();
      await this.refresh();
      this.message.set(message);
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Could not save the profile.');
    } finally {
      this.busy.set(false);
    }
  }
}
