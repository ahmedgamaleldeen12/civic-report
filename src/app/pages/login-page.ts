import { Component, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AppState } from '../core/app-state';
import { BRAND } from '../core/brand';
import { Toast } from '../core/toast';
import { Logo } from '../shared/icon';

@Component({
  selector: 'app-login-page',
  imports: [Logo],
  template: `
    <section class="card narrow">
      <div class="card-header">
        <app-logo />
        <div>
          <div class="eyebrow">{{ brand.name }}</div>
          <h1>أهلًا بيك</h1>
        </div>
      </div>
      <p class="note">البيانات بتتحفظ على الجهاز ده بس.</p>
      <form class="form" (submit)="submit($event, form)" #form>
        <label>اسمك<input name="name" required maxlength="40" autocomplete="name" /></label>
        <label class="check"><input type="checkbox" name="admin" /> ادخل كمشرف</label>
        <button class="btn primary big" [disabled]="busy()">دخول</button>
      </form>
    </section>
  `,
})
export class LoginPage {
  protected app = inject(AppState);
  private toast = inject(Toast);
  private router = inject(Router);

  protected readonly brand = BRAND;
  readonly returnUrl = input<string>(); // من ?returnUrl=
  protected readonly busy = signal(false);

  constructor() {
    // أول ما المستخدم يدخل، يرجع للصفحة اللي كان رايحها
    effect(() => {
      if (this.app.user()) this.router.navigateByUrl(this.returnUrl() || '/map', { replaceUrl: true });
    });
  }

  protected async submit(event: Event, form: HTMLFormElement): Promise<void> {
    event.preventDefault();
    const fd = new FormData(form);
    const data = { name: String(fd.get('name') ?? ''), admin: fd.has('admin') };
    this.busy.set(true);
    await this.toast.guard(() => this.app.store.signIn(data));
    this.busy.set(false);
  }
}
