import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  template: `
    <nav class="pagination" aria-label="Pagination">
      <span class="pagination-summary" aria-live="polite">Page <strong>{{ page() }}</strong> of {{ pageCount() }} <small>{{ total() }} records</small></span>
      <div class="pagination-actions">
        <button type="button" [disabled]="page() <= 1" (click)="changePage.emit(page() - 1)"><span aria-hidden="true">‹</span> Previous</button>
        <button type="button" [disabled]="page() >= pageCount()" (click)="changePage.emit(page() + 1)">Next <span aria-hidden="true">›</span></button>
      </div>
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
