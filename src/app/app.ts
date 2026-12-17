import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AppState } from './core/app-state';
import { BRAND } from './core/brand';
import { Toast } from './core/toast';
import { Icon, Logo } from './shared/icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Logo],
  template: `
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
          @if (!app.user()) {
            <a routerLink="/login" routerLinkActive="active"><app-icon name="login" [size]="20" />دخول</a>
          }
        </nav>
        @if (app.user()) {
          <button class="icon-btn" (click)="logout()" title="خروج" aria-label="خروج">
            <app-icon name="logout" />
          </button>
        }
      </div>
    </header>

    @if (app.isDemo()) {
      <div class="demo-banner">وضع التجربة: البيانات محفوظة على الجهاز ده بس</div>
    }

    <main class="page"><router-outlet /></main>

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
        <a class="tab" routerLink="/login" routerLinkActive="active">
          <span class="tab-icon"><app-icon name="user" /></span>دخول
        </a>
      }
    </nav>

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

  protected async logout(): Promise<void> {
    await this.app.store.signOut();
    await this.router.navigateByUrl('/map');
  }
}
