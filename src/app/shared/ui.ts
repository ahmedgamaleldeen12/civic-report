import { Component, computed, input } from '@angular/core';
import { STATUSES, TYPES } from '../core/constants';
import type { Report, ReportType, Status } from '../core/models';

@Component({
  selector: 'app-status-badge',
  host: { style: 'display: contents' },
  template: `<span class="badge" [style.--c]="info().color">{{ info().label }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<Status>();
  protected readonly info = computed(
    () => STATUSES[this.status()] ?? { label: this.status(), color: '#666' },
  );
}

@Component({
  selector: 'app-type-chip',
  host: { style: 'display: contents' },
  template: `<span class="chip"><i [style.background]="info().color"></i>{{ info().label }}</span>`,
})
export class TypeChip {
  readonly type = input.required<ReportType>();
  protected readonly info = computed(
    () => TYPES[this.type()] ?? { label: this.type(), color: '#666' },
  );
}

@Component({
  selector: 'app-photo',
  host: { style: 'display: contents' },
  template: `
    @if (report().imageUrl; as url) {
      <img [class]="cls()" [src]="url" alt="صورة المشكلة" loading="lazy" />
    } @else {
      <div [class]="cls() + ' no-photo'">مفيش صورة</div>
    }
  `,
})
export class ReportPhoto {
  readonly report = input.required<Report>();
  readonly cls = input('photo');
}
