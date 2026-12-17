import { Component, computed, input } from '@angular/core';

// أيقونات خطية 24×24، stroke بلون النص
const PATHS = {
  map: 'M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Z M9 4v13.5 M15 6.5V20',
  plus: 'M12 5v14 M5 12h14',
  list: 'M9 6h11 M9 12h11 M9 18h11 M4.5 6h.01 M4.5 12h.01 M4.5 18h.01',
  shield: 'M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6L12 3Z M9 12l2 2 4-4',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M4.5 20.5c.8-3.6 3.9-5.5 7.5-5.5s6.7 1.9 7.5 5.5',
  logout: 'M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14 M9 8l-4 4 4 4 M5 12h10',
  locate: 'M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z M12 2v3 M12 19v3 M2 12h3 M19 12h3',
  camera: 'M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.6-2.2h5.4L16.3 7h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z M12 16a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  eyeOff: 'M3 3l18 18 M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.9 3.6 M6.4 6.9C3.9 8.6 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1.1 M9.9 9.9a2.5 2.5 0 0 0 3.5 3.5',
  arrow: 'M14 6l-6 6 6 6',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 11v5.5 M12 7.5h.01',
  login: 'M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10 M15 8l4 4-4 4 M19 12H9',
} as const;

export type IconName = keyof typeof PATHS;

@Component({
  selector: 'app-icon',
  host: { style: 'display: inline-flex', 'aria-hidden': 'true' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path [attr.d]="d()" />
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly size = input(22);
  protected readonly d = computed(() => PATHS[this.name()]);
}

/** علامة شارعنا: دبوس على علامة طريق، جوّه لافتة صفرا */
@Component({
  selector: 'app-logo',
  host: { style: 'display: inline-flex' },
  template: `
    <svg class="brand-mark" viewBox="0 0 48 48" role="img" aria-label="شارعنا">
      <rect width="48" height="48" rx="12" fill="#F2B705" />
      <path d="M24 7.5c-6.2 0-11 4.8-11 10.9C13 26.3 24 36.5 24 36.5s11-10.2 11-18.1C35 12.3 30.2 7.5 24 7.5Z" fill="#141B24" />
      <circle cx="24" cy="18.4" r="4.3" fill="#F2B705" />
      <rect x="6" y="40" width="9" height="3" rx="1.5" fill="#141B24" />
      <rect x="19.5" y="40" width="9" height="3" rx="1.5" fill="#141B24" />
      <rect x="33" y="40" width="9" height="3" rx="1.5" fill="#141B24" />
    </svg>
  `,
})
export class Logo {}
