import {
  Component, ElementRef, OnDestroy, afterNextRender, inject, signal, viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { AppState } from '../core/app-state';
import { DAILY_LIMIT, DEFAULT_CENTER, MAX_DESC, MAX_IMAGE_BYTES, TYPES, TYPE_KEYS } from '../core/constants';
import { compressImage } from '../core/image';
import { addTiles, pinIcon } from '../core/leaflet';
import type { ReportType } from '../core/models';
import { getCurrentPosition, isNative, takeNativePhoto } from '../core/native';
import { Toast } from '../core/toast';
import { findDuplicate, type Duplicate } from '../core/utils';
import { Icon } from '../shared/icon';
import { ReportPhoto, StatusBadge, TypeChip } from '../shared/ui';

const PHOTO_HINT = 'اضغط هنا للتصوير أو اختيار صورة';

@Component({
  selector: 'app-new-report-page',
  imports: [NgTemplateOutlet, RouterLink, Icon, ReportPhoto, StatusBadge, TypeChip],
  template: `
    <section class="card">
      <div class="eyebrow">بلاغ جديد</div>
      <h1>بلّغ عن مشكلة</h1>
      <form class="form" (submit)="onSubmit($event)">
        <div class="field">
          <span class="label"><span class="step">1</span>صوّر المشكلة</span>
          <p class="hint">صوّر المشكلة نفسها، مش الناس أو نمر العربيات.</p>
          @if (isNative) {
            <button type="button" class="photo-input plain" (click)="nativePhoto()">
              <ng-container *ngTemplateOutlet="preview" />
            </button>
          } @else {
            <label class="photo-input">
              <input type="file" accept="image/*" capture="environment" hidden (change)="filePicked($event)" />
              <ng-container *ngTemplateOutlet="preview" />
            </label>
          }
          <ng-template #preview>
            @if (previewUrl(); as url) {
              <img class="photo" [src]="url" alt="معاينة الصورة" />
            } @else {
              <span class="photo no-photo"><app-icon name="camera" [size]="32" />{{ photoHint() }}</span>
            }
          </ng-template>
        </div>

        <fieldset class="field">
          <legend class="label"><span class="step">2</span>نوع المشكلة</legend>
          <div class="types">
            @for (k of typeKeys; track k) {
              <label class="type-option">
                <input type="radio" name="type" [value]="k" [checked]="type() === k" (change)="type.set(k)" />
                <span><i [style.background]="types[k].color"></i>{{ types[k].label }}</span>
              </label>
            }
          </div>
        </fieldset>

        <label class="field">
          <span class="label"><span class="step">3</span>وصف قصير <span class="muted small">(اختياري)</span></span>
          <textarea
            [attr.maxlength]="maxDesc"
            rows="3"
            placeholder="مثلًا: حفرة كبيرة قدام المدرسة"
            [value]="desc()"
            (input)="desc.set($any($event.target).value)"
          ></textarea>
          <span class="hint" style="text-align: left">{{ desc().length }} / {{ maxDesc }}</span>
        </label>

        <div class="field">
          <span class="label"><span class="step">4</span>المكان</span>
          <p class="hint">اضغط على الخريطة أو اسحب الدبوس لو المكان مش مظبوط.</p>
          <div #pickMap class="map small-map"></div>
        </div>

        @if (dup(); as d) {
          <div class="dup" #dupBox>
            <b>فيه بلاغ مشابه على بُعد {{ round(d.distance) }} متر</b>
            <div class="dup-row">
              <app-photo [report]="d.report" cls="thumb" />
              <div>
                <app-type-chip [type]="d.report.type" /> <app-status-badge [status]="d.report.status" /><br />
                <span class="muted">{{ d.report.description }}</span>
              </div>
            </div>
            <div class="actions">
              @if (d.report.userId === app.user()?.uid) {
                <a class="btn" [routerLink]="['/report', d.report.id]">ده بلاغك، افتحه</a>
              } @else if (!app.user()) {
                <a class="btn" [routerLink]="['/report', d.report.id]">افتح البلاغ ده</a>
              } @else {
                <button type="button" class="btn primary" [disabled]="busy()" (click)="confirmDuplicate(d)">
                  تأكّد عليه بدل بلاغ جديد
                </button>
              }
              <button type="button" class="btn" [disabled]="busy()" (click)="send(true)">لأ، ده بلاغ مختلف</button>
            </div>
          </div>
        }

        <button class="btn primary big" [disabled]="busy()"><app-icon name="check" />إرسال البلاغ</button>
      </form>
    </section>
  `,
})
export class NewReportPage implements OnDestroy {
  protected app = inject(AppState);
  private toast = inject(Toast);
  private router = inject(Router);
  private mapEl = viewChild.required<ElementRef<HTMLElement>>('pickMap');
  private dupBox = viewChild<ElementRef<HTMLElement>>('dupBox');

  protected readonly isNative = isNative;
  protected readonly types = TYPES;
  protected readonly typeKeys = TYPE_KEYS;
  protected readonly maxDesc = MAX_DESC;
  protected readonly round = Math.round;

  protected readonly type = signal<ReportType | null>(null);
  protected readonly desc = signal('');
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly photoHint = signal(PHOTO_HINT);
  protected readonly dup = signal<Duplicate | null>(null);
  protected readonly busy = signal(false);

  private imageBlob: Blob | null = null;
  private map?: L.Map;
  private marker?: L.Marker;

  constructor() {
    afterNextRender(() => {
      const map = L.map(this.mapEl().nativeElement).setView(this.app.mapCenter ?? DEFAULT_CENTER, 16);
      addTiles(map);
      const marker = L.marker(map.getCenter(), { draggable: true, icon: pinIcon }).addTo(map);
      map.on('click', (e: L.LeafletMouseEvent) => marker.setLatLng(e.latlng));
      this.map = map;
      this.marker = marker;
      getCurrentPosition().then((pos) => {
        if (pos && this.map === map) {
          map.setView(pos, 17);
          marker.setLatLng(pos);
        }
      });
    });
  }

  protected async filePicked(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) await this.usePhoto(file);
  }

  protected async nativePhoto(): Promise<void> {
    await this.toast.guard(async () => {
      const blob = await takeNativePhoto();
      if (blob) await this.usePhoto(blob);
    });
  }

  private async usePhoto(file: Blob): Promise<void> {
    this.photoHint.set('جاري تجهيز الصورة...');
    this.setPreview(null);
    try {
      this.imageBlob = await compressImage(file, MAX_IMAGE_BYTES);
      this.setPreview(URL.createObjectURL(this.imageBlob));
    } catch (e) {
      this.imageBlob = null;
      this.toast.show((e as Error).message, 'error');
    } finally {
      this.photoHint.set(PHOTO_HINT);
    }
  }

  private setPreview(url: string | null): void {
    const old = this.previewUrl();
    if (old) URL.revokeObjectURL(old);
    this.previewUrl.set(url);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.send(false);
  }

  protected async send(skipDuplicateCheck: boolean): Promise<void> {
    this.busy.set(true);
    await this.toast.guard(async () => {
      const type = this.type();
      if (!this.imageBlob) throw new Error('صوّر المشكلة الأول.');
      if (!type) throw new Error('اختار نوع المشكلة.');
      if (!this.marker) throw new Error('الخريطة لسه بتحمّل.');
      const { lat, lng } = this.marker.getLatLng();
      const today = await this.app.store.countMyReportsToday();
      if (today >= DAILY_LIMIT) throw new Error(`وصلت للحد اليومي (${DAILY_LIMIT} بلاغات). جرّب بكرة.`);

      if (!skipDuplicateCheck) {
        const d = findDuplicate(this.app.publicReports(), { type, lat, lng });
        if (d) {
          this.dup.set(d);
          setTimeout(() => this.dupBox()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'center' }));
          return;
        }
      }
      const id = await this.app.store.createReport({
        type, lat, lng, imageBlob: this.imageBlob, description: this.desc().trim().slice(0, MAX_DESC),
      });
      this.toast.show('البلاغ اتبعت. شكرًا!');
      await this.router.navigate(['/report', id]);
    });
    this.busy.set(false);
  }

  protected async confirmDuplicate({ report }: Duplicate): Promise<void> {
    this.busy.set(true);
    await this.toast.guard(async () => {
      if (!(await this.app.store.hasConfirmed(report.id))) await this.app.store.confirmReport(report.id);
      this.toast.show('أكّدت على البلاغ. شكرًا!');
      await this.router.navigate(['/report', report.id]);
    });
    this.busy.set(false);
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = undefined;
    this.setPreview(null);
  }
}
