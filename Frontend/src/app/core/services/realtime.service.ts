import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import Echo from 'laravel-echo';
import Pusher from 'pusher-js';
import { environment } from '../../../environments/environment';
import { AppNotification } from '../models/models';
import { AuthService } from './auth.service';
import { DataService } from './data.service';
import { NotificationService } from './notification.service';
import { TokenService } from './token.service';
import { ToastService } from './ui.service';

/** Ligação ao Reverb, como a API a publica em /api/realtime. */
interface RealtimeConfig {
  enabled: boolean;
  key?: string;
  host?: string;
  port?: number;
  scheme?: 'http' | 'https';
}

/**
 * Coleções de que cada tipo de notificação fala. Quando uma notificação chega,
 * relêem-se também estas — mesmo que o aviso da própria coleção se perca, o
 * que a notificação anuncia já está no ecrã quando o agente a abre.
 */
const COLECOES_DA_NOTIFICACAO: Record<string, string[]> = {
  apreensao: ['impounds', 'civilianVehicles'],
  ausencia: ['absences'],
  calendario: ['trainingEvents'],
  candidatura: ['applications', 'officers'],
  certificado: ['certificates'],
  civil: ['civilians'],
  coacao: ['coercionMeasures'],
  conta: ['officers'],
  evento: ['eventRequests', 'trainingEvents'],
  exame: ['examRequests', 'officers'],
  fto: ['reports'],
  juridico: ['legalRequests'],
  legal: ['legals', 'legalRequests'],
  mandado: ['warrants'],
  marcacao: ['appointments'],
  noticia: ['news'],
  password: ['resets'],
  promocao: ['promotions', 'officers'],
  queixa: ['complaints'],
  reuniao: ['civilianMeetings', 'trainingEvents'],
  trim: ['patrolReports'],
};

