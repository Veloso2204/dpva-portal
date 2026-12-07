import { Injectable, inject, signal, computed } from '@angular/core';
import { ApiService } from './api.service';
import { TokenService } from './token.service';
import { AppNotification } from '../models/models';

/**
 * Notificações do portal.
 *
 * Chegam na hora pelo tempo real (RealtimeService chama `chegou()`); a
 * consulta periódica fica só como rede de segurança, para quando a ligação
 * em tempo real não está disponível.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly api = inject(ApiService);
  private readonly tokens = inject(TokenService);

  private readonly _items = signal<AppNotification[]>([]);
  private readonly _unread = signal(0);
  private timer?: ReturnType<typeof setInterval>;

  readonly items = this._items.asReadonly();
  readonly unread = this._unread.asReadonly();
  readonly hasUnread = computed(() => this._unread() > 0);

  /** Intervalo entre consultas, em milissegundos. */
  private readonly INTERVALO = 60_000;

  /** Começa a acompanhar a caixa do agente com sessão iniciada. */
  start(): void {
    this.refresh();
    this.stop();
    this.timer = setInterval(() => this.refresh(), this.INTERVALO);
  }

  stop(): void {
    if (this.timer) { clearInterval(this.timer); this.timer = undefined; }
  }

  /** Esquece o que está em memória (usado ao terminar sessão). */
  clearLocal(): void {
    this.stop();
    this._items.set([]);
    this._unread.set(0);
  }

  refresh(): void {
    if (!this.tokens.token) return;
    this.api.getNotifications().subscribe({
      next: (r) => { this._items.set(r.items); this._unread.set(r.unread); },
      // Silencioso: uma falha a ir buscar avisos não deve incomodar o agente.
      error: () => {}
    });
  }

  /**
   * Aviso em tempo real: relê a caixa e entrega as notificações que chegaram
   * agora (as que ainda não estavam na lista), para se mostrarem e para se
   * relerem os dados de que falam.
   */
  chegou(novas: (l: AppNotification[]) => void): void {
    if (!this.tokens.token) return;
    const conhecidas = new Set(this._items().map((n) => n.id));
    this.api.getNotifications().subscribe({
      next: (r) => {
        this._items.set(r.items);
        this._unread.set(r.unread);
        const chegadas = r.items.filter((n) => !n.readAt && !conhecidas.has(n.id));
        if (chegadas.length) novas(chegadas);
      },
      error: () => {}
    });
  }

  markRead(n: AppNotification): void {
    if (n.readAt) return;
    this._items.update((l) => l.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
    this._unread.update((u) => Math.max(0, u - 1));
    this.api.markNotificationRead(n.id).subscribe({ error: () => this.refresh() });
  }

  markAllRead(): void {
    const agora = new Date().toISOString();
    this._items.update((l) => l.map((x) => (x.readAt ? x : { ...x, readAt: agora })));
    this._unread.set(0);
    this.api.markAllNotificationsRead().subscribe({ error: () => this.refresh() });
  }

  remove(n: AppNotification): void {
    this._items.update((l) => l.filter((x) => x.id !== n.id));
    if (!n.readAt) this._unread.update((u) => Math.max(0, u - 1));
    this.api.deleteNotification(n.id).subscribe({ error: () => this.refresh() });
  }

  clearAll(): void {
    this._items.set([]);
    this._unread.set(0);
    this.api.clearNotifications().subscribe({ error: () => this.refresh() });
  }
}
