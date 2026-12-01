import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  template: `
    <nav class="pagination" aria-label="Pagination">
      <button type="button" [disabled]="page() <= 1" (click)="changePage.emit(page() - 1)">Previous</button>
      <span aria-live="polite">Page {{ page() }} of {{ pageCount() }}</span>
      <button type="button" [disabled]="page() >= pageCount()" (click)="changePage.emit(page() + 1)">Next</button>
    </nav>
  `,
})
export class Pagination {
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();
  readonly changePage = output<number>();
  protected readonly pageCount = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));
}
