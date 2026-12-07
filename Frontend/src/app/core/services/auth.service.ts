import { Injectable, signal, computed, inject, effect, untracked } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map, catchError, tap } from 'rxjs/operators';
import { Officer, Role, Civilian, LegalProfessional, COMMAND_RANKS, NEWS_RANKS, HIGH_COMMAND_UNITS } from '../models/models';
import { DataService } from './data.service';
import { NotificationService } from './notification.service';
import { ApiService } from './api.service';
import { TokenService } from './token.service';
import { AuditService } from './audit.service';
import { environment } from '../../../environments/environment';

export interface LoginResult { ok: boolean; error?: string; }

const SESSION_KEY = 'dpva_session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly data = inject(DataService);
  private readonly notif = inject(NotificationService);
  private readonly api = inject(ApiService);
  private readonly tokens = inject(TokenService);
  private readonly audit = inject(AuditService);
  private readonly useApi = environment.useApi;

  private readonly _current = signal<Officer | null>(null);
  private readonly _civilian = signal<Civilian | null>(null);
  private readonly _legal = signal<LegalProfessional | null>(null);

  readonly currentUser = this._current.asReadonly();
  readonly isLoggedIn = computed(() => this._current() !== null);
  readonly isAdmin = computed(() => this._current()?.role === 'admin');
  readonly isFTO = computed(() => !!this._current()?.isFTO || this._current()?.role === 'admin');
  /**
   * Registo de civis: de Agente I para cima. Os provisórios ainda não o fazem;
   * o que os outros registam fica a aguardar validação da supervisão.
   */
  readonly podeRegistarCivis = computed(() => {
    const u = this._current();
    if (!u) return false;
    return u.role === 'admin' || (!u.isProvisional && u.rank !== 'Agente Provisório');
  });

  /** Relações Públicas: escreve notícias, que a supervisão confirma. */
  readonly isPR = computed(() => !!this._current()?.isPR);
  readonly role = computed<Role | null>(() => this._current()?.role ?? null);
  readonly isOnDuty = computed(() => this._current()?.status === 'EM SERVIÇO');
  readonly canAccessPortal = computed(() => this.isAdmin() || this.isOnDuty());
  readonly needsPasswordChange = computed(() => this._current()?.mustChangePassword === true);

  // ===== Capacidades no painel de gestão =====
  // Patentes que podem gerir agentes/cargos/unidades (além do admin).
  private readonly MANAGE_RANKS = ['Chefe', 'Comandante'];
  private readonly canManage = computed(() =>
    this.isAdmin() || this.MANAGE_RANKS.includes(this._current()?.rank ?? ''));

  // Acesso ao painel: admin OU patente de comando (Comandante/Tenente/Sargento/Coordenador/Chefe)
  readonly canAccessPanel = computed(() =>
    this.isAdmin() || COMMAND_RANKS.includes(this._current()?.rank ?? ''));
  // Supervisão = coordenador para cima (qualquer patente de comando) ou admin.
  // Pode marcar briefings a todos e reuniões com o Departamento de Justiça.
  readonly isSupervision = computed(() =>
    this.isAdmin() || COMMAND_RANKS.includes(this._current()?.rank ?? ''));
  // Criar/editar/eliminar agentes: admin, Chefe ou Comandante
  readonly canManageAgents = this.canManage;
  // Gestão de patentes (Cargos): admin, Chefe ou Comandante
  readonly canManageRanks = this.canManage;
  // Gestão de unidades: admin, Chefe ou Comandante
  readonly canManageUnits = this.canManage;
  // Gestão de notícias: admin, Chefe, Comandante, Tenente ou Sargento
  readonly canManageNews = computed(() =>
    this.isAdmin() || NEWS_RANKS.includes(this._current()?.rank ?? ''));

  // Formações: aprovar = alto comando (Chefia/Supervisão/Coordenação) ou admin.
  private inHighCommand(): boolean {
    const u = this._current();
    if (!u) return false;
    const units = u.units && u.units.length ? u.units : [u.division];
    return units.some((x) => HIGH_COMMAND_UNITS.includes(x));
  }
  readonly canApproveTraining = computed(() => this.isAdmin() || this.inHighCommand());
  // Sugerir formação = FTO, alto comando ou admin.
  readonly canSuggestTraining = computed(() => this.isFTO() || this.canApproveTraining());

  readonly civilianUser = this._civilian.asReadonly();
  readonly isCivilianLoggedIn = computed(() => this._civilian() !== null);
  readonly civilianNeedsPasswordChange = computed(() => this._civilian()?.mustChangePassword === true);

  readonly legalUser = this._legal.asReadonly();
  readonly isLegalLoggedIn = computed(() => this._legal() !== null);
  readonly legalNeedsPasswordChange = computed(() => this._legal()?.mustChangePassword === true);

  readonly hasSession = computed(() => this._current() !== null || this._civilian() !== null || this._legal() !== null);

  constructor() {
    this.restoreSession();

    // Mantém a sessão do agente sincronizada com a lista de agentes.
    // Ex.: ao editar a própria foto no painel, a navbar/dashboard atualizam sem F5.
    effect(() => {
      const officers = this.data.officers();
      const cur = untracked(() => this._current());
      if (!cur) return;
      const updated = officers.find((o) => o.id === cur.id);
      // Só sincroniza a partir do registo completo (autenticado), que tem username.
      // A lista pública esconde username/email, pelo que a ignoramos aqui.
      if (!updated || !updated.username) return;
      const changed = updated.photoUrl !== cur.photoUrl || updated.photo !== cur.photo ||
        updated.name !== cur.name || updated.rank !== cur.rank || updated.badge !== cur.badge ||
        updated.status !== cur.status || updated.division !== cur.division || updated.bio !== cur.bio ||
        updated.isFTO !== cur.isFTO || updated.discordId !== cur.discordId || JSON.stringify(updated.units) !== JSON.stringify(cur.units);
      if (changed) {
        const merged: Officer = { ...cur, ...updated };
        untracked(() => { this._current.set(merged); this.persist('officer', merged); });
      }
    });
  }

  // ===== Restaurar sessão após F5 =====
  private restoreSession(): void {
    const raw = this.readStored();
    if (!raw) return;

    // 1) Restaura JÁ a partir do que está guardado, para os guards de rota
    //    passarem sem esperar pela rede (senão o recarregar manda para o login).
    if (raw.type === 'officer' && raw.user) this.setOfficer(raw.user as Officer);
    else if (raw.type === 'civilian' && raw.user) this.setCivilian(raw.user as Civilian);
    else if (raw.type === 'legal' && raw.user) this.setLegal(raw.user as LegalProfessional);

    // 2) Revalida em segundo plano — atualiza os dados e termina a sessão
    //    se o token já não for válido.
    if (this.useApi && this.tokens.token && raw.type === 'officer') {
      this.api.me().subscribe({
        next: (r) => this.setOfficer(r.officer),
        error: () => this.clearSession()
      });
    }
  }

  // ===== Login de agente =====
  login(username: string, password: string): Observable<LoginResult> {
    if (this.hasSession()) return of(this.busyResult());
    if (this.useApi) {
      return this.api.login(username.trim(), password).pipe(
        tap((res) => { this.tokens.set(res.token); this.setOfficer(res.officer); }),
        map(() => ({ ok: true } as LoginResult)),
        catchError((err) => of({ ok: false, error: this.loginError(err) } as LoginResult))
      );
    }
    const id = username.trim().toLowerCase();
    const match = this.data.officers().find(
      (o) => o.username.toLowerCase() === id || (o.email ?? '').toLowerCase() === id
    );
    if (!match || match.password !== password) return of({ ok: false, error: 'Credenciais inválidas.' });
    this.setOfficer(match);
    return of({ ok: true });
  }

  loginDemoAdmin(): Observable<LoginResult> {
    this.clearSession();
    if (this.useApi) return this.login('helena.matos', 'dpva123');
    const user = this.data.officers().find((o) => o.role === 'admin') ?? null;
    if (user) this.setOfficer(user);
    return of({ ok: !!user });
  }

  // ===== Login de cidadão =====
  loginCivilian(nss: string, password: string): Observable<LoginResult> {
    if (this.hasSession()) return of(this.busyResult());
    if (this.useApi) {
      return this.api.civilianLogin(nss.trim(), password).pipe(
        tap((r) => { this.tokens.set(r.token); this.setCivilian(r.civilian); }),
        map(() => ({ ok: true } as LoginResult)),
        catchError((err) => of({ ok: false, error: err?.status === 403
          ? 'A tua conta ainda não foi validada pelo departamento.'
          : this.loginError(err) } as LoginResult))
      );
    }
    const civ = this.data.civilians().find((c) => c.nss.trim() === nss.trim());
    if (!civ || civ.password !== password) return of({ ok: false, error: 'Credenciais inválidas.' });
    if (civ.status !== 'Válido') return of({ ok: false, error: 'A tua conta ainda não foi validada pelo departamento.' });
    this.setCivilian(civ);
    return of({ ok: true });
  }

  // ===== Login de advogado/procurador =====
  loginLegal(barNumber: string, password: string): Observable<LoginResult> {
    if (this.hasSession()) return of(this.busyResult());
    if (this.useApi) {
      return this.api.legalLogin(barNumber.trim(), password).pipe(
        tap((r) => { this.tokens.set(r.token); this.setLegal(r.legal); }),
        map(() => ({ ok: true } as LoginResult)),
        catchError((err) => of({ ok: false, error: err?.status === 403
          ? 'A tua conta ainda não foi validada pelo Comando.'
          : this.loginError(err) } as LoginResult))
      );
    }
    const l = this.data.legals().find((x) => x.barNumber.trim().toLowerCase() === barNumber.trim().toLowerCase());
    if (!l || l.password !== password) return of({ ok: false, error: 'Credenciais inválidas.' });
    if (l.status !== 'Válido') return of({ ok: false, error: 'A tua conta ainda não foi validada pelo Comando.' });
    this.setLegal(l);
    return of({ ok: true });
  }

  // ===== Mudança de password (própria) =====
  changePassword(currentPassword: string, newPassword: string): Observable<LoginResult> {
    const o = this._current();
    if (!o) return of({ ok: false, error: 'Sem sessão de agente.' });
    if (this.useApi) {
      return this.api.changePassword(currentPassword, newPassword).pipe(
        tap((officer) => { this.setOfficer(officer); }),
        map(() => ({ ok: true } as LoginResult)),
        catchError((e) => of({ ok: false, error: this.apiError(e, 'Falha ao mudar a password.') } as LoginResult))
      );
    }
    this.data.updateOfficer(o.id, { password: newPassword, mustChangePassword: false });
    this.setOfficer({ ...o, password: newPassword, mustChangePassword: false });
    return of({ ok: true });
  }

  // ===== Mudança de password (cidadão) =====
  changeCivilianPassword(currentPassword: string, newPassword: string): Observable<LoginResult> {
    const c = this._civilian();
    if (!c) return of({ ok: false, error: 'Sem sessão de cidadão.' });
    if (this.useApi) {
      return this.api.changeCivilianPassword(currentPassword, newPassword).pipe(
        tap((civ) => this.setCivilian(civ)),
        map(() => ({ ok: true } as LoginResult)),
        catchError((e) => of({ ok: false, error: this.apiError(e, 'Falha ao mudar a password.') } as LoginResult))
      );
    }
    this._civilian.set({ ...c, password: newPassword, mustChangePassword: false });
    return of({ ok: true });
  }

  // ===== Mudança de password (advogado/procurador) =====
  changeLegalPassword(currentPassword: string, newPassword: string): Observable<LoginResult> {
    const l = this._legal();
    if (!l) return of({ ok: false, error: 'Sem sessão jurídica.' });
    if (this.useApi) {
      return this.api.changeLegalPassword(currentPassword, newPassword).pipe(
        tap((legal) => this.setLegal(legal)),
        map(() => ({ ok: true } as LoginResult)),
        catchError((e) => of({ ok: false, error: this.apiError(e, 'Falha ao mudar a password.') } as LoginResult))
      );
    }
    this._legal.set({ ...l, password: newPassword, mustChangePassword: false });
    return of({ ok: true });
  }

  logout(): void {
    if (this.useApi && this.tokens.token && this._current()) {
      this.api.logout().subscribe({ error: () => {} });
    }
    this.clearSession();
  }

  // ---- helpers ----
  private setOfficer(o: Officer): void {
    this._current.set(o);
    this._civilian.set(null);
    this._legal.set(null);
    this.audit.setActor(`${o.rank} ${o.name}`);
    this.persist('officer', o);
    // Com a mudança de password pendente a API recusa tudo o resto (403); não
    // vale a pena pedir dados nem avisos antes de a conta estar desbloqueada.
    if (!o.mustChangePassword) {
      this.data.reloadProtected();
      this.notif.start();   // as notificações são só para agentes
    }
  }
  /**
   * Atualiza a ficha do cidadão em sessão.
   *
   * Quando ele edita o perfil, o que muda é a ficha — não a sessão. Sem isto,
   * a foto nova só aparecia ao voltar a entrar, porque a sessão guardada é
   * que alimenta o cabeçalho.
   */
  refreshCivilian(c: Civilian): void {
    this._civilian.set(c);
    this.persist('civilian', c);
  }

  private setCivilian(c: Civilian): void {
    this._civilian.set(c);
    this._current.set(null);
    this._legal.set(null);
    this.persist('civilian', c);
    if (!c.mustChangePassword) this.data.reloadProtected();
  }
  private setLegal(l: LegalProfessional): void {
    this._legal.set(l);
    this._current.set(null);
    this._civilian.set(null);
    this.persist('legal', l);
    if (!l.mustChangePassword) this.data.reloadProtected();
  }
  private clearSession(): void {
    this.notif.clearLocal();
    this._current.set(null);
    this._civilian.set(null);
    this._legal.set(null);
    this.tokens.clear();
    this.audit.setActor('Sistema');
    this.clearStored();
    this.data.clearProtected();
  }
  private busyResult(): LoginResult {
    return { ok: false, error: 'Já tens uma sessão iniciada. Termina sessão antes de entrar noutra conta.' };
  }

  /** Distingue credenciais erradas de excesso de tentativas (limite da API). */
  private loginError(err: any): string {
    if (err?.status === 429) {
      const wait = Number(err?.headers?.get?.('Retry-After') ?? 0);
      return wait
        ? `Demasiadas tentativas. Tenta novamente daqui a ${wait} segundos.`
        : 'Demasiadas tentativas de início de sessão. Aguarda um momento.';
    }
    return 'Credenciais inválidas.';
  }

  /** Mensagem de erro devolvida pela API (validação 422 ou abort 403). */
  private apiError(err: any, fallback: string): string {
    const errors = err?.error?.errors;
    if (errors) {
      const first = Object.values(errors)[0];
      if (Array.isArray(first) && first.length) return String(first[0]);
    }
    return err?.error?.message ?? fallback;
  }

  // ---- persistência ----
  private persist(type: 'officer' | 'civilian' | 'legal', user: Officer | Civilian | LegalProfessional): void {
    try {
      const safe = { ...(user as any), password: '' }; // nunca guardar a password
      localStorage.setItem(SESSION_KEY, JSON.stringify({ type, user: safe }));
    } catch { /* ignore */ }
  }
  private readStored(): { type: string; user: any } | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
  private clearStored(): void {
    try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
  }
}
