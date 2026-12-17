import { Component, inject, input } from '@angular/core';
import { AppState } from '../core/app-state';
import { STATUSES, STATUS_ORDER } from '../core/constants';
import type { Report, Status } from '../core/models';

/** اختيار الحالة + زرار الإخفاء (في صفحة البلاغ وفي جدول المشرف) */
@Component({
  selector: 'app-status-select',
  host: { style: 'display: contents' },
  template: `
    <select aria-label="الحالة" (change)="app.changeStatus(report(), $any($event.target).value)">
      @for (s of order; track s) {
        <option [value]="s" [selected]="s === report().status">{{ statuses[s].label }}</option>
      }
    </select>
  `,
})
export class StatusSelect {
  protected app = inject(AppState);
  readonly report = input.required<Report>();
  protected readonly order: Status[] = STATUS_ORDER;
  protected readonly statuses = STATUSES;
}

@Component({
  selector: 'app-hide-button',
  host: { style: 'display: contents' },
  template: `
    <button class="btn" [class.small]="compact()" (click)="app.toggleHidden(report())">
      {{ report().hidden ? 'إظهار' : 'إخفاء' }}{{ compact() ? '' : ' البلاغ' }}
    </button>
  `,
})
export class HideButton {
  protected app = inject(AppState);
  readonly report = input.required<Report>();
  readonly compact = input(false);
}
