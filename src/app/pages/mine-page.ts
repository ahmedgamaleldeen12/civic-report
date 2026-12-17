import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppState } from '../core/app-state';
import type { Report } from '../core/models';
import { formatDate } from '../core/utils';
import { Icon } from '../shared/icon';
import { ReportPhoto, StatusBadge, TypeChip } from '../shared/ui';

@Component({
  selector: 'app-mine-page',
  imports: [RouterLink, Icon, ReportPhoto, StatusBadge, TypeChip],
  template: `
    <section class="card">
      <h1>بلاغاتي</h1>
      @if (error()) {
        <p class="muted">مش قادر أحمّل بلاغاتك: {{ error() }}</p>
      } @else if (mine() === null) {
        <p class="muted">جاري التحميل...</p>
      } @else {
        @for (r of mine(); track r.id) {
          <a class="report-row" [routerLink]="['/report', r.id]">
            <app-photo [report]="r" cls="thumb" />
            <div class="grow">
              <div><app-type-chip [type]="r.type" /> <app-status-badge [status]="r.status" /></div>
              <div class="muted small">{{ fmt(r.createdAt) }} · {{ r.confirmations }} تأكيد</div>
              @if (r.description) {
                <div class="clamp">{{ r.description }}</div>
              }
            </div>
          </a>
        } @empty {
          <div class="empty">
            <span class="empty-icon"><app-icon name="pin" [size]="30" /></span>
            <p class="muted">لسه ما بلّغتش عن حاجة.</p>
            <a class="btn primary" routerLink="/new"><app-icon name="plus" />بلّغ عن مشكلة</a>
          </div>
        }
      }
    </section>
  `,
})
export class MinePage {
  private app = inject(AppState);
  protected readonly fmt = formatDate;
  protected readonly mine = signal<Report[] | null>(null);
  protected readonly error = signal('');
  private token = 0;

  constructor() {
    // نعيد التحميل كل ما البلاغات تتغيّر (تأكيد جديد، تغيير حالة...)
    effect(() => {
      this.app.reports();
      void this.load();
    });
  }

  private async load(): Promise<void> {
    const t = ++this.token;
    try {
      const list = await this.app.store.listMyReports();
      if (t === this.token) {
        this.mine.set(list);
        this.error.set('');
      }
    } catch (e) {
      if (t === this.token) this.error.set((e as Error).message);
    }
  }
}
