import { Component, effect, inject, untracked } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AppState } from './core/app-state';
import { BRAND } from './core/brand';
import { Toast } from './core/toast';
import { Icon, Logo } from './shared/icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Logo],
  template: `
    @if (app.canBrowse()) {
      <header class="appbar">
        <div class="appbar-inner">
          <a routerLink="/map" class="brand" [attr.aria-label]="brand.name">
            <app-logo />
            <span class="brand-text">
              <span class="brand-name">{{ brand.name }}</span>
              <span class="brand-tagline">{{ brand.tagline }}</span>
            </span>
          </a>
          <nav class="topnav" aria-label="القائمة">
            <a routerLink="/map" routerLinkActive="active"><app-icon name="map" [size]="20" />الخريطة</a>
            <a routerLink="/new" routerLinkActive="active"><app-icon name="plus" [size]="20" />بلّغ</a>
            @if (app.user()) {
              <a routerLink="/mine" routerLinkActive="active"><app-icon name="list" [size]="20" />بلاغاتي</a>
            }
            @if (app.isAdmin()) {
              <a routerLink="/admin" routerLinkActive="active"><app-icon name="shield" [size]="20" />المشرف</a>
            }
          </nav>
          <a class="icon-btn" routerLink="/about" title="عن المشروع" aria-label="عن المشروع">
            <app-icon name="info" />
          </a>
          @if (app.user()) {
            <button class="icon-btn" (click)="logout()" title="خروج" aria-label="خروج">
              <app-icon name="logout" />
            </button>
          } @else {
            <a class="icon-btn" routerLink="/login" title="دخول" aria-label="دخول">
              <app-icon name="login" />
            </a>
          }
        </div>
      </header>
    }

    <main [class.page]="app.canBrowse()"><router-outlet /></main>

    @if (app.canBrowse()) {
      <nav class="tabbar" aria-label="التنقل">
        <a class="tab" routerLink="/map" routerLinkActive="active">
          <span class="tab-icon"><app-icon name="map" /></span>الخريطة
        </a>
        @if (app.user()) {
          <a class="tab" routerLink="/mine" routerLinkActive="active">
            <span class="tab-icon"><app-icon name="list" /></span>بلاغاتي
          </a>
        }
        <a class="tab tab-report" routerLink="/new" routerLinkActive="active">
          <span class="tab-icon"><app-icon name="plus" [size]="26" /></span>بلّغ
        </a>
        @if (app.isAdmin()) {
          <a class="tab" routerLink="/admin" routerLinkActive="active">
            <span class="tab-icon"><app-icon name="shield" /></span>المشرف
          </a>
        }
        @if (!app.user()) {
          <a class="tab" routerLink="/login">
            <span class="tab-icon"><app-icon name="user" /></span>دخول
          </a>
        }
      </nav>
    }

    <div class="toast" [class.show]="toast.visible()" [class.error]="toast.kind() === 'error'" role="status" aria-live="polite">
      {{ toast.message() }}
    </div>
  `,
})
export class App {
  protected app = inject(AppState);
  protected toast = inject(Toast);
  protected readonly brand = BRAND;
  private router = inject(Router);

  constructor() {
    // لو المستخدم اتغيّر (مثلًا خرج من تاب تانية)، نطلّعه من الصفحات اللي مبقاش مسموح له بيها
    effect(() => {
      const browse = this.app.canBrowse();
      const user = this.app.user();
      const admin = this.app.isAdmin();
      untracked(() => {
        // قبل أول تنقّل، أو وفيه تنقّل شغّال (زي زرار الخروج)، الـ guards هي اللي بتقرّر
        if (!this.router.navigated || this.router.currentNavigation()) return;
        const url = this.router.url;
        if (!browse && !/^\/(login|register|about)\b/.test(url)) {
          void this.router.navigate(['/login'], { queryParams: { returnUrl: url } });
        } else if (!user && url.startsWith('/mine')) {
          void this.router.navigate(['/login'], { queryParams: { returnUrl: url } });
        } else if (!admin && url.startsWith('/admin')) {
          void this.router.navigateByUrl('/map');
        }
      });
    });
  }

  protected async logout(): Promise<void> {
    await this.app.store.signOut();
    await this.router.navigateByUrl('/login');
  }
}
