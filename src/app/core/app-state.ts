import { Injectable, computed, inject, signal } from '@angular/core';
import { isBackendConfigured } from './config';
import { STATUSES } from './constants';
import type { Report, Status, Store, User } from './models';
import { LocalStore } from './store/local-store';
import { Toast } from './toast';

/** حالة التطبيق كلها: المستخدم، والبلاغات، والـ store المستخدم */
@Injectable({ providedIn: 'root' })
export class AppState {
  private toast = inject(Toast);

  store!: Store;
  readonly user = signal<User | null>(null);
  readonly reports = signal<Report[]>([]);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly publicReports = computed(() => this.reports().filter((r) => !r.hidden));
  readonly isDemo = signal(false);

  // آخر مكان كانت الخريطة الرئيسية واقفة عليه
  mapCenter: [number, number] | null = null;
  mapZoom: number | null = null;

  private unsub: (() => void) | null = null;

  /** بيخلص لما نعرف المستخدم مسجّل ولا لأ (أول رد من الـ auth) */
  async boot(): Promise<void> {
    // Supabase بيتحمّل بس لو الإعدادات موجودة، عشان وضع التجربة يفضل خفيف
    this.store = isBackendConfigured
      ? new (await import('./store/supabase-store')).SupabaseStore()
      : new LocalStore();
    this.isDemo.set(this.store.mode === 'demo');

    await new Promise<void>((resolve) => {
      let first = true;
      this.store.init((user) => {
        const roleChanged = first || (this.user()?.role ?? null) !== (user?.role ?? null);
        this.user.set(user);
        if (roleChanged) this.subscribe();
        if (first) {
          first = false;
          resolve();
        }
      });
    });
  }

  private subscribe(): void {
    this.unsub?.();
    this.unsub = this.store.subscribeReports(
      { admin: this.isAdmin() },
      (reports) => this.reports.set(reports),
      (err) => this.toast.show(`مش قادر أحمّل البلاغات: ${err.message}`, 'error'),
    );
  }

  async changeStatus(report: Report, status: Status): Promise<void> {
    await this.toast.guard(async () => {
      await this.store.setStatus(report.id, status);
      this.toast.show(`الحالة بقت: ${STATUSES[status].label}`);
    });
  }

  async toggleHidden(report: Report): Promise<void> {
    await this.toast.guard(async () => {
      await this.store.setHidden(report.id, !report.hidden);
      this.toast.show(report.hidden ? 'البلاغ ظهر تاني' : 'البلاغ اتخفى');
    });
  }
}
