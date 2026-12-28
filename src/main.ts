import { isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig } from './app/app.config';
import { StatusBar, Style } from '@capacitor/status-bar';
import { isNative } from './app/core/native';

bootstrapApplication(App, appConfig).catch((err) => console.error(err));

if (!isNative && !isDevMode() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

if (isNative) {
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
}
