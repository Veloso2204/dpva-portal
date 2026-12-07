import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NotificationService } from '../core/services/notification.service';
import { AuthService } from '../core/services/auth.service';
import { AppNotification } from '../core/models/models';

/**
 * Sino de notificações da barra de navegação.
 *
 * Mostra o número de avisos por ler e abre a caixa do agente. Clicar num aviso
 * marca-o como lido e, quando o aviso aponta para uma secção do portal, leva
 * lá directamente.
 */
@Component({
  selector: 'app-notification-bell',
  standalone: true,
  template: `
    <div class="relative">
      <button (click)="alternar()" class="relative p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-colors"
              [attr.aria-label]="'Notificações' + (notif.unread() ? ' (' + notif.unread() + ' por ler)' : '')"
              [attr.aria-expanded]="aberto()">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>
        </svg>
        @if (notif.unread()) {
          <span class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-gold-500 text-navy-950
                       text-[10px] font-bold grid place-items-center">{{ notif.unread() > 99 ? '99+' : notif.unread() }}</span>
        }
      </button>

      @if (aberto()) {
        <div class="fixed inset-0 z-40" (click)="aberto.set(false)"></div>
        <div class="absolute right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-white/10 bg-navy-900
                    shadow-xl shadow-black/50 z-50 overflow-hidden">

          <div class="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
            <div class="font-display text-white text-sm">
              Notificações
              @if (notif.unread()) { <span class="text-gold-400 text-xs">· {{ notif.unread() }} por ler</span> }
            </div>
            @if (notif.items().length) {
              <button (click)="notif.markAllRead()" class="text-[11px] text-slate-400 hover:text-white">Marcar lidas</button>
            }
          </div>

          <div class="max-h-[22rem] overflow-y-auto divide-y divide-white/5">
            @for (n of notif.items(); track n.id) {
              <div class="flex items-start gap-2 px-4 py-3 transition-colors"
                   [class]="n.readAt ? 'hover:bg-white/[0.03]' : 'bg-gold-500/5 hover:bg-gold-500/10'">
                <button (click)="abrir(n)" class="flex-1 text-left min-w-0">
                  <div class="flex items-center gap-2">
                    @if (!n.readAt) { <span class="w-1.5 h-1.5 rounded-full bg-gold-400 shrink-0"></span> }
                    <span class="text-sm text-white truncate" [class.font-semibold]="!n.readAt">{{ n.title }}</span>
                  </div>
                  @if (n.body) { <div class="text-xs text-slate-400 mt-0.5 line-clamp-2">{{ n.body }}</div> }
                  <div class="text-[11px] text-slate-500 mt-1">{{ quando(n.createdAt) }}</div>
                </button>
                <button (click)="notif.remove(n)" class="text-slate-500 hover:text-red-300 text-lg leading-none shrink-0"
                        aria-label="Remover">&times;</button>
              </div>
            } @empty {
              <div class="px-4 py-10 text-center text-sm text-slate-500">Não tens notificações.</div>
            }
          </div>

          @if (notif.items().length) {
            <div class="px-4 py-2.5 border-t border-white/10">
              <button (click)="limpar()" class="w-full text-center text-[11px] text-slate-400 hover:text-red-300">
                Limpar todas
              </button>
            </div>
          }
        </div>
      }
    </div>
  `
})
export class NotificationBellComponent {
  readonly notif = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly aberto = signal(false);

  alternar(): void {
    const novo = !this.aberto();
    this.aberto.set(novo);
    // Ao abrir, procura avisos entretanto chegados sem esperar pela sondagem.
    if (novo) this.notif.refresh();
  }

  abrir(n: AppNotification): void {
    this.notif.markRead(n);
    if (!n.link) return;
    this.aberto.set(false);

    // Avisos marcados "rota:" apontam para uma página própria (ex.: o Portal FTO)
    // em vez de uma secção do portal do agente.
    if (n.link.startsWith('rota:')) {
      this.router.navigateByUrl(n.link.slice(5));
      return;
    }

    // Avisos marcados "admin:" resolvem-se no Painel de Comando, no separador
    // indicado. Quem não tem acesso ao painel fica no portal do agente.
    if (n.link.startsWith('admin:')) {
      if (this.auth.isSupervision()) {
        this.router.navigate(['/admin'], { queryParams: { t: n.link.slice(6) } });
      } else {
        this.router.navigate(['/agente']);
      }
      return;
    }

    this.router.navigate(['/agente'], { queryParams: { s: n.link } });
  }

  limpar(): void {
    this.notif.clearAll();
    this.aberto.set(false);
  }

  /** Há quanto tempo, em linguagem corrente. */
  quando(iso?: string): string {
    if (!iso) return '';
    const min = Math.floor((Date.now() - +new Date(iso)) / 60000);
    if (min < 1) return 'agora mesmo';
    if (min < 60) return `há ${min} min`;
    const h = Math.floor(min / 60);
    if (h < 24) return `há ${h} h`;
    const d = Math.floor(h / 24);
    return d === 1 ? 'ontem' : `há ${d} dias`;
  }
}