/**
 * Tempo real: o servidor avisa "a coleção X mudou" e o portal relê-a.
 *
 * Os avisos não trazem dados — os dados vêm do bootstrap, que é onde estão as
 * regras de quem vê o quê. Liga-se sozinho quando há sessão (agente, civil ou
 * foro) e desliga-se ao terminar a sessão. Se o servidor de tempo real não
 * estiver configurado ou cair, o portal continua com a sondagem periódica.
 *
 * Canais:
 * - agente: `agentes`, `agente.{id}` (notificações, os seus mandados) e, na
 *   supervisão, `supervisao`;
 * - civil: `civil.{id}`;
 * - foro: `foro`;
 * - todos com sessão: `publico` (efetivo, alerta, notícias, unidades, frota).
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly data = inject(DataService);
  private readonly notif = inject(NotificationService);
  private readonly tokens = inject(TokenService);
  private readonly toast = inject(ToastService);

  private echo?: Echo<'reverb'>;
  private config?: Promise<RealtimeConfig>;
  private sessao: string | null = null;
  private recebidas = new Set<string>();
  private pendentes = new Set<string>();
  private espera?: ReturnType<typeof setTimeout>;
  /** Quando cada coleção foi relida pela última vez (ms). */
  private relidaEm = new Map<string, number>();
  private caiu = false;

  /** Ligado ao servidor de tempo real neste momento. */
  readonly ligado = signal(false);

  /** Espera antes de reler — junta os avisos de uma mesma ação num só pedido. */
  private readonly ESPERA = 300;

  constructor() {
    effect(() => {
      const agente = this.auth.currentUser();
      const civil = this.auth.civilianUser();
      const foro = this.auth.legalUser();
      const supervisao = this.auth.isSupervision();
      const sessao = agente ? `agente:${agente.id}:${supervisao}`
        : civil ? `civil:${civil.id}`
        : foro ? `foro:${foro.id}`
        : null;
      untracked(() => {
        if (sessao === this.sessao) return;
        this.sessao = sessao;
        this.desligar();
        if (agente) this.ligar(['agentes', `agente.${agente.id}`, ...(supervisao ? ['supervisao'] : [])]);
        else if (civil) this.ligar([`civil.${civil.id}`]);
        else if (foro) this.ligar(['foro']);
      });
    });
  }

  private async ligar(privados: string[]): Promise<void> {
    const token = this.tokens.token;
    if (!environment.useApi || !token) return;

    const sessao = this.sessao;
    const cfg = await this.lerConfig();
    // A sessão pode ter mudado enquanto se esperava pela configuração.
    if (!cfg.enabled || sessao !== this.sessao) return;

    const tls = cfg.scheme === 'https';
    this.echo = new Echo({
      broadcaster: 'reverb',
      Pusher,
      key: cfg.key!,
      wsHost: cfg.host,
      wsPort: cfg.port ?? (tls ? 443 : 80),
      wssPort: cfg.port ?? 443,
      forceTLS: tls,
      enabledTransports: ['ws', 'wss'],
      authEndpoint: `${environment.apiUrl}/broadcasting/auth`,
      auth: { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } },
    });

    const ouvir = (e: { colecao: string }) => this.aviso(e.colecao);
    for (const canal of privados) this.echo.private(canal).listen('.alteracao', ouvir);
    this.echo.channel('publico').listen('.alteracao', ouvir);

    // Ao voltar depois de uma quebra de ligação pode ter-se perdido algum
    // aviso: relê o que já tinha mudado nesta sessão e a caixa de notificações.
    const ligacao = (this.echo.connector as any).pusher?.connection;
    ligacao?.bind('state_change', ({ current }: { current: string }) => {
      this.ligado.set(current === 'connected');
      if (current === 'connected' && this.caiu) {
        this.caiu = false;
        this.recebidas.forEach((c) => this.pendentes.add(c));
        this.agendar();
        if (this.auth.currentUser()) this.notif.refresh();
      }
      if (current === 'unavailable' || current === 'disconnected') this.caiu = true;
    });
  }

  private desligar(): void {
    clearTimeout(this.espera);
    this.pendentes.clear();
    this.recebidas.clear();
    this.relidaEm.clear();
    this.echo?.disconnect();
    this.echo = undefined;
    this.caiu = false;
    this.ligado.set(false);
  }

  private aviso(colecao: string): void {
    if (colecao === 'notifications') {
      this.notif.chegou((novas) => this.notificacoesNovas(novas));
      return;
    }
    this.recebidas.add(colecao);
    this.pendentes.add(colecao);
    this.agendar();
  }

  /** Mostra o que chegou e relê os dados de que as notificações falam. */
  private notificacoesNovas(novas: AppNotification[]): void {
    this.toast.info(novas.length === 1 ? `🔔 ${novas[0].title}` : `🔔 ${novas.length} notificações novas`);
    // O aviso da própria coleção costuma chegar primeiro: não se relê de novo
    // o que acabou de ser relido.
    const agora = Date.now();
    for (const n of novas) {
      for (const c of COLECOES_DA_NOTIFICACAO[n.kind] ?? []) {
        if (agora - (this.relidaEm.get(c) ?? 0) > 3000) this.pendentes.add(c);
      }
    }
    if (this.pendentes.size) this.agendar();
  }

  /** Junta os avisos que chegam seguidos e relê tudo de uma vez. */
  private agendar(): void {
    clearTimeout(this.espera);
    this.espera = setTimeout(() => {
      const colecoes = [...this.pendentes];
      this.pendentes.clear();
      const agora = Date.now();
      colecoes.forEach((c) => this.relidaEm.set(c, agora));
      this.data.recarregarColecoes(colecoes);
    }, this.ESPERA);
  }

  /** A configuração pede-se uma vez; se falhar, tenta-se na próxima sessão. */
  private lerConfig(): Promise<RealtimeConfig> {
    this.config ??= new Promise<RealtimeConfig>((resolve) => {
      this.http.get<RealtimeConfig>(`${environment.apiUrl}/realtime`).subscribe({
        next: (c) => resolve(c),
        error: () => { this.config = undefined; resolve({ enabled: false }); },
      });
    });
    return this.config;
  }
}
