import { Injectable, computed, inject, signal } from '@angular/core';
import { STATUSES } from './constants';
import type { Report, Status, Store, User } from './models';
import { LocalStore } from './store/local-store';
import { Toast } from './toast';

const GUEST_KEY = 'shar3na:guest';

/** حالة التطبيق كلها: المستخدم، والبلاغات، والـ store المستخدم */
@Injectable({ providedIn: 'root' })
export class AppState {
  private toast = inject(Toast);

  readonly store: Store = new LocalStore();
  readonly user = signal<User | null>(null);
  readonly reports = signal<Report[]>([]);
  readonly isAdmin = computed(() => this.user()?.role === 'admin');
  readonly publicReports = computed(() => this.reports().filter((r) => !r.hidden));

  /** زائر من غير حساب: يشوف الخريطة ويبلّغ، بس ميأكّدش ومعندوش "بلاغاتي" */
  readonly guest = signal(sessionStorage.getItem(GUEST_KEY) === '1');
  /** مسجّل دخول أو زائر: يقدر يدخل التطبيق */
  readonly canBrowse = computed(() => !!this.user() || this.guest());

  // آخر مكان كانت الخريطة الرئيسية واقفة عليه
  mapCenter: [number, number] | null = null;
  mapZoom: number | null = null;

  private unsub: (() => void) | null = null;

  /** بيخلص لما نعرف المستخدم مسجّل ولا لأ (أول رد من الـ auth) */
  async boot(): Promise<void> {
    await new Promise<void>((resolve) => {
      let first = true;
      this.store.init((user) => {
        const roleChanged = first || (this.user()?.role ?? null) !== (user?.role ?? null);
        this.user.set(user);
        if (user) this.setGuest(false);
        if (roleChanged) this.subscribe();
        if (first) {
          first = false;
          resolve();
        }
      });
    });
  }

  setGuest(on: boolean): void {
    this.guest.set(on);
    if (on) sessionStorage.setItem(GUEST_KEY, '1');
    else sessionStorage.removeItem(GUEST_KEY);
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
