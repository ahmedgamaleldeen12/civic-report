import {
  Component, ElementRef, OnDestroy, afterNextRender, computed, effect, inject, signal, viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { AppState } from '../core/app-state';
import { DEFAULT_CENTER, DEFAULT_ZOOM, STATUSES, STATUS_ORDER, TYPES, TYPE_KEYS } from '../core/constants';
import { addTiles, popupHtml, reportMarkerStyle } from '../core/leaflet';
import { getCurrentPosition } from '../core/native';
import { Toast } from '../core/toast';
import { Icon } from '../shared/icon';

@Component({
  selector: 'app-map-page',
  imports: [RouterLink, Icon],
  template: `
    <section class="map-page">
      <div class="filters">
        <select aria-label="النوع" (change)="fType.set($any($event.target).value)">
          <option value="">كل الأنواع</option>
          @for (k of typeKeys; track k) {
            <option [value]="k" [selected]="fType() === k">{{ types[k].label }}</option>
          }
        </select>
        <select aria-label="الحالة" (change)="fStatus.set($any($event.target).value)">
          <option value="">كل الحالات</option>
          @for (s of statusKeys; track s) {
            <option [value]="s" [selected]="fStatus() === s">{{ statuses[s].label }}</option>
          }
        </select>
        <span class="count-pill">{{ visible().length }} بلاغ</span>
      </div>
      <div #mapEl class="map"></div>
      <div class="map-overlay">
        <a routerLink="/new" class="btn primary fab"><app-icon name="plus" />بلّغ عن مشكلة</a>
        <button class="btn" [disabled]="locating()" (click)="locate()"><app-icon name="locate" [size]="20" />مكاني</button>
      </div>
    </section>
  `,
})
export class MapPage implements OnDestroy {
  private app = inject(AppState);
  private toast = inject(Toast);
  private mapEl = viewChild.required<ElementRef<HTMLElement>>('mapEl');

  protected readonly types = TYPES;
  protected readonly statuses = STATUSES;
  protected readonly typeKeys = TYPE_KEYS;
  protected readonly statusKeys = STATUS_ORDER;
  protected readonly fType = signal('');
  protected readonly fStatus = signal('');
  protected readonly locating = signal(false);

  protected readonly visible = computed(() =>
    this.app
      .publicReports()
      .filter(
        (r) => (!this.fType() || r.type === this.fType()) && (!this.fStatus() || r.status === this.fStatus()),
      ),
  );

  private map?: L.Map;
  private layer = L.layerGroup();
  private mapReady = signal(false);

  constructor() {
    afterNextRender(() => {
      this.map = L.map(this.mapEl().nativeElement).setView(
        this.app.mapCenter ?? DEFAULT_CENTER,
        this.app.mapZoom ?? DEFAULT_ZOOM,
      );
      addTiles(this.map);
      this.layer.addTo(this.map);
      this.mapReady.set(true);
    });

    effect(() => {
      const list = this.visible();
      if (!this.mapReady()) return;
      this.layer.clearLayers();
      for (const r of list) {
        L.circleMarker([r.lat, r.lng], reportMarkerStyle(r, 9 + Math.min(r.confirmations, 6)))
          .bindPopup(popupHtml(r))
          .addTo(this.layer);
      }
    });
  }

  protected async locate(): Promise<void> {
    this.locating.set(true);
    await this.toast.guard(async () => {
      const pos = await getCurrentPosition();
      if (!pos) throw new Error('مش قادر أحدد مكانك. اسمح للتطبيق بالوصول للموقع.');
      this.map?.setView(pos, 16);
    });
    this.locating.set(false);
  }

  ngOnDestroy(): void {
    if (!this.map) return;
    const c = this.map.getCenter();
    this.app.mapCenter = [c.lat, c.lng];
    this.app.mapZoom = this.map.getZoom();
    this.map.remove();
  }
}
