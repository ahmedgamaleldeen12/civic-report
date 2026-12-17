import type { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/guards';
import { AdminPage } from './pages/admin-page';
import { LoginPage } from './pages/login-page';
import { MapPage } from './pages/map-page';
import { MinePage } from './pages/mine-page';
import { NewReportPage } from './pages/new-report-page';
import { ReportPage } from './pages/report-page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'map' },
  { path: 'map', component: MapPage, title: 'الخريطة' },
  { path: 'login', component: LoginPage, canActivate: [guestGuard], title: 'دخول' },
  { path: 'new', component: NewReportPage, canActivate: [authGuard], title: 'بلّغ عن مشكلة' },
  { path: 'report/:id', component: ReportPage, title: 'تفاصيل البلاغ' },
  { path: 'mine', component: MinePage, canActivate: [authGuard], title: 'بلاغاتي' },
  { path: 'admin', component: AdminPage, canActivate: [adminGuard], title: 'لوحة المشرف' },
  { path: '**', redirectTo: 'map' },
];
