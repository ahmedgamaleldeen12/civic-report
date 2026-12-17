import { Injectable, signal } from '@angular/core';

export type ToastKind = 'ok' | 'error';

@Injectable({ providedIn: 'root' })
export class Toast {
  readonly message = signal('');
  readonly kind = signal<ToastKind>('ok');
  readonly visible = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  show(message: string, kind: ToastKind = 'ok'): void {
    this.message.set(message);
    this.kind.set(kind);
    this.visible.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.visible.set(false), 3500);
  }

  /** يشغّل العملية ويعرض أي خطأ كرسالة. يرجّع true لو نجحت. */
  async guard(fn: () => Promise<unknown>): Promise<boolean> {
    try {
      await fn();
      return true;
    } catch (e) {
      this.show((e as Error)?.message || 'حصل خطأ.', 'error');
      return false;
    }
  }
}
