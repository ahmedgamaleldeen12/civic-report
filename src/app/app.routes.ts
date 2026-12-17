import type { Routes } from '@angular/router';
import { adminGuard, authGuard, browseGuard, guestGuard } from './core/guards';
import { AboutPage } from './pages/about-page';
import { AdminPage } from './pages/admin-page';
import { LoginPage } from './pages/login-page';
import { MapPage } from './pages/map-page';
import { MinePage } from './pages/mine-page';
import { NewReportPage } from './pages/new-report-page';
import { ReportPage } from './pages/report-page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: LoginPage, canActivate: [guestGuard], title: 'دخول' },
  { path: 'register', component: LoginPage, canActivate: [guestGuard], title: 'حساب جديد', data: { register: true } },
  { path: 'about', component: AboutPage, title: 'عن المشروع' },
  { path: 'map', component: MapPage, canActivate: [browseGuard], title: 'الخريطة' },
  { path: 'new', component: NewReportPage, canActivate: [browseGuard], title: 'بلّغ عن مشكلة' },
  { path: 'report/:id', component: ReportPage, canActivate: [browseGuard], title: 'تفاصيل البلاغ' },
  { path: 'mine', component: MinePage, canActivate: [authGuard], title: 'بلاغاتي' },
  { path: 'admin', component: AdminPage, canActivate: [adminGuard], title: 'لوحة المشرف' },
  { path: '**', redirectTo: 'login' },
];
