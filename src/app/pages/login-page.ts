import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AppState } from '../core/app-state';
import { BRAND } from '../core/brand';
import { Toast } from '../core/toast';
import { Logo } from '../shared/icon';

/** صفحة البداية: دخول (#/login) أو حساب جديد (#/register) */
@Component({
  selector: 'app-login-page',
  imports: [Logo, RouterLink],
  template: `
    <div class="auth">
      <header class="auth-hero">
        <app-logo />
        <h1 class="auth-brand">{{ brand.name }}</h1>
        <p class="auth-tagline">{{ brand.tagline }}</p>
      </header>

      <section class="card auth-card">
        <nav class="segmented" aria-label="دخول أو حساب جديد">
          <a routerLink="/login" [class.active]="!isRegister()" [queryParams]="query()" replaceUrl>دخول</a>
          <a routerLink="/register" [class.active]="isRegister()" [queryParams]="query()" replaceUrl>حساب جديد</a>
        </nav>

        <h2 class="auth-title">{{ isRegister() ? 'اعمل حساب جديد' : 'أهلًا بيك تاني' }}</h2>

        <form class="form" (submit)="submit($event, form)" #form>
          @if (isRegister()) {
            <label>اسمك<input name="name" required maxlength="40" autocomplete="name" /></label>
          }
          <label>
            الإيميل
            <input name="email" type="email" required autocomplete="email" inputmode="email" dir="ltr" />
          </label>
          <label>
            كلمة السر
            <input
              name="password"
              type="password"
              required
              minlength="6"
              dir="ltr"
              [attr.autocomplete]="isRegister() ? 'new-password' : 'current-password'"
            />
          </label>
          @if (isRegister()) {
            <label>
              تأكيد كلمة السر
              <input name="confirm" type="password" required minlength="6" dir="ltr" autocomplete="new-password" />
            </label>
          }
          <button class="btn primary big" [disabled]="busy()">
            {{ isRegister() ? 'اعمل الحساب' : 'دخول' }}
          </button>
        </form>

        <p class="auth-switch">
          @if (isRegister()) {
            عندك حساب؟ <a class="link" routerLink="/login" [queryParams]="query()" replaceUrl>سجّل دخول</a>
          } @else {
            معندكش حساب؟ <a class="link" routerLink="/register" [queryParams]="query()" replaceUrl>اعمل حساب جديد</a>
          }
        </p>
      </section>

      <div class="auth-guest">
        <span>أو</span>
        <button type="button" class="btn ghost big" (click)="continueAsGuest()">بلّغ من غير حساب</button>
        <p class="hint">بلاغك هيبقى مجهول، ومش هتقدر تأكّد على بلاغات الجيران.</p>
        <a class="link" routerLink="/about">عن المشروع</a>
      </div>
    </div>
  `,
})
export class LoginPage {
  protected app = inject(AppState);
  private toast = inject(Toast);
  private router = inject(Router);

  protected readonly brand = BRAND;
  readonly returnUrl = input<string>(); // من ?returnUrl=
  readonly register = input<boolean>(false); // من data في الـ route
  protected readonly isRegister = computed(() => !!this.register());
  protected readonly query = computed(() => (this.returnUrl() ? { returnUrl: this.returnUrl() } : {}));
  protected readonly busy = signal(false);

  constructor() {
    // أول ما المستخدم يدخل، يرجع للصفحة اللي كان رايحها
    effect(() => {
      if (this.app.user()) this.router.navigateByUrl(this.returnUrl() || '/map', { replaceUrl: true });
    });
  }

  protected continueAsGuest(): void {
    this.app.setGuest(true);
    this.router.navigateByUrl(this.returnUrl() || '/new', { replaceUrl: true });
  }

  protected async submit(event: Event, form: HTMLFormElement): Promise<void> {
    event.preventDefault();
    const fd = new FormData(form);
    const get = (k: string) => String(fd.get(k) ?? '');
    const creds = { email: get('email'), password: get('password') };

    if (this.isRegister() && creds.password !== get('confirm')) {
      this.toast.show('كلمتين السر مش زي بعض.', 'error');
      return;
    }

    this.busy.set(true);
    await this.toast.guard(() =>
      this.isRegister()
        ? this.app.store.signUp({ ...creds, name: get('name') })
        : this.app.store.signIn(creds),
    );
    this.busy.set(false);
  }
}
