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
          <h1>{{ signUp() ? 'حساب جديد' : 'أهلًا بيك' }}</h1>
        </div>
      </div>
      @if (app.isDemo()) {
        <p class="note">
          ده <b>وضع التجربة</b>: البيانات بتتحفظ على الجهاز ده بس. عشان تشغّله بجد، حط بيانات Supabase في
          <code>src/app/core/config.ts</code>.
        </p>
        <form class="form" (submit)="submit($event, form)" #form>
          <label>اسمك<input name="name" required maxlength="40" autocomplete="name" /></label>
          <label class="check"><input type="checkbox" name="admin" /> ادخل كمشرف (للتجربة)</label>
          <button class="btn primary big" [disabled]="busy()">دخول</button>
        </form>
      } @else {
        <form class="form" (submit)="submit($event, form)" #form>
          @if (signUp()) {
            <label>اسمك<input name="name" required maxlength="40" autocomplete="name" /></label>
          }
          <label>الإيميل<input name="email" type="email" required autocomplete="email" /></label>
          <label>
            كلمة السر
            <input
              name="password"
              type="password"
              required
              minlength="6"
              [attr.autocomplete]="signUp() ? 'new-password' : 'current-password'"
            />
          </label>
          <button class="btn primary big" [disabled]="busy()">{{ signUp() ? 'اعمل الحساب' : 'دخول' }}</button>
        </form>
        <button class="link" (click)="signUp.set(!signUp())">
          {{ signUp() ? 'عندك حساب؟ سجّل دخول' : 'معندكش حساب؟ اعمل حساب جديد' }}
        </button>
      }
    </section>
  `,
})
export class LoginPage {
  protected app = inject(AppState);
  private toast = inject(Toast);
  private router = inject(Router);

  protected readonly brand = BRAND;
  readonly returnUrl = input<string>(); // من ?returnUrl=
  protected readonly signUp = signal(false);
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
    const data = {
      name: String(fd.get('name') ?? ''),
      email: String(fd.get('email') ?? ''),
      password: String(fd.get('password') ?? ''),
      admin: fd.has('admin'),
    };
    this.busy.set(true);
    await this.toast.guard(async () => {
      if (!this.signUp()) return this.app.store.signIn(data);
      const { confirmEmail } = await this.app.store.signUp(data);
      if (confirmEmail) {
        // تأكيد الإيميل مفعّل في Supabase: يأكّد وبعدين يسجّل دخول
        this.signUp.set(false);
        this.toast.show('بعتنالك إيميل. اضغط على اللينك اللي فيه، وبعدين سجّل دخول.');
      }
    });
    this.busy.set(false);
  }
}
