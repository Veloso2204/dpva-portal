import { Injectable, signal, computed } from '@angular/core';

// ===== Toasts (notificações) =====
export type ToastType = 'success' | 'error' | 'info';
export interface Toast { id: number; type: ToastType; text: string; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = this._toasts.asReadonly();
  private seq = 0;

  show(text: string, type: ToastType = 'info', ms = 3800): void {
    const id = ++this.seq;
    this._toasts.update((l) => [...l, { id, type, text }]);
    if (ms > 0) setTimeout(() => this.dismiss(id), ms);
  }
  success(text: string): void { this.show(text, 'success'); }
  error(text: string): void { this.show(text, 'error', 6000); }
  info(text: string): void { this.show(text, 'info'); }
  dismiss(id: number): void { this._toasts.update((l) => l.filter((t) => t.id !== id)); }
}

// ===== Confirmação (modal) =====
export interface ConfirmRequest {
  title: string;
  message: string;
  confirmText: string;
  danger: boolean;
  resolve: (ok: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly current = signal<ConfirmRequest | null>(null);

  ask(opts: { title?: string; message: string; confirmText?: string; danger?: boolean }): Promise<boolean> {
    return new Promise((resolve) => {
      this.current.set({
        title: opts.title ?? 'Confirmar',
        message: opts.message,
        confirmText: opts.confirmText ?? 'Confirmar',
        danger: opts.danger ?? true,
        resolve
      });
    });
  }
  respond(ok: boolean): void {
    const c = this.current();
    if (c) { c.resolve(ok); this.current.set(null); }
  }
}

// ===== Loading global (spinner) =====
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly _count = signal(0);
  readonly active = computed(() => this._count() > 0);
  start(): void { this._count.update((n) => n + 1); }
  stop(): void { this._count.update((n) => Math.max(0, n - 1)); }
}
