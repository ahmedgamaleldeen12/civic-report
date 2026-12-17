import {
  Component, ElementRef, OnDestroy, computed, effect, inject, input, signal, viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { AppState } from '../core/app-state';
import { AUTO_CONFIRM_THRESHOLD, TYPES } from '../core/constants';
import { addTiles, reportMarkerStyle } from '../core/leaflet';
import type { HistoryEntry, Report } from '../core/models';
import { Toast } from '../core/toast';
import { formatDate } from '../core/utils';
import { Icon } from '../shared/icon';
import { ReportPhoto, StatusBadge, TypeChip } from '../shared/ui';
import { HideButton, StatusSelect } from './admin-controls';

@Component({
  selector: 'app-report-page',
  imports: [RouterLink, Icon, ReportPhoto, StatusBadge, TypeChip, StatusSelect, HideButton],
  template: `
    @if (loading()) {
      <section class="card"><p class="muted">جاري التحميل...</p></section>
    } @else if (!report() || (report()!.hidden && !app.isAdmin() && !own())) {
      <section class="card">
        <h1>البلاغ ده مش متاح</h1>
        <a class="btn" routerLink="/map"><app-icon name="map" [size]="20" />ارجع للخريطة</a>
      </section>
    } @else {
      @let r = report()!;
      <section class="card">
        <app-photo [report]="r" cls="photo large" />
        <div class="meta">
          <app-type-chip [type]="r.type" />
          <app-status-badge [status]="r.status" />
          @if (r.hidden) {
            <span class="badge" style="--c: #111">مخفي</span>
          }
        </div>
        <h1>{{ types[r.type].label }}</h1>
        @if (r.description) {
          <p>{{ r.description }}</p>
        }
        <ul class="facts">
          <li>
            <span class="fact-label">التأكيدات</span>
            <span class="fact-value"><b>{{ r.confirmations }}</b>
              @if (r.status === 'new') {
                <span class="muted small">من {{ threshold }} عشان يتأكّد</span>
              }
            </span>
          </li>
          <li><span class="fact-label">اتبلّغ</span><span class="fact-value small">{{ fmt(r.createdAt) }}</span></li>
          <li><span class="fact-label">آخر تحديث</span><span class="fact-value small">{{ fmt(r.updatedAt) }}</span></li>
        </ul>

        @if (!app.user()) {
          @if (r.status !== 'resolved') {
            <a class="btn primary big" routerLink="/login" [queryParams]="{ returnUrl: '/report/' + r.id }">
              سجّل دخول عشان تأكّد
            </a>
          }
        } @else if (own()) {
          <p class="note">ده بلاغك. الجيران هيأكّدوا عليه.</p>
        } @else if (confirmed()) {
          <button class="btn big" disabled><app-icon name="check" />أكّدت عليه</button>
        } @else if (r.status !== 'resolved') {
          <button class="btn primary big" [disabled]="busy()" (click)="confirm()"><app-icon name="eye" />أنا كمان شايفها</button>
        }

        <div #detailMap class="map small-map"></div>

        @if (app.isAdmin()) {
          <div class="admin-box">
            <h2>إدارة البلاغ</h2>
            <label>الحالة <app-status-select [report]="r" /></label>
            <app-hide-button [report]="r" />
          </div>
        }

        @if (history().length) {
          <h2>سجل الحالة</h2>
          <ul class="history">
            @for (h of history(); track $index) {
              <li>
                <app-status-badge [status]="h.from" /> ← <app-status-badge [status]="h.to" />
                <span class="muted small">{{ fmt(h.at) }}@if (app.isAdmin()) { · {{ h.by }}}</span>
              </li>
            }
          </ul>
        }
      </section>
    }
  `,
})
export class ReportPage implements OnDestroy {
  protected app = inject(AppState);
  private toast = inject(Toast);
  private mapEl = viewChild<ElementRef<HTMLElement>>('detailMap');

  readonly id = input.required<string>(); // من /report/:id
  protected readonly types = TYPES;
  protected readonly threshold = AUTO_CONFIRM_THRESHOLD;
  protected readonly fmt = formatDate;

  private fetched = signal<Report | null>(null);
  protected readonly loading = signal(true);
  protected readonly confirmed = signal(false);
  protected readonly history = signal<HistoryEntry[]>([]);
  protected readonly busy = signal(false);

  // نسخة البلاغ اللي في الاشتراك الحي أولًا، وإلا اللي جبناه مرة واحدة
  protected readonly report = computed(
    () => this.app.reports().find((r) => r.id === this.id()) ?? this.fetched(),
  );
  protected readonly own = computed(() => this.app.user()?.uid === this.report()?.userId);

  private map?: L.Map;
  private marker?: L.CircleMarker;
  private loadToken = 0;

  constructor() {
    // نحمّل البيانات الإضافية كل ما البلاغ أو المستخدم يتغيّر
    effect(() => {
      const id = this.id();
      const user = this.app.user();
      const live = this.app.reports().find((r) => r.id === id);
      void this.load(id, !!user, live);
    });

    // الخريطة الصغيرة
    effect(() => {
      const el = this.mapEl()?.nativeElement;
      const r = this.report();
      if (!el || !r) return;
      if (this.map && this.map.getContainer() !== el) this.destroyMap();
      if (!this.map) {
        this.map = L.map(el, { scrollWheelZoom: false }).setView([r.lat, r.lng], 17);
        addTiles(this.map);
        this.marker = L.circleMarker([r.lat, r.lng], reportMarkerStyle(r, 12)).addTo(this.map);
      } else {
        this.marker?.setLatLng([r.lat, r.lng]).setStyle(reportMarkerStyle(r, 12));
      }
    });
  }

  private async load(id: string, loggedIn: boolean, live: Report | undefined): Promise<void> {
    const token = ++this.loadToken;
    const report = live ?? (await this.app.store.getReport(id));
    if (token !== this.loadToken) return;
    this.fetched.set(report);
    if (!report) {
      this.loading.set(false);
      return;
    }
    const own = this.app.user()?.uid === report.userId;
    const [confirmed, history] = await Promise.all([
      loggedIn ? this.app.store.hasConfirmed(id) : Promise.resolve(false),
      this.app.isAdmin() || own ? this.app.store.getHistory(id) : Promise.resolve([]),
    ]);
    if (token !== this.loadToken) return;
    this.confirmed.set(confirmed);
    this.history.set(history);
    this.loading.set(false);
  }

  protected async confirm(): Promise<void> {
    this.busy.set(true);
    const ok = await this.toast.guard(() => this.app.store.confirmReport(this.id()));
    if (ok) {
      this.toast.show('شكرًا على التأكيد!');
      this.confirmed.set(true);
    }
    this.busy.set(false);
  }

  private destroyMap(): void {
    this.map?.remove();
    this.map = undefined;
    this.marker = undefined;
  }

  ngOnDestroy(): void {
    this.loadToken++;
    this.destroyMap();
  }
}
