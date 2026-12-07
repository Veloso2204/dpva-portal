import { Component, inject } from '@angular/core';
import { ToastService, ConfirmService, LoadingService } from '../core/services/ui.service';

@Component({
  selector: 'app-ui-overlay',
  standalone: true,
  template: `
    <!-- Barra de loading global (topo) -->
    @if (loading.active()) {
      <div class="fixed top-0 left-0 right-0 z-[100] h-0.5 overflow-hidden">
        <div class="h-full bg-gold-500 animate-loading-bar"></div>
      </div>
    }

    <!-- Toasts -->
    <div class="fixed z-[90] top-4 right-4 left-4 sm:left-auto sm:w-96 flex flex-col gap-2 pointer-events-none">
      @for (t of toasts.toasts(); track t.id) {
        <div class="pointer-events-auto flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg shadow-black/40 backdrop-blur animate-toast-in"
             [class]="cls(t.type)">
          <span class="mt-0.5 shrink-0" [innerHTML]="icon(t.type)"></span>
          <p class="text-sm flex-1 leading-snug">{{ t.text }}</p>
          <button (click)="toasts.dismiss(t.id)" class="text-current/60 hover:text-current text-lg leading-none">×</button>
        </div>
      }
    </div>

    <!-- Modal de confirmação -->
    @if (confirm.current(); as c) {
      <div class="fixed inset-0 z-[95] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" (click)="confirm.respond(false)">
        <div class="gov-card w-full max-w-sm" (click)="$event.stopPropagation()">
          <div class="p-6">
            <div class="flex items-start gap-3">
              <div class="w-10 h-10 rounded-full grid place-items-center shrink-0"
                   [class]="c.danger ? 'bg-red-500/15 text-red-300' : 'bg-gold-500/15 text-gold-400'">
                <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>
              </div>
              <div>
                <h3 class="font-display text-lg text-white">{{ c.title }}</h3>
                <p class="text-sm text-slate-300 mt-1 whitespace-pre-line">{{ c.message }}</p>
              </div>
            </div>
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="confirm.respond(false)" class="btn-ghost">Cancelar</button>
            <button (click)="confirm.respond(true)" class="btn-gold" [class]="c.danger ? '!bg-red-500 hover:!bg-red-400 !text-white' : ''">{{ c.confirmText }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    @keyframes toast-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
    .animate-toast-in { animation: toast-in .18s ease-out; }
    @keyframes loading-bar { 0% { transform: translateX(-100%); } 50% { transform: translateX(20%); } 100% { transform: translateX(100%); } }
    .animate-loading-bar { animation: loading-bar 1.1s ease-in-out infinite; }
  `]
})
export class UiOverlayComponent {
  readonly toasts = inject(ToastService);
  readonly confirm = inject(ConfirmService);
  readonly loading = inject(LoadingService);

  cls(type: string): string {
    return type === 'success' ? 'bg-emerald-950/90 border-emerald-500/40 text-emerald-200'
      : type === 'error' ? 'bg-red-950/90 border-red-500/40 text-red-200'
      : 'bg-navy-900/95 border-white/15 text-slate-200';
  }
  icon(type: string): string {
    if (type === 'success') return '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>';
    if (type === 'error') return '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>';
    return '<svg width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="9"/></svg>';
  }
}
