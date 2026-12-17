import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppState } from '../core/app-state';
import { STATUSES, STATUS_ORDER } from '../core/constants';
import { Toast } from '../core/toast';
import { byPriority, formatDate } from '../core/utils';
import { ReportPhoto, TypeChip } from '../shared/ui';
import { HideButton, StatusSelect } from './admin-controls';

@Component({
  selector: 'app-admin-page',
  imports: [RouterLink, ReportPhoto, TypeChip, StatusSelect, HideButton],
  template: `
    <section class="card">
      <div class="eyebrow">الإدارة</div>
      <h1>لوحة المشرف</h1>
      <p class="muted">مرتّبة بعدد التأكيدات، وبعدها الأقدم.</p>
      <div class="filters inline">
        <select aria-label="الحالة" (change)="fStatus.set($any($event.target).value)">
          <option value="">كل الحالات</option>
          @for (s of statusKeys; track s) {
            <option [value]="s" [selected]="fStatus() === s">{{ statuses[s].label }}</option>
          }
        </select>
        <label class="check">
          <input type="checkbox" [checked]="onlyHidden()" (change)="onlyHidden.set($any($event.target).checked)" />
          المخفي بس
        </label>
        @if (app.isDemo()) {
          <button class="btn small" (click)="reset()">امسح بيانات التجربة</button>
        }
      </div>

      <div class="stats">
        <div class="stat highlight"><b>{{ stats().total }}</b><span>بلاغ</span></div>
        <div class="stat"><b>{{ stats().resolvedPct }}%</b><span>اتحلّ</span></div>
        <div class="stat"><b>{{ stats().avgDays }}</b><span>يوم متوسط الحل</span></div>
        <div class="stat"><b>{{ stats().hidden }}</b><span>مخفي</span></div>
      </div>

      <div class="table-wrap">
        <table class="admin-table">
          <thead>
            <tr><th>البلاغ</th><th>التأكيدات</th><th>التاريخ</th><th>الحالة</th><th></th></tr>
          </thead>
          <tbody>
            @for (r of list(); track r.id) {
              <tr [class.is-hidden]="r.hidden">
                <td>
                  <a [routerLink]="['/report', r.id]" class="cell-link">
                    <app-photo [report]="r" cls="thumb" />
                    <span><app-type-chip [type]="r.type" /><br /><span class="clamp small">{{ r.description }}</span></span>
                  </a>
                </td>
                <td class="num">{{ r.confirmations }}</td>
                <td class="small">{{ fmt(r.createdAt) }}</td>
                <td><app-status-select [report]="r" /></td>
                <td><app-hide-button [report]="r" [compact]="true" /></td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted">مفيش بلاغات.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class AdminPage {
  protected app = inject(AppState);
  private toast = inject(Toast);
  protected readonly fmt = formatDate;
  protected readonly statuses = STATUSES;
  protected readonly statusKeys = STATUS_ORDER;
  protected readonly fStatus = signal('');
  protected readonly onlyHidden = signal(false);

  protected readonly stats = computed(() => {
    const all = this.app.reports();
    const resolved = all.filter((r) => r.status === 'resolved');
    const avgDays = resolved.length
      ? resolved.reduce((s, r) => s + ((r.resolvedAt || r.updatedAt) - r.createdAt), 0) / resolved.length / 86400e3
      : 0;
    return {
      total: all.length,
      resolvedPct: all.length ? Math.round((resolved.length / all.length) * 100) : 0,
      avgDays: avgDays.toFixed(1),
      hidden: all.filter((r) => r.hidden).length,
    };
  });

  protected readonly list = computed(() =>
    this.app
      .reports()
      .filter((r) => (!this.fStatus() || r.status === this.fStatus()) && (!this.onlyHidden() || r.hidden))
      .sort(byPriority),
  );

  protected async reset(): Promise<void> {
    await this.app.store.resetDemo?.();
    this.toast.show('رجعت بيانات التجربة للبداية.');
  }
}
