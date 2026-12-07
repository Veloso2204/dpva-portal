import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { DataService } from './core/services/data.service';
import { LogoComponent } from './shared/logo.component';
import { UiOverlayComponent } from './shared/ui-overlay.component';
import { AvatarComponent } from './shared/avatar.component';
import { NotificationBellComponent } from './shared/notification-bell.component';
import { ToastService } from './core/services/ui.service';
import { ApiService } from './core/services/api.service';
import { RealtimeService } from './core/services/realtime.service';
import { AlertLevel } from './core/models/models';
import { environment } from '../environments/environment';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LogoComponent, UiOverlayComponent, AvatarComponent, NotificationBellComponent],
  template: `
    <app-ui-overlay />
    <div class="min-h-screen flex flex-col">
      <!-- Top utility bar -->
      <div class="bg-navy-950 border-b border-white/5 text-[11px] tracking-wide text-slate-400">
        <div class="max-w-7xl mx-auto px-4 h-8 flex items-center justify-between">
          <span class="hidden sm:inline">REPÚBLICA DE VILA AURORA · DEPARTAMENTO DE POLÍCIA</span>
          <div class="flex items-center gap-2">
            <span class="w-1.5 h-1.5 rounded-full" [class]="alertDot()"></span>
            <span>NÍVEL DE ALERTA:
              <span class="font-semibold" [class]="alertText()">{{ alert().level }}</span>
            </span>
          </div>
        </div>
      </div>

      <!-- Main header -->
      <header class="sticky top-0 z-40 bg-navy-900/95 backdrop-blur border-b border-white/10 shadow-lg shadow-black/40">
        <div class="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          <a routerLink="/" class="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <app-logo [size]="38" />
            <div class="leading-tight min-w-0">
              <div class="font-display font-semibold text-white text-sm sm:text-lg tracking-wide truncate">POLÍCIA DE VILA AURORA</div>
              <div class="text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-gold-500 truncate">Prevenir · Proteger · Servir</div>
            </div>
          </a>

          <!-- Desktop nav -->
          <nav class="hidden lg:flex items-center gap-1 ml-6 text-sm">
            @for (l of nav(); track l.path) {
              <a [routerLink]="l.path" routerLinkActive="text-gold-400 bg-white/5"
                 [routerLinkActiveOptions]="{ exact: l.path === '/' }"
                 class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                {{ l.label }}
              </a>
            }
            <!-- Portais externos ao dashboard: o FTO só existe para instrutores. -->
            @if (auth.isFTO() && auth.canAccessPortal()) {
              <a routerLink="/fto" routerLinkActive="text-gold-400 bg-white/5"
                 class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-colors">Portal FTO</a>
            }
            @if (auth.isLoggedIn()) {
              <button (click)="irParaForense()" [disabled]="forenseLoading()"
                      class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 transition-colors disabled:opacity-60 disabled:cursor-wait">
                {{ forenseLoading() ? 'A abrir…' : 'Portal Forense' }}
              </button>
            }
          </nav>

          <div class="ml-auto flex items-center gap-2">
            <!-- Ações (apenas desktop ≥ lg) -->
            <div class="hidden lg:flex items-center gap-2">
              @if (auth.isLoggedIn()) {
                @if (!auth.canAccessPortal() && !auth.canAccessPanel()) {
                  <span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30">Fora de Serviço</span>
                }
                <app-notification-bell />
                <!-- Avatar do agente com menu de acessos -->
                <div class="relative">
                  <button (click)="userMenuOpen.set(!userMenuOpen())" class="flex items-center gap-2 rounded-full hover:bg-white/5 pl-1 pr-2 py-1 transition-colors" [attr.aria-expanded]="userMenuOpen()">
                    <app-avatar [name]="auth.currentUser()?.name ?? ''" [color]="auth.currentUser()?.photo ?? '#1c3160'" [photoUrl]="auth.currentUser()?.photoUrl" [size]="34" />
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-slate-400"><path d="m6 9 6 6 6-6"/></svg>
                  </button>
                  @if (userMenuOpen()) {
                    <div class="fixed inset-0 z-40" (click)="userMenuOpen.set(false)"></div>
                    <div class="absolute right-0 mt-2 w-60 rounded-xl border border-white/10 bg-navy-900 shadow-xl shadow-black/50 z-50 overflow-hidden">
                      <div class="flex items-center gap-3 px-4 py-3 border-b border-white/10">
                        <app-avatar [name]="auth.currentUser()?.name ?? ''" [color]="auth.currentUser()?.photo ?? '#1c3160'" [photoUrl]="auth.currentUser()?.photoUrl" [size]="40" />
                        <div class="min-w-0">
                          <div class="text-sm font-semibold text-white truncate">{{ auth.currentUser()?.name }}</div>
                          <div class="text-[11px] text-gold-500">{{ auth.currentUser()?.rank }}</div>
                        </div>
                      </div>
                      <div class="py-1">
                        @if (auth.canAccessPortal()) {
                          <a routerLink="/agente" (click)="userMenuOpen.set(false)" class="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg> Dashboard</a>
                        }
                        @if (auth.isFTO() && auth.canAccessPortal()) {
                          <a routerLink="/fto" (click)="userMenuOpen.set(false)" class="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg> Portal FTO</a>
                        }
                        @if (auth.canAccessPanel()) {
                          <a routerLink="/admin" (click)="userMenuOpen.set(false)" class="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v18M3 7l9-4 9 4M5 10v6M19 10v6M3 16h4M17 16h4"/></svg> Painel de Comando</a>
                        }
                        <a routerLink="/mudar-password" (click)="userMenuOpen.set(false)" class="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Mudar password</a>
                      </div>
                      <div class="border-t border-white/10 py-1">
                        @if (auth.currentUser()?.discordId) {
                          <button (click)="unlinkDiscord(); userMenuOpen.set(false)" class="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5 text-left"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" class="text-indigo-400"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.2.4a18 18 0 0 1 4.3 1.3 16.7 16.7 0 0 0-14.9 0A18 18 0 0 1 8.8 3.4L8.6 3a19.8 19.8 0 0 0-4.9 1.4C.6 9 .1 13.5.3 17.9a20 20 0 0 0 6 3l.5-.7a13 13 0 0 1-2-1l.5-.3a14.3 14.3 0 0 0 12.3 0l.5.3c-.6.4-1.3.7-2 1l.4.7a20 20 0 0 0 6-3c.4-5.2-.6-9.6-3.7-13.5ZM8.5 15.3c-1.2 0-2.1-1.1-2.1-2.4S7.3 10.5 8.5 10.5s2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4Zm7 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4Z"/></svg> Desvincular do Discord</button>
                        } @else {
                          <button (click)="linkDiscord(); userMenuOpen.set(false)" class="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/5 text-left"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" class="text-indigo-400"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.2.4a18 18 0 0 1 4.3 1.3 16.7 16.7 0 0 0-14.9 0A18 18 0 0 1 8.8 3.4L8.6 3a19.8 19.8 0 0 0-4.9 1.4C.6 9 .1 13.5.3 17.9a20 20 0 0 0 6 3l.5-.7a13 13 0 0 1-2-1l.5-.3a14.3 14.3 0 0 0 12.3 0l.5.3c-.6.4-1.3.7-2 1l.4.7a20 20 0 0 0 6-3c.4-5.2-.6-9.6-3.7-13.5ZM8.5 15.3c-1.2 0-2.1-1.1-2.1-2.4S7.3 10.5 8.5 10.5s2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4Zm7 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4Z"/></svg> Ligar com Discord</button>
                        }
                        <button (click)="logout(); userMenuOpen.set(false)" class="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-300 hover:bg-white/5 text-left"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg> Terminar Sessão</button>
                      </div>
                    </div>
                  }
                </div>
              } @else if (auth.isCivilianLoggedIn()) {
                <span class="text-xs text-slate-300">Cidadão: <span class="text-white font-semibold">{{ auth.civilianUser()?.fullName }}</span></span>
                <a routerLink="/cidadao" class="btn-ghost !py-1.5 text-xs">A Minha Conta</a>
                <button (click)="logout()" class="btn-ghost !py-1.5 text-xs">Sair</button>
              } @else if (auth.isLegalLoggedIn()) {
                <span class="text-xs text-slate-300">{{ auth.legalUser()?.type }}: <span class="text-white font-semibold">{{ auth.legalUser()?.fullName }}</span></span>
                <a routerLink="/juridico" class="btn-ghost !py-1.5 text-xs">Pedidos</a>
                <button (click)="logout()" class="btn-ghost !py-1.5 text-xs">Sair</button>
              } @else {
                <a routerLink="/cidadao" class="btn-gold !py-1.5 text-xs">Portal do Cidadão</a>
                <a routerLink="/login" class="btn-ghost !py-1.5 text-xs">Acesso de Agentes</a>
              }
            </div>

            <!-- Botão de menu (apenas telemóvel/tablet) -->
            <button (click)="mobileOpen.set(!mobileOpen())" class="lg:hidden btn-ghost !px-2 !py-1.5" aria-label="Menu" [attr.aria-expanded]="mobileOpen()">
              @if (mobileOpen()) {
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
              } @else {
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>
              }
            </button>
          </div>
        </div>

        <!-- Mobile nav (menu que abre para baixo) -->
        @if (mobileOpen()) {
          <nav class="lg:hidden border-t border-white/10 bg-navy-900 px-4 py-3 flex flex-col gap-1 text-sm">
            @for (l of nav(); track l.path) {
              <a [routerLink]="l.path" (click)="mobileOpen.set(false)" routerLinkActive="text-gold-400 bg-white/5"
                 [routerLinkActiveOptions]="{ exact: l.path === '/' }"
                 class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">{{ l.label }}</a>
            }

            <div class="border-t border-white/10 my-2"></div>

            @if (auth.isLoggedIn()) {
              <div class="flex items-center gap-3 px-3 py-2">
                <app-avatar [name]="auth.currentUser()?.name ?? ''" [color]="auth.currentUser()?.photo ?? '#1c3160'" [photoUrl]="auth.currentUser()?.photoUrl" [size]="36" />
                <div class="min-w-0"><div class="text-sm font-semibold text-white truncate">{{ auth.currentUser()?.name }}</div><div class="text-[11px] text-gold-500">{{ auth.currentUser()?.rank }}</div></div>
              </div>
              @if (auth.isFTO() && auth.canAccessPortal()) {
                <a routerLink="/fto" (click)="mobileOpen.set(false)" class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">Portal FTO</a>
              }
              <button (click)="irParaForense(); mobileOpen.set(false)" [disabled]="forenseLoading()"
                      class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5 text-left disabled:opacity-60">Portal Forense</button>
              @if (auth.canAccessPanel()) {
                <a routerLink="/admin" (click)="mobileOpen.set(false)" class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">Painel de Comando</a>
              }
              @if (auth.canAccessPortal()) {
                <a routerLink="/agente" (click)="mobileOpen.set(false)" class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">Dashboard</a>
              } @else if (!auth.canAccessPanel()) {
                <span class="px-3 py-2 text-xs text-amber-300">Estás fora de serviço.</span>
              }
              <button (click)="logout(); mobileOpen.set(false)" class="btn-ghost justify-center text-xs mt-2">Terminar Sessão</button>
            } @else if (auth.isCivilianLoggedIn()) {
              <div class="px-3 py-1 text-xs text-slate-400">Cidadão: <span class="text-white font-semibold">{{ auth.civilianUser()?.fullName }}</span></div>
              <a routerLink="/cidadao" (click)="mobileOpen.set(false)" class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">A Minha Conta</a>
              <button (click)="logout(); mobileOpen.set(false)" class="btn-ghost justify-center text-xs mt-2">Terminar Sessão</button>
            } @else if (auth.isLegalLoggedIn()) {
              <div class="px-3 py-1 text-xs text-slate-400">{{ auth.legalUser()?.type }}: <span class="text-white font-semibold">{{ auth.legalUser()?.fullName }}</span></div>
              <a routerLink="/juridico" (click)="mobileOpen.set(false)" class="px-3 py-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5">Pedidos</a>
              <button (click)="logout(); mobileOpen.set(false)" class="btn-ghost justify-center text-xs mt-2">Terminar Sessão</button>
            } @else {
              <div class="flex gap-2 pt-1">
                <a routerLink="/cidadao" (click)="mobileOpen.set(false)" class="btn-gold flex-1 justify-center text-xs">Portal do Cidadão</a>
                <a routerLink="/login" (click)="mobileOpen.set(false)" class="btn-ghost flex-1 justify-center text-xs">Acesso de Agentes</a>
              </div>
            }
          </nav>
        }
      </header>

      <main class="flex-1">
        <router-outlet />
      </main>

      <footer class="border-t border-white/10 bg-navy-950 mt-16">
        <div class="max-w-7xl mx-auto px-4 py-10 grid gap-8 md:grid-cols-3 text-sm">
          <div>
            <div class="flex items-center gap-2 mb-3"><app-logo [size]="34" /><span class="font-display text-white tracking-wide">DPVA</span></div>
            <p class="text-slate-400 leading-relaxed">Departamento de Polícia de Vila Aurora. Ao serviço da cidade e dos seus cidadãos.</p>
          </div>
          <div>
            <div class="gov-label mb-3">Navegação</div>
            <ul class="space-y-1.5 text-slate-400">
              @for (l of nav(); track l.path) {
                <li><a [routerLink]="l.path" class="hover:text-gold-400">{{ l.label }}</a></li>
              }
            </ul>
          </div>
          <div>
            <div class="gov-label mb-3">Contactos de Emergência</div>
            <ul class="space-y-1.5 text-slate-400">
              <li>Emergência: <span class="text-white font-semibold">911</span></li>
              <li>Denúncia Anónima: <span class="text-white font-semibold">911a</span></li>
            </ul>
          </div>
        </div>
        <div class="border-t border-white/5 py-4 text-center text-[11px] text-slate-500">
          © 2026 Departamento de Polícia de Vila Aurora · Todos os direitos reservados.
        </div>
      </footer>

      <!-- GATE: exige ligação ao Discord após login de agente -->
      @if (needsDiscord()) {
        <div class="fixed inset-0 z-[60] bg-navy-950/95 backdrop-blur-sm flex items-center justify-center p-4">
          <div class="gov-card w-full max-w-md p-7 text-center">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor" class="text-indigo-400 mx-auto mb-4"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.2.4a18 18 0 0 1 4.3 1.3 16.7 16.7 0 0 0-14.9 0A18 18 0 0 1 8.8 3.4L8.6 3a19.8 19.8 0 0 0-4.9 1.4C.6 9 .1 13.5.3 17.9a20 20 0 0 0 6 3l.5-.7a13 13 0 0 1-2-1l.5-.3a14.3 14.3 0 0 0 12.3 0l.5.3c-.6.4-1.3.7-2 1l.4.7a20 20 0 0 0 6-3c.4-5.2-.6-9.6-3.7-13.5ZM8.5 15.3c-1.2 0-2.1-1.1-2.1-2.4S7.3 10.5 8.5 10.5s2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4Zm7 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.1 1.1 2.1 2.4-.9 2.4-2.1 2.4Z"/></svg>
            <h2 class="font-display text-xl text-white mb-2">Liga a tua conta de Discord</h2>
            <p class="text-sm text-slate-400 mb-6">Para usares o portal, tens de ligar o teu Discord. As notificações do departamento dependem desta ligação.</p>
            <button (click)="linkDiscord()" class="btn-gold w-full justify-center mb-2">Ligar com Discord</button>
            <button (click)="logout()" class="btn-ghost w-full justify-center text-sm">Terminar sessão</button>
          </div>
        </div>
      }
    </div>
  `
})
export class AppComponent {
  readonly auth = inject(AuthService);
  private readonly data = inject(DataService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly api = inject(ApiService);
  // Tempo real: liga-se sozinho quando há sessão (ver RealtimeService).
  private readonly realtime = inject(RealtimeService);

  readonly alert = this.data.alert;
  readonly mobileOpen = signal(false);
  readonly userMenuOpen = signal(false);

  // Após login de agente, exige ligação ao Discord antes de usar o portal.
  // A mudança de password obrigatória vem primeiro: a API recusa qualquer outra
  // rota enquanto estiver pendente (a ligação ao Discord incluída), e este
  // overlay tapa o ecrã de /mudar-password — sem esta condição a conta ficava presa.
  readonly needsDiscord = computed(() => {
    if (!environment.requireDiscord) return false;
    if (this.auth.isLoggedIn()) {
      return !this.auth.needsPasswordChange() && !this.auth.currentUser()?.discordId;
    }
    // O foro também: é por ali que o advogado privado é chamado.
    if (this.auth.isLegalLoggedIn()) {
      return !this.auth.legalNeedsPasswordChange() && !this.auth.legalUser()?.discordId;
    }
    return false;
  });

  // Ligar a conta de Discord — cada portal tem o seu caminho.
  linkDiscord(): void {
    const pedido = this.auth.isLegalLoggedIn() && !this.auth.isLoggedIn()
      ? this.data.legalDiscordLinkUrl()
      : this.data.discordLinkUrl();

    pedido.subscribe({
      next: (r) => { if (r?.url) window.location.href = r.url; },
      error: () => this.toast.error('A ligação por Discord ainda não está configurada.')
    });
  }
  unlinkDiscord(): void {
    const me = this.auth.currentUser();
    if (me) this.data.setMyDiscordId(me.id, '');
  }

  // v = visitante · c = cidadão · a = agente/admin · l = advogado/procurador
  // Nota: para o agente (a) estas quatro entradas ficam fora do menu — Frota,
  // Efetivo e Código Penal passaram a ser abas dentro do dashboard, e o Início
  // é alcançável pelo logótipo. Assim o agente não sai de /agente para as ver,
  // que era o que fazia o "voltar" do browser atirá-lo para fora do dashboard.
  private readonly allNav = [
    { path: '/', label: 'Início', v: true, c: true, a: false, l: true },
    { path: '/frota', label: 'Frota', v: true, c: true, a: false, l: true },
    { path: '/efetivo', label: 'Corpo de Agentes', v: true, c: true, a: false, l: true },
    { path: '/codigo-penal', label: 'Código Penal', v: true, c: true, a: false, l: true },
    { path: '/cidadao', label: 'Cidadão', v: false, c: true, a: false, l: false },
    { path: '/juridico', label: 'Jurídico', v: true, c: false, a: false, l: true },
    { path: '/recrutamento', label: 'Recrutamento', v: true, c: false, a: false, l: false }
  ];

  // Navegação adaptada ao tipo de sessão ativa.
  readonly nav = computed(() => {
    if (this.auth.isLoggedIn()) return this.allNav.filter((n) => n.a);
    // O cidadão com sessão não sai do portal: sem ligações, nem no rodapé.
    if (this.auth.isCivilianLoggedIn()) return [];
    if (this.auth.isLegalLoggedIn()) return this.allNav.filter((n) => n.l);
    return this.allNav.filter((n) => n.v);
  });

  /**
   * Entrada automática (SSO) no Portal Forense. Vive aqui desde que o acesso
   * passou do painel de acessos rápidos para a barra de navegação.
   */
  readonly forenseLoading = signal(false);
  irParaForense(): void {
    if (this.forenseLoading()) return;
    this.forenseLoading.set(true);

    // O separador tem de abrir já, no clique: se só abrisse quando a resposta
    // chegasse, o browser tratava-o como popup e bloqueava-o.
    const separador = window.open('', '_blank');
    if (separador) separador.opener = null;

    this.api.forenseHandoff().subscribe({
      next: (r) => {
        this.forenseLoading.set(false);
        if (separador) {
          separador.location.replace(r.redirect);
        } else {
          window.location.href = r.redirect; // popups bloqueados: abre aqui
        }
      },
      error: () => {
        separador?.close();
        this.forenseLoading.set(false);
        this.toast.error('Não foi possível abrir o Portal Forense. Tenta novamente.');
      },
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/']);
  }

  alertDot(): string {
    const l: AlertLevel = this.alert().level;
    return l === 'VERDE' ? 'bg-emerald-400' : l === 'AMARELO' ? 'bg-amber-400' : 'bg-red-500 animate-pulse';
  }
  alertText(): string {
    const l: AlertLevel = this.alert().level;
    return l === 'VERDE' ? 'text-emerald-400' : l === 'AMARELO' ? 'text-amber-400' : 'text-red-400';
  }
}
