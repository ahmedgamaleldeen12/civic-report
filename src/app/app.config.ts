import {
  type ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { TitleStrategy, provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { routes } from './app.routes';
import { AppState } from './core/app-state';
import { BrandTitleStrategy } from './core/title-strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // روابط #/map زي النسخة القديمة، وبتشتغل جوّه Capacitor من غير إعدادات سيرفر
    provideRouter(routes, withHashLocation(), withComponentInputBinding()),
    // نستنى نعرف المستخدم مسجّل ولا لأ قبل أول صفحة، عشان الـ guards تشتغل صح
    { provide: TitleStrategy, useClass: BrandTitleStrategy },
    provideAppInitializer(() => inject(AppState).boot()),
  ],
};
