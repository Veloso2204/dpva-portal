import { Injectable, signal, computed, inject } from '@angular/core';
import { Observable, of, firstValueFrom } from 'rxjs';
import { tap } from 'rxjs/operators';
import {
  Officer, Vehicle, PenalArticle, AlertState, AlertLevel, TrainingReport,
  Bodycam, BodycamKind, Civilian, CivilianStatus, CivilianVehicle, CivilianImpact, Complaint, ComplaintStatus, ImpoundedVehicle,
  Appointment, AppointmentStatus, PasswordResetRequest, ResetStatus,
  LegalProfessional, LegalStatus, LegalType, LegalRequest, LegalRequestStatus, PatrolReport,
  Unit, DEFAULT_UNITS, AgentAsset, AssetStatus, NewsPost,
  RecruitmentApplication, RecruitmentStatus, TrainingEvent, TrainingStatus, Certificate, CertificateKind, ExamRequest, ExamStatus, ExamResult, CoercionMeasure, PromotionProposal, Warrant, MopSection, UniformEntry, CommCode, AbsenceRequest, AbsenceStatus,
  CivilianMeeting, MeetingStatus, EventRequest, DEFAULT_VEHICLE_CATEGORIES, MopDoc
} from '../models/models';
import {
  OFFICERS, VEHICLES, PENAL_CODE, DEFAULT_ALERT, TRAINING_REPORTS,
  CIVILIANS, COMPLAINTS, IMPOUNDED_VEHICLES, APPOINTMENTS,
  LEGAL_PROFESSIONALS, LEGAL_REQUESTS, PATROL_REPORTS, AGENT_ASSETS
} from '../data/mock-data';
import { environment } from '../../../environments/environment';
import { ApiService } from './api.service';
import { AuditService } from './audit.service';
import { TokenService } from './token.service';
import { ToastService } from './ui.service';

/**
 * Store de dados baseado em signals.
 *
 * - environment.useApi === false → dados mock em memória (repõem ao recarregar).
 * - environment.useApi === true  → carrega da API Laravel no arranque e grava
 *   cada alteração na base de dados (atualização otimista local + chamada HTTP).
 *
 * Os componentes continuam a ler os mesmos signals e a chamar os mesmos métodos —
 * a persistência é transparente.
 */
@Injectable({ providedIn: 'root' })
export class DataService {
  private readonly api = inject(ApiService);
  private readonly audit = inject(AuditService);
  private readonly tokens = inject(TokenService);
  private readonly toast = inject(ToastService);
  private readonly useApi = environment.useApi;

  // Em modo API os dados vêm do servidor — arrancam vazios para não "piscar"
  // números do mock que depois passam a 0. Em modo local usam os dados mock.
  private readonly seed = <T>(mock: T[]): T[] => environment.useApi ? [] : structuredClone(mock);

  private readonly _officers = signal<Officer[]>(this.seed(OFFICERS));
  private readonly _vehicles = signal<Vehicle[]>(this.seed(VEHICLES));
  private readonly _alert = signal<AlertState>(structuredClone(DEFAULT_ALERT));
  private readonly _reports = signal<TrainingReport[]>(this.seed(TRAINING_REPORTS));
  private readonly _civilians = signal<Civilian[]>(this.seed(CIVILIANS));
  private readonly _civilianVehicles = signal<CivilianVehicle[]>([]);
  private readonly _bodycams = signal<Bodycam[]>([]);
  private readonly _complaints = signal<Complaint[]>(this.seed(COMPLAINTS));
  private readonly _impounds = signal<ImpoundedVehicle[]>(this.seed(IMPOUNDED_VEHICLES));
  private readonly _appointments = signal<Appointment[]>(this.seed(APPOINTMENTS));
  private readonly _resetRequests = signal<PasswordResetRequest[]>([]);
  private readonly _legals = signal<LegalProfessional[]>(this.seed(LEGAL_PROFESSIONALS));
  private readonly _legalRequests = signal<LegalRequest[]>(this.seed(LEGAL_REQUESTS));
  private readonly _patrolReports = signal<PatrolReport[]>(this.seed(PATROL_REPORTS));
  private readonly _units = signal<Unit[]>(environment.useApi ? [] : structuredClone(DEFAULT_UNITS));
  private readonly _assets = signal<AgentAsset[]>(this.seed(AGENT_ASSETS));
  private readonly _news = signal<NewsPost[]>([]);
  private readonly _applications = signal<RecruitmentApplication[]>([]);
  private readonly _trainingEvents = signal<TrainingEvent[]>([]);
  private readonly _certificates = signal<Certificate[]>([]);
  private readonly _examRequests = signal<ExamRequest[]>([]);
  private readonly _coercionMeasures = signal<CoercionMeasure[]>([]);
  private readonly _warrants = signal<Warrant[]>([]);
  private readonly _promotions = signal<PromotionProposal[]>([]);
  private readonly _civilianMeetings = signal<CivilianMeeting[]>([]);
  private readonly _eventRequests = signal<EventRequest[]>([]);
  private readonly _recruitmentOpen = signal(true);
  /** Quando as candidaturas se fecham sozinhas; nulo se não houver prazo. */
  private readonly _recruitmentClosesAt = signal<string | null>(null);

  readonly examRequests = this._examRequests.asReadonly();
  readonly coercionMeasures = this._coercionMeasures.asReadonly();
  readonly warrants = this._warrants.asReadonly();
  /** Mandados por assinar — o que a supervisão tem em cima da mesa. */
  readonly warrantsPendentes = computed(() => this._warrants().filter((w) => w.status === 'Pendente'));
  /** Medidas em curso — as que obrigam o cidadão a apresentar-se hoje. */
  readonly coercionAtivas = computed(() => this._coercionMeasures().filter((m) => m.status === 'Ativa'));
  readonly civilianMeetings = this._civilianMeetings.asReadonly();
  /** Reuniões de cidadãos ainda sem as duas presenças da supervisão. */
  readonly reunioesPendentes = computed(() => this._civilianMeetings().filter((m) => m.status === 'Pendente'));
  readonly eventRequests = this._eventRequests.asReadonly();
  /** Pedidos de evento à espera de alguém: código por dar, ou decisão por tomar. */
  readonly eventosPorTratar = computed(() => this._eventRequests().filter(
    (e) => e.status === 'Código pedido' || e.status === 'Pendente'));
  readonly promotions = this._promotions.asReadonly();
  readonly certificates = this._certificates.asReadonly();
  readonly trainingEvents = this._trainingEvents.asReadonly();
  readonly applications = this._applications.asReadonly();
  readonly recruitmentOpen = this._recruitmentOpen.asReadonly();
  readonly recruitmentClosesAt = this._recruitmentClosesAt.asReadonly();
  readonly news = this._news.asReadonly();
  /** Só as confirmadas — é o que vai para a página inicial. */
  readonly newsPublicadas = computed(() => this._news().filter((n) => n.status === 'Publicada'));
  /** À espera de confirmação da supervisão. */
  readonly newsPendentes = computed(() => this._news().filter((n) => n.status === 'Pendente'));
  readonly assets = this._assets.asReadonly();
  readonly units = this._units.asReadonly();
  readonly divisionNames = computed(() => this._units().map((u) => u.name));
  readonly hiddenUnitNames = computed(() => this._units().filter((u) => u.hidden).map((u) => u.name));
  readonly officers = this._officers.asReadonly();
  readonly vehicles = this._vehicles.asReadonly();
  readonly alert = this._alert.asReadonly();
  readonly reports = this._reports.asReadonly();
  readonly civilians = this._civilians.asReadonly();
  readonly civilianVehicles = this._civilianVehicles.asReadonly();
  readonly bodycams = this._bodycams.asReadonly();
  readonly complaints = this._complaints.asReadonly();
  readonly impounds = this._impounds.asReadonly();
  readonly appointments = this._appointments.asReadonly();
  readonly resetRequests = this._resetRequests.asReadonly();
  readonly legals = this._legals.asReadonly();
  readonly legalRequests = this._legalRequests.asReadonly();
  readonly patrolReports = this._patrolReports.asReadonly();
  private readonly _penalCode = signal<PenalArticle[]>(environment.useApi ? [] : structuredClone(PENAL_CODE));
  readonly penalCode = this._penalCode.asReadonly();
  private readonly _mopSections = signal<MopSection[]>([]);
  readonly mopSections = this._mopSections.asReadonly();
  private readonly _uniforms = signal<UniformEntry[]>([]);
  readonly uniforms = this._uniforms.asReadonly();
  private readonly _commCodes = signal<CommCode[]>([]);
  readonly commCodes = this._commCodes.asReadonly();
  private readonly _absences = signal<AbsenceRequest[]>([]);
  readonly absences = this._absences.asReadonly();

  readonly provisionalOfficers = computed(() => this._officers().filter((o) => o.isProvisional));

  readonly onDutyCount = computed(
    () => this._officers().filter((o) => o.status === 'EM SERVIÇO').length
  );

  readonly pendingCivilians = computed(() => this._civilians().filter((c) => c.status === 'Pendente'));
  /** Queixas por tratar: as que já foram escritas e ainda não se fecharam. */
  readonly openComplaints = computed(() =>
    this._complaints().filter((c) => c.status === 'Aberta' || c.status === 'Em Análise'));

  /** Pedidos de código à espera de atendimento ao balcão. */
  readonly queixasNoBalcao = computed(() =>
    this._complaints().filter((c) => c.status === 'Código pedido' || c.status === 'Código emitido'));

  private protectedLoaded = false;

  constructor() {
    if (this.useApi) {
      this.loadPublicFromApi();
      // Se já existe sessão guardada (token), carrega também os dados protegidos.
      if (this.tokens.token) this.loadProtected();
    }
  }

  /** Dados públicos do site — não exigem sessão. */
  private loadPublicFromApi(): void {
    // Com sessão iniciada, os agentes (com fotos base64) vêm no bootstrap — evita puxar duas vezes.
    if (!this.tokens.token) {
      this.api.getOfficers().subscribe({
        next: (o) => this._officers.set(o),
        error: (e) => console.error('[DPVA] Falha a carregar agentes da API:', e)
      });
    }
    this.api.getVehicles().subscribe({
      next: (v) => this._vehicles.set(v),
      error: (e) => console.error('[DPVA] Falha a carregar frota da API:', e)
    });
    // Os manuais vivem no Google Docs; aqui só se guarda a ligação.
    this.api.getMopDocs().subscribe({
      next: (d) => this._mopDocs.set(d),
      error: (e) => console.error('[DPVA] Falha a carregar manuais:', e)
    });
    // As etiquetas da frota são geridas no portal — a lista vem do servidor.
    this.api.getFleetCategories().subscribe({
      next: (c) => { if (c.length) this._fleetCategories.set(c); },
      error: (e) => console.error('[DPVA] Falha a carregar etiquetas da frota:', e)
    });
    this.api.getAlert().subscribe({
      next: (a) => this._alert.set(a),
      error: (e) => console.error('[DPVA] Falha a carregar alerta da API:', e)
    });
    this.api.getNews().subscribe({
      next: (n) => this._news.set(n),
      error: (e) => console.error('[DPVA] Falha a carregar notícias da API:', e)
    });
    this.api.getUnits().subscribe({
      next: (u) => { if (u.length) this._units.set(u); },
      error: (e) => console.error('[DPVA] Falha a carregar unidades da API:', e)
    });
    this.api.getPenalArticles().subscribe({
      next: (p) => this._penalCode.set(p),
      error: (e) => console.error('[DPVA] Falha a carregar código penal da API:', e)
    });
    this.api.getSettings().subscribe({
      next: (s) => {
        this._recruitmentOpen.set(s['recruitment_open'] !== '0');
        this._recruitmentClosesAt.set(s['recruitment_closes_at'] ?? null);
      },
      error: (e) => console.error('[DPVA] Falha a carregar definições da API:', e)
    });
  }

  // ---- Recrutamento / Candidaturas ------------------------------------
  addApplication(a: Omit<RecruitmentApplication, 'id' | 'status' | 'createdAt'>): void {
    const temp: RecruitmentApplication = { ...a, id: 'ap-' + Math.random().toString(36).slice(2, 8), status: 'Em Análise', createdAt: new Date().toISOString() };
    if (this.useApi) {
      this.api.submitApplication(a).subscribe({
        next: (created) => { this._applications.update((l) => [created, ...l]); this.toast.success('Candidatura submetida.'); },
        error: (e) => { console.error('[DPVA] Falha a submeter candidatura:', e); this.toast.error('Falha ao submeter a candidatura.'); }
      });
    } else {
      this._applications.update((l) => [temp, ...l]);
      this.toast.success('Candidatura submetida.');
    }
    this.audit.record('Criou', 'Candidatura', a.fullName);
  }

  /**
   * Passa a candidatura ao estado seguinte.
   *
   * É o servidor que valida o passo — o portal só oferece os que fazem sentido
   * a partir de onde ela está.
   */
  moverCandidatura(id: string, status: RecruitmentStatus, note?: string): Observable<RecruitmentApplication> {
    return this.api.moveApplication(id, status, note).pipe(
      tap((nova) => {
        this._applications.update((l) => l.map((a) => (a.id === id ? { ...a, ...nova } : a)));
        this.audit.record('Atualizou', 'Candidatura', `${nova.fullName} → ${status}`);
        this.toast.success(`Candidatura de ${nova.fullName}: ${status.toLowerCase()}.`);

        // Aprovar é admitir: o servidor cria o agente provisório, e o efetivo
        // tem de o mostrar sem obrigar a recarregar o portal.
        if (status === 'Aprovada') {
          this.api.getOfficers().subscribe({
            next: (l) => this._officers.set(l),
            error: () => { /* aparece no próximo arranque */ }
          });
        }
      })
    );
  }

  /**
   * Anula o último passo da candidatura. Se era a aprovação, o servidor remove
   * o agente provisório que ela criou — o efetivo é relido para o refletir.
   */
  anularPassoCandidatura(id: string, note: string): Observable<RecruitmentApplication> {
    const antes = this._applications().find((a) => a.id === id);
    return this.api.undoApplicationStep(id, note).pipe(
      tap((nova) => {
        this._applications.update((l) => l.map((a) => (a.id === id ? { ...a, ...nova } : a)));
        this.audit.record('Anulou passo', 'Candidatura', `${nova.fullName}: ${antes?.status ?? '?'} → ${nova.status}`);
        this.toast.success(`Passo anulado. A candidatura de ${nova.fullName} voltou a ${nova.status.toLowerCase()}.`);
        if (antes?.status === 'Aprovada') {
          this.api.getOfficers().subscribe({
            next: (l) => this._officers.set(l),
            error: () => { /* aparece no próximo arranque */ }
          });
        }
      })
    );
  }

  /** Conversa da candidatura: o comando de um lado, o candidato do outro. */
  mensagemCandidatura(id: string, body?: string, imageUrl?: string, comoCivil = false): void {
    if (!this.useApi) return;
    this.api.messageApplication(id, body, imageUrl, comoCivil).subscribe({
      next: (nova) => this._applications.update((l) => l.map((a) => (a.id === id ? { ...a, ...nova } : a))),
      error: (e) => { console.error('[DPVA] Falha a enviar mensagem:', e); this.toast.error('Falha ao enviar a mensagem.'); }
    });
  }

  /**
   * Relê coleções depois de um aviso em tempo real.
   *
   * As do arranque vêm todas num só pedido ao bootstrap (`?only=`), com as
   * mesmas regras de quem vê o quê; as outras têm o seu próprio endpoint.
   */
  recarregarColecoes(colecoes: string[]): void {
    if (!this.useApi || !colecoes.length) return;
    const destinos = this.destinosDoArranque();
    const doArranque = colecoes.filter((c) => c in destinos);
    if (doArranque.length) {
      this.api.getBootstrap(doArranque).subscribe({
        next: (b) => doArranque.forEach((c) => destinos[c](b)),
        error: () => { /* o próximo aviso (ou a sondagem) volta a tentar */ }
      });
    }
    const silencioso = () => { /* idem */ };
    for (const c of colecoes) {
      switch (c) {
        case 'alert': this.api.getAlert().subscribe({ next: (a) => this._alert.set(a), error: silencioso }); break;
        case 'news': this.api.getNews().subscribe({ next: (n) => this._news.set(n), error: silencioso }); break;
        case 'units': this.api.getUnits().subscribe({ next: (u) => { if (u.length) this._units.set(u); }, error: silencioso }); break;
        case 'vehicles': this.api.getVehicles().subscribe({ next: (v) => this._vehicles.set(v), error: silencioso }); break;
        case 'promotions': this.api.getPromotions().subscribe({ next: (l) => this._promotions.set(l), error: silencioso }); break;
        case 'resets': this.api.getResetRequests().subscribe({ next: (l) => this._resetRequests.set(l), error: silencioso }); break;
        case 'patrolReports': this.api.getPatrolReports().subscribe({ next: (l) => this._patrolReports.set(l), error: silencioso }); break;
      }
    }
  }

  /** Chave do bootstrap → onde fica guardada. */
  private destinosDoArranque(): Record<string, (b: any) => void> {
    return {
      officers: (b) => this._officers.set(b.officers),
      reports: (b) => this._reports.set(b.reports),
      civilians: (b) => this._civilians.set(b.civilians),
      civilianVehicles: (b) => this._civilianVehicles.set(b.civilianVehicles),
      bodycams: (b) => this._bodycams.set(b.bodycams),
      complaints: (b) => this._complaints.set(b.complaints),
      impounds: (b) => this._impounds.set(b.impounds),
      appointments: (b) => this._appointments.set(b.appointments),
      legals: (b) => this._legals.set(b.legals),
      legalRequests: (b) => this._legalRequests.set(b.legalRequests),
      assets: (b) => this._assets.set(b.assets),
      applications: (b) => this._applications.set(b.applications),
      trainingEvents: (b) => this._trainingEvents.set(b.trainingEvents),
      mopSections: (b) => this._mopSections.set(b.mopSections),
      uniformEntries: (b) => this._uniforms.set(b.uniformEntries),
      commCodes: (b) => this._commCodes.set(b.commCodes),
      absences: (b) => this._absences.set(b.absences),
      certificates: (b) => this._certificates.set(b.certificates),
      examRequests: (b) => this._examRequests.set(b.examRequests),
      coercionMeasures: (b) => this._coercionMeasures.set(b.coercionMeasures),
      warrants: (b) => this._warrants.set(b.warrants),
      civilianMeetings: (b) => this._civilianMeetings.set(b.civilianMeetings),
      eventRequests: (b) => this._eventRequests.set(b.eventRequests),
    };
  }

  /** Relê as candidaturas — a conversa e o estado mudam do outro lado. */
  refreshCandidaturas(): void {
    if (!this.useApi) return;
    this.api.getBootstrap().subscribe({
      next: (b) => this._applications.set(b.applications ?? []),
      error: () => { /* tenta à próxima */ }
    });
  }

  setApplicationStatus(id: string, status: RecruitmentStatus): void {
    this._applications.update((l) => l.map((a) => (a.id === id ? { ...a, status } : a)));
    if (this.useApi) {
      this.api.updateApplicationStatus(id, status).subscribe({
        next: () => this.toast.success('Estado da candidatura atualizado.'),
        error: (e) => { console.error('[DPVA] Falha a atualizar candidatura:', e); this.toast.error('Falha ao atualizar.'); }
      });
    } else { this.toast.success('Estado da candidatura atualizado.'); }
    this.audit.record('Atualizou', 'Candidatura', status);
  }

  deleteApplication(id: string): void {
    const removed = this._applications().find((a) => a.id === id);
    this._applications.update((l) => l.filter((a) => a.id !== id));
    if (this.useApi) {
      this.api.deleteApplication(id).subscribe({
        next: () => this.toast.success('Candidatura eliminada.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar candidatura:', e); this.toast.error('Falha ao eliminar.'); }
      });
    } else { this.toast.success('Candidatura eliminada.'); }
    if (removed) this.audit.record('Eliminou', 'Candidatura', removed.fullName);
  }

  /** Carrega os ficheiros (base64) de uma candidatura a pedido e devolve a versão completa. */
  loadApplicationFiles(id: string, done: (app: RecruitmentApplication) => void, fail?: () => void): void {
    if (!this.useApi) { const a = this._applications().find((x) => x.id === id); if (a) done(a); return; }
    this.api.getApplication(id).subscribe({
      next: (full) => {
        this._applications.update((l) => l.map((x) => (x.id === id ? { ...x, ...full } : x)));
        done(full);
      },
      error: (e) => { console.error('[DPVA] Falha a carregar ficheiros da candidatura:', e); this.toast.error('Falha ao abrir o ficheiro.'); fail?.(); }
    });
  }

  /**
   * Define a janela de candidaturas.
   *
   * O prazo é guardado no servidor, que é quem fecha as candidaturas quando
   * ele passa — não depende de ninguém ter o portal aberto nessa altura.
   */
  definirJanelaRecrutamento(open: boolean, closesAt?: string): Observable<{ open: boolean; closes_at?: string }> {
    return this.api.setRecruitmentWindow(open, closesAt).pipe(
      tap((r) => {
        this._recruitmentOpen.set(r.open);
        this._recruitmentClosesAt.set(r.closes_at ?? null);
        this.toast.success(open
          ? (closesAt ? 'Candidaturas abertas, com prazo definido.' : 'Candidaturas abertas.')
          : 'Candidaturas fechadas.');
      })
    );
  }

  setRecruitmentOpen(open: boolean): void {
    this._recruitmentOpen.set(open);
    if (this.useApi) {
      this.api.setSetting('recruitment_open', open ? '1' : '0').subscribe({
        next: () => this.toast.success(open ? 'Recrutamento aberto.' : 'Recrutamento fechado.'),
        error: (e) => { console.error('[DPVA] Falha a alterar recrutamento:', e); this.toast.error('Falha ao alterar.'); }
      });
    } else { this.toast.success(open ? 'Recrutamento aberto.' : 'Recrutamento fechado.'); }
  }

  // ---- Notícias / Comunicados -----------------------------------------
  /**
   * Submete uma notícia. Quem é da supervisão publica logo; Relações Públicas
   * fica a aguardar confirmação — quem decide isso é o servidor.
   */
  addNews(n: { title: string; body: string; author: string; imageUrl?: string }): void {
    const temp: NewsPost = { ...n, status: 'Publicada', id: 'n-' + Math.random().toString(36).slice(2, 8), createdAt: new Date().toISOString() };
    if (this.useApi) {
      this.api.createNews(n).subscribe({
        next: (created) => {
          this._news.update((l) => [created, ...l]);
          this.toast.success(created.status === 'Pendente'
            ? 'Notícia enviada para confirmação da supervisão.'
            : 'Notícia publicada.');
        },
        error: (e) => { console.error('[DPVA] Falha a publicar notícia:', e); this.toast.error('Falha ao publicar a notícia.'); }
      });
    } else {
      this._news.update((l) => [temp, ...l]);
      this.toast.success('Notícia publicada.');
    }
    this.audit.record('Criou', 'Notícia', n.title);
  }

  /** A supervisão confirma ou recusa uma notícia pendente. */
  reviewNews(id: string, status: 'Publicada' | 'Recusada', note?: string): void {
    const antes = this._news().find((n) => n.id === id);
    this._news.update((l) => l.map((n) => (n.id === id ? { ...n, status, reviewNote: note } : n)));
    if (this.useApi) {
      this.api.reviewNews(id, status, note).subscribe({
        next: (nova) => {
          this._news.update((l) => l.map((n) => (n.id === id ? nova : n)));
          this.toast.success(status === 'Publicada' ? 'Notícia publicada.' : 'Notícia recusada.');
        },
        error: (e) => {
          console.error('[DPVA] Falha a rever notícia:', e);
          if (antes) this._news.update((l) => l.map((n) => (n.id === id ? antes : n)));
          this.toast.error('Falha ao rever a notícia.');
        }
      });
    }
    this.audit.record(status === 'Publicada' ? 'Atualizou' : 'Respondeu', 'Notícia', antes?.title ?? '');
  }

  updateNews(id: string, patch: { title: string; body: string; imageUrl?: string }): void {
    this._news.update((l) => l.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n)));
    if (this.useApi) {
      this.api.updateNews(id, patch).subscribe({
        next: () => this.toast.success('Notícia atualizada.'),
        error: (e) => { console.error('[DPVA] Falha a atualizar notícia:', e); this.toast.error('Falha ao atualizar a notícia.'); }
      });
    } else {
      this.toast.success('Notícia atualizada.');
    }
    this.audit.record('Atualizou', 'Notícia', patch.title);
  }

  deleteNews(id: string): void {
    const removed = this._news().find((n) => n.id === id);
    this._news.update((l) => l.filter((n) => n.id !== id));
    if (this.useApi) {
      this.api.deleteNews(id).subscribe({
        next: () => this.toast.success('Notícia eliminada.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar notícia:', e); this.toast.error('Falha ao eliminar a notícia.'); }
      });
    } else {
      this.toast.success('Notícia eliminada.');
    }
    if (removed) this.audit.record('Eliminou', 'Notícia', removed.title);
  }

  /**
   * Dados sensíveis — só carregados quando há sessão iniciada (token Sanctum).
   * Chamado pela AuthService após qualquer login e no arranque se houver token.
   */
  /** Força o recarregamento dos dados protegidos (ex.: após novo login com token novo). */
  reloadProtected(): void {
    this.protectedLoaded = false;
    this.loadProtected();
  }

  loadProtected(): void {
    if (!this.useApi || this.protectedLoaded) return;
    this.protectedLoaded = true;
    // Um único pedido devolve todas as coleções protegidas (arranque leve).
    this.api.getBootstrap().subscribe({
      next: (b) => {
        this._officers.set(b.officers);
        this._reports.set(b.reports);
        this._civilians.set(b.civilians);
        this._civilianVehicles.set(b.civilianVehicles ?? []);
        this._bodycams.set(b.bodycams ?? []);
        this._complaints.set(b.complaints);
        this._impounds.set(b.impounds);
        this._appointments.set(b.appointments);
        this._legals.set(b.legals);
        this._legalRequests.set(b.legalRequests);
        this._assets.set(b.assets);
        this._applications.set(b.applications);
        this._trainingEvents.set(b.trainingEvents);
        this._mopSections.set(b.mopSections);
        this._uniforms.set(b.uniformEntries);
        this._commCodes.set(b.commCodes);
        this._absences.set(b.absences);
        this._certificates.set(b.certificates);
        this._examRequests.set(b.examRequests);
        this._coercionMeasures.set(b.coercionMeasures ?? []);
        this._warrants.set(b.warrants ?? []);
        this._civilianMeetings.set(b.civilianMeetings ?? []);
        this._eventRequests.set(b.eventRequests ?? []);
      },
      error: (e) => { console.error('[DPVA] Falha no bootstrap protegido:', e); this.protectedLoaded = false; }
    });
  }

  // ---- Reuniões com a supervisão ---------------------------------------
  /** O cidadão pede uma reunião. Fica pendente até duas presenças confirmadas. */
  pedirReuniao(m: { subject: string; reason?: string; preferredAt: string; location?: string }): Observable<CivilianMeeting> {
    return this.api.createCivilianMeeting(m).pipe(
      tap((nova) => {
        this._civilianMeetings.update((l) => [nova, ...l]);
        this.toast.success('Pedido de reunião enviado à supervisão.');
      })
    );
  }

  /** Marca (ou desmarca) a presença de quem está com sessão iniciada. */
  confirmarPresencaReuniao(id: string): void {
    if (!this.useApi) return;
    this.api.attendCivilianMeeting(id).subscribe({
      next: (nova) => {
        this.trocaReuniao(nova);
        this.recarregarCalendario();
        if (nova.status === 'Confirmada') this.toast.success('Reunião confirmada.');
      },
      error: (e) => { console.error('[DPVA] Falha a confirmar presença:', e); this.toast.error('Falha ao confirmar a presença.'); }
    });
  }

  responderReuniao(id: string, status: MeetingStatus, note?: string): void {
    if (!this.useApi) return;
    this.api.answerCivilianMeeting(id, status, note).subscribe({
      next: (nova) => { this.trocaReuniao(nova); this.recarregarCalendario(); this.toast.success(`Reunião ${status.toLowerCase()}.`); },
      error: (e) => { console.error('[DPVA] Falha a responder à reunião:', e); this.toast.error('Falha ao responder à reunião.'); }
    });
  }

  apagarReuniao(id: string): void {
    const antes = this._civilianMeetings();
    this._civilianMeetings.update((l) => l.filter((m) => m.id !== id));
    if (!this.useApi) return;
    this.api.deleteCivilianMeeting(id).subscribe({
      next: () => this.toast.success('Pedido de reunião retirado.'),
      error: (e) => { console.error('[DPVA] Falha a apagar reunião:', e); this.toast.error('Falha ao retirar o pedido.'); this._civilianMeetings.set(antes); }
    });
  }

  /** Relê uma reunião — usada enquanto o cidadão espera pelas presenças. */
  refreshReunioes(): void {
    if (!this.useApi) return;
    this.api.getBootstrap().subscribe({
      next: (b) => this._civilianMeetings.set(b.civilianMeetings ?? []),
      error: () => { /* tenta à próxima */ }
    });
  }

  /** Mensagem na conversa da reunião. */
  mensagemReuniao(id: string, body?: string, imageUrl?: string): void {
    if (!this.useApi) return;
    this.api.messageCivilianMeeting(id, body, imageUrl).subscribe({
      next: (nova) => this.trocaReuniao(nova),
      error: (e) => { console.error('[DPVA] Falha a enviar mensagem:', e); this.toast.error('Falha ao enviar a mensagem.'); }
    });
  }

  /** Propor outra hora — dos dois lados. */
  proporHoraReuniao(id: string, quando: string, nota?: string): Observable<CivilianMeeting> {
    return this.api.proposeCivilianMeeting(id, quando, nota).pipe(
      tap((nova) => { this.trocaReuniao(nova); this.toast.success('Hora proposta ao outro lado.'); })
    );
  }

  responderHoraReuniao(id: string, aceita: boolean): void {
    if (!this.useApi) return;
    this.api.answerMeetingProposal(id, aceita).subscribe({
      next: (nova) => {
        this.trocaReuniao(nova);
        if (aceita) this.recarregarCalendario();
        this.toast.success(aceita ? 'Nova hora aceite.' : 'Proposta recusada.');
      },
      error: (e) => { console.error('[DPVA] Falha a responder à proposta:', e); this.toast.error('Falha ao responder à proposta.'); }
    });
  }

  /** Ponto de encontro da reunião. */
  definirPontoReuniao(id: string, local: string): void {
    if (!this.useApi) return;
    this.api.setMeetingPlace(id, local).subscribe({
      next: (nova) => { this.trocaReuniao(nova); this.recarregarCalendario(); this.toast.success('Ponto de encontro guardado.'); },
      error: (e) => { console.error('[DPVA] Falha a guardar o ponto:', e); this.toast.error('Falha ao guardar o ponto de encontro.'); }
    });
  }

  // ---- Manuais no Google Docs -------------------------------------------
  private readonly _mopDocs = signal<MopDoc[]>([]);
  readonly mopDocs = this._mopDocs.asReadonly();

  guardarManuais(docs: MopDoc[]): Observable<MopDoc[]> {
    return this.api.saveMopDocs(docs).pipe(
      tap((l) => { this._mopDocs.set(l); this.toast.success('Manuais atualizados.'); })
    );
  }

  // ---- Etiquetas da frota -----------------------------------------------
  private readonly _fleetCategories = signal<string[]>(DEFAULT_VEHICLE_CATEGORIES);
  readonly fleetCategories = this._fleetCategories.asReadonly();

  /** Guarda a lista de etiquetas; `renames` leva as viaturas atrás. */
  guardarEtiquetasFrota(lista: string[], renames: Record<string, string>): Observable<string[]> {
    return this.api.saveFleetCategories(lista, renames).pipe(
      tap((nova) => {
        this._fleetCategories.set(nova);
        this.toast.success('Etiquetas da frota atualizadas.');
        // As viaturas podem ter mudado de etiqueta: relê-as.
        this.api.getVehicles().subscribe({ next: (v) => this._vehicles.set(v), error: () => { /* logo se vê */ } });
      })
    );
  }

  private trocaReuniao(nova: CivilianMeeting): void {
    this._civilianMeetings.update((l) => l.map((m) => (m.id === nova.id ? nova : m)));
  }

  /**
   * Relê o calendário.
   *
   * A reunião com o cidadão entra e sai do calendário conforme as presenças, a
   * hora e o local — e isso acontece no servidor. Sem esta releitura, o
   * calendário só mostrava a mudança no arranque seguinte.
   */
  private recarregarCalendario(): void {
    if (!this.useApi) return;
    this.api.getTrainingEvents().subscribe({
      next: (l) => this._trainingEvents.set(l),
      error: () => { /* aparece no próximo arranque */ }
    });
  }

  // ---- Apoio policial a eventos -----------------------------------------
  /** O cidadão pede o código de acesso ao formulário do evento. */
  pedirCodigoEvento(): Observable<EventRequest> {
    return this.api.createEventRequest().pipe(
      tap((novo) => {
        this._eventRequests.update((l) => [novo, ...l]);
        this.toast.success('Pedido registado. Dirige-te ao departamento para receberes o código.');
      })
    );
  }

  /** O agente confirma o atendimento e recebe o código para ditar. */
  emitirCodigoEvento(id: string): Observable<{ code: string; expiresAt: string; request: EventRequest }> {
    return this.api.issueEventCode(id).pipe(
      tap((r) => this.trocaEvento(r.request))
    );
  }

  desbloquearEvento(id: string, code: string): Observable<EventRequest> {
    return this.api.unlockEventRequest(id, code).pipe(tap((novo) => this.trocaEvento(novo)));
  }

  submeterEvento(id: string, e: {
    title: string; kind: string; startsAt: string; endsAt?: string; location: string;
    expectedPeople?: number; contact?: string; plan: string; needs?: string; photos: string[];
  }): Observable<EventRequest> {
    return this.api.submitEventRequest(id, e).pipe(
      tap((novo) => { this.trocaEvento(novo); this.toast.success('Pedido enviado à supervisão.'); })
    );
  }

  mensagemEvento(id: string, body?: string, imageUrl?: string): void {
    if (!this.useApi) return;
    this.api.messageEventRequest(id, body, imageUrl).subscribe({
      next: (novo) => this.trocaEvento(novo),
      error: (e) => { console.error('[DPVA] Falha a enviar mensagem:', e); this.toast.error('Falha ao enviar a mensagem.'); }
    });
  }

  decidirEvento(id: string, status: 'Aprovado' | 'Recusado', note?: string): void {
    if (!this.useApi) return;
    this.api.reviewEventRequest(id, status, note).subscribe({
      next: (novo) => {
        this.trocaEvento(novo);
        this.toast.success(status === 'Aprovado' ? 'Evento aprovado e no calendário.' : 'Pedido recusado.');
        // Aprovado, o evento entra no calendário de todos: recarrega-o.
        if (status === 'Aprovado') this.api.getTrainingEvents().subscribe({
          next: (l) => this._trainingEvents.set(l),
          error: () => { /* aparece no próximo arranque */ }
        });
      },
      error: (e) => { console.error('[DPVA] Falha a decidir evento:', e); this.toast.error('Falha ao decidir o pedido.'); }
    });
  }

  apagarEvento(id: string): void {
    const antes = this._eventRequests();
    this._eventRequests.update((l) => l.filter((e) => e.id !== id));
    if (!this.useApi) return;
    this.api.deleteEventRequest(id).subscribe({
      next: () => this.toast.success('Pedido eliminado.'),
      error: (e) => { console.error('[DPVA] Falha a apagar pedido:', e); this.toast.error('Falha ao eliminar o pedido.'); this._eventRequests.set(antes); }
    });
  }

  /** Relê os pedidos de evento — o cidadão espera pelo código e pela decisão. */
  refreshEventos(): void {
    if (!this.useApi) return;
    this.api.getBootstrap().subscribe({
      next: (b) => this._eventRequests.set(b.eventRequests ?? []),
      error: () => { /* tenta à próxima */ }
    });
  }

  private trocaEvento(novo: EventRequest): void {
    this._eventRequests.update((l) => {
      const existe = l.some((e) => e.id === novo.id);
      return existe ? l.map((e) => (e.id === novo.id ? novo : e)) : [novo, ...l];
    });
  }

  // ---- Exames de provisórios ------------------------------------------
  addExamRequest(e: Omit<ExamRequest, 'id' | 'status' | 'createdAt'>): void {
    const temp: ExamRequest = { ...e, id: 'ex-' + Math.random().toString(36).slice(2, 8), status: 'Pendente', createdAt: new Date().toISOString() };
    if (this.useApi) {
      this.api.createExamRequest(e).subscribe({
        next: (created) => { this._examRequests.update((l) => [created, ...l]); this.toast.success('Marcação de exame enviada.'); },
        error: (err) => { console.error('[DPVA] Falha a marcar exame:', err); this.toast.error('Falha ao marcar o exame.'); }
      });
    } else {
      this._examRequests.update((l) => [temp, ...l]);
      this.toast.success('Marcação de exame enviada.');
    }
    this.audit.record('Criou', 'Exame', e.officerName);
  }

  /** Supervisão agenda (com examinador) / recusa / conclui. */
  /** A supervisão propõe outra data ao provisório, em vez de recusar. */
  counterExamDate(id: string, counterAt: string, note?: string): void {
    if (!this.useApi) return;
    this.api.updateExamRequest(id, { counter_at: counterAt, counter_note: note ?? null }).subscribe({
      next: (novo) => {
        this._examRequests.update((l) => l.map((x) => (x.id === id ? novo : x)));
        this.toast.success('Data alternativa enviada ao agente.');
      },
      error: (e) => { console.error('[DPVA] Falha a propor data:', e); this.toast.error('Falha ao propor a data.'); }
    });
  }

  /**
   * O provisório responde à contraproposta: aceita a data da supervisão (fica
   * agendado) ou propõe outra, e o pedido volta a ficar pendente.
   */
  answerCounterExam(id: string, aceita: boolean, novaData?: string): void {
    if (!this.useApi) return;
    this.api.answerExamRequest(id, aceita, novaData).subscribe({
      next: (novo) => {
        this._examRequests.update((l) => l.map((x) => (x.id === id ? novo : x)));
        this.toast.success(aceita ? 'Data aceite — exame agendado.' : 'Nova data proposta.');
      },
      error: (e) => { console.error('[DPVA] Falha a responder:', e); this.toast.error('Falha ao responder.'); }
    });
  }

  /**
   * O examinador lança o veredicto. Reprovar obriga a justificar — é o que o
   * agente vai receber para saber o que correu mal.
   */
  setExamResult(id: string, result: ExamResult, note?: string): void {
    const antes = this._examRequests().find((x) => x.id === id);
    this._examRequests.update((l) => l.map((x) =>
      (x.id === id ? { ...x, result, resultNote: note, status: 'Concluído' as ExamStatus } : x)));

    if (this.useApi) {
      this.api.updateExamRequest(id, { result, result_note: note ?? null }).subscribe({
        next: () => this.toast.success(result === 'Aprovado' ? 'Exame dado como aprovado.' : 'Exame dado como reprovado.'),
        error: (e) => {
          console.error('[DPVA] Falha a lançar o resultado:', e);
          if (antes) this._examRequests.update((l) => l.map((x) => (x.id === id ? antes : x)));
          this.toast.error('Falha ao lançar o resultado.');
        }
      });
    }
    this.audit.record('Atualizou', 'Exame', `${antes?.officerName ?? id} — ${result}`);
  }

  handleExamRequest(id: string, patch: { status: ExamStatus; examiner?: string; scheduledAt?: string; handledBy?: string }): void {
    const ex = this._examRequests().find((x) => x.id === id);
    this._examRequests.update((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    // Ao agendar, cria um evento no calendário de todos (já Aceite).
    if (patch.status === 'Agendado' && ex && patch.scheduledAt) {
      this.addTrainingEvent({
        title: `Exame Agente I — ${ex.officerName}`,
        description: `Exame de progressão para Agente I de ${ex.officerName}.\nExaminador: ${patch.examiner ?? '—'}.`,
        scheduledAt: patch.scheduledAt, location: undefined,
        proposedBy: patch.handledBy ?? 'Supervisão'
        // sem participantes → não pede confirmação de presença (não é uma formação)
      }, 'Aceite', true);
    }
    if (this.useApi) {
      this.api.updateExamRequest(id, {
        status: patch.status, examiner: patch.examiner ?? null,
        scheduled_at: patch.scheduledAt ?? null, handled_by: patch.handledBy ?? null
      }).subscribe({
        next: () => this.toast.success(`Exame ${patch.status.toLowerCase()}.`),
        error: (e) => { console.error('[DPVA] Falha a atualizar exame:', e); this.toast.error('Falha ao atualizar.'); }
      });
    } else { this.toast.success(`Exame ${patch.status.toLowerCase()}.`); }
    this.audit.record('Atualizou', 'Exame', patch.status);
  }

  deleteExamRequest(id: string): void {
    this._examRequests.update((l) => l.filter((x) => x.id !== id));
    if (this.useApi) {
      this.api.deleteExamRequest(id).subscribe({
        next: () => this.toast.success('Marcação eliminada.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar exame:', e); this.toast.error('Falha ao eliminar.'); }
      });
    } else { this.toast.success('Marcação eliminada.'); }
  }

  // ---- Certificados ---------------------------------------------------
  certificatesForOfficer(officerId: string): Certificate[] {
    return this._certificates().filter((c) => c.officerId === officerId);
  }

  /** Edita um certificado/formação já emitido (título, tipo, descrição). */
  updateCertificate(id: string, patch: { title?: string; kind?: CertificateKind; description?: string }): void {
    this._certificates.update((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    if (this.useApi) {
      this.api.updateCertificate(id, patch).subscribe({
        next: () => this.toast.success('Registo atualizado.'),
        error: (e) => { console.error('[DPVA] Falha a atualizar certificado:', e); this.toast.error('Falha ao atualizar.'); }
      });
    } else { this.toast.success('Registo atualizado.'); }
    this.audit.record('Atualizou', patch.kind ?? 'Certificado', patch.title ?? id);
  }

  /** Emite um certificado ou formação para vários agentes (um por cada). */
  issueCertificate(title: string, description: string, officers: { id: string; name: string }[], issuedBy: string, kind: CertificateKind = 'Certificado'): void {
    for (const o of officers) {
      const payload = { officerId: o.id, officerName: o.name, title, kind, description: description || undefined, issuedBy };
      if (this.useApi) {
        this.api.createCertificate(payload).subscribe({
          next: (created) => this._certificates.update((l) => [created, ...l]),
          error: (e) => console.error('[DPVA] Falha a emitir certificado:', e)
        });
      } else {
        this._certificates.update((l) => [{ ...payload, id: 'ct-' + Math.random().toString(36).slice(2, 8), issuedAt: new Date().toISOString() }, ...l]);
      }
    }
    this.toast.success(`${kind} emitido para ${officers.length} agente(s).`);
    this.audit.record('Criou', kind, `${title} (${officers.length})`);
  }

  /**
   * Liga/desliga um certificado ou formação de um agente, a partir do quadro
   * do efetivo. Guarda logo — cada clique é uma edição.
   */
  toggleCertificate(officer: { id: string; name: string }, title: string, kind: CertificateKind, issuedBy: string): void {
    const alvo = title.trim().toLowerCase();
    const existentes = this._certificates().filter(
      (c) => c.officerId === officer.id && c.title.trim().toLowerCase() === alvo);

    if (existentes.length) {
      const ids = existentes.map((c) => c.id);
      this._certificates.update((l) => l.filter((c) => !ids.includes(c.id)));
      if (this.useApi) {
        for (const id of ids) {
          this.api.deleteCertificate(id).subscribe({
            error: (e) => { console.error('[DPVA] Falha a retirar registo:', e); this.toast.error('Falha ao retirar. Recarrega a página.'); }
          });
        }
      }
      this.toast.success(`${title} retirado a ${officer.name}.`);
      this.audit.record('Eliminou', kind, `${title} — ${officer.name}`);
      return;
    }

    const payload = { officerId: officer.id, officerName: officer.name, title, kind, issuedBy };
    if (this.useApi) {
      this.api.createCertificate(payload).subscribe({
        next: (criado) => this._certificates.update((l) => [criado, ...l]),
        error: (e) => { console.error('[DPVA] Falha a atribuir registo:', e); this.toast.error('Falha ao atribuir. Recarrega a página.'); }
      });
    } else {
      this._certificates.update((l) => [{ ...payload, id: 'ct-' + Math.random().toString(36).slice(2, 8), issuedAt: new Date().toISOString() }, ...l]);
    }
    this.toast.success(`${title} atribuído a ${officer.name}.`);
    this.audit.record('Criou', kind, `${title} — ${officer.name}`);
  }

  deleteCertificate(id: string): void {
    const removed = this._certificates().find((c) => c.id === id);
    this._certificates.update((l) => l.filter((c) => c.id !== id));
    if (this.useApi) {
      this.api.deleteCertificate(id).subscribe({
        next: () => this.toast.success('Certificado removido.'),
        error: (e) => { console.error('[DPVA] Falha a remover certificado:', e); this.toast.error('Falha ao remover.'); }
      });
    } else { this.toast.success('Certificado removido.'); }
    if (removed) this.audit.record('Eliminou', 'Certificado', removed.title);
  }

  // ---- Medidas de coação ----------------------------------------------
  /** Aplica uma medida a um cidadão. */
  addCoercionMeasure(m: Partial<CoercionMeasure>): void {
    if (!this.useApi) return;
    this.api.createCoercionMeasure(m).subscribe({
      next: (criada) => {
        this._coercionMeasures.update((l) => [criada, ...l]);
        this.toast.success('Medida de coação registada.');
        this.audit.record('Criou', 'Medida de Coação', `${criada.civilianName} · ${criada.kind}`);
      },
      error: (e) => { console.error('[DPVA] Falha a registar medida:', e); this.toast.error('Falha ao registar a medida.'); }
    });
  }

  /** Confirma que o cidadão se apresentou (por omissão, hoje). */
  checkinCoercion(id: string, day?: string, note?: string): void {
    if (!this.useApi) return;
    this.api.checkinCoercionMeasure(id, day, note).subscribe({
      next: (nova) => {
        this.trocaMedida(nova);
        this.toast.success('Apresentação registada.');
        this.audit.record('Atualizou', 'Medida de Coação', `${nova.civilianName} — apresentação`);
      },
      error: (e) => { console.error('[DPVA] Falha a registar apresentação:', e); this.toast.error('Falha ao registar a apresentação.'); }
    });
  }

  /** Apaga a apresentação de um dia (registo enganado). */
  removeCoercionCheckin(id: string, day: string): void {
    if (!this.useApi) return;
    this.api.removeCoercionCheckin(id, day).subscribe({
      next: (nova) => { this.trocaMedida(nova); this.toast.success('Apresentação removida.'); },
      error: (e) => { console.error('[DPVA] Falha a remover apresentação:', e); this.toast.error('Falha ao remover.'); }
    });
  }

  /** Prolonga, encerra ou revoga a medida. */
  updateCoercionMeasure(id: string, patch: Record<string, unknown>): void {
    if (!this.useApi) return;
    this.api.updateCoercionMeasure(id, patch).subscribe({
      next: (nova) => {
        this.trocaMedida(nova);
        this.toast.success('Medida atualizada.');
        this.audit.record('Atualizou', 'Medida de Coação', nova.civilianName);
      },
      error: (e) => { console.error('[DPVA] Falha a atualizar medida:', e); this.toast.error('Falha ao atualizar.'); }
    });
  }

  private trocaMedida(nova: CoercionMeasure): void {
    this._coercionMeasures.update((l) => l.map((m) => (m.id === nova.id ? nova : m)));
  }

  // ---- Pedidos de mandado ----------------------------------------------
  /** Submete o pedido. Fica pendente até a supervisão o assinar. */
  addWarrant(w: Partial<Warrant>): Observable<Warrant> {
    return this.api.createWarrant(w).pipe(
      tap((novo) => {
        this._warrants.update((l) => [novo, ...l]);
        this.toast.success(`Pedido ${novo.reference} enviado para assinatura.`);
        this.audit.record('Criou', 'Mandado', `${novo.reference} — ${novo.subjectName}`);
      })
    );
  }

  /** A supervisão assina ou recusa. */
  reviewWarrant(id: string, status: 'Aprovado' | 'Recusado', note?: string): void {
    if (!this.useApi) return;
    this.api.reviewWarrant(id, status, note).subscribe({
      next: (w) => {
        this.trocaMandado(w);
        this.toast.success(status === 'Aprovado' ? 'Mandado assinado.' : 'Pedido recusado.');
        this.audit.record('Atualizou', 'Mandado', `${w.reference} — ${status}`);
      },
      error: (e) => { console.error('[DPVA] Falha a rever mandado:', e); this.toast.error('Falha ao rever o mandado.'); }
    });
  }

  /** Executado: a partir daqui pode ser apagado. */
  completeWarrant(id: string): void {
    if (!this.useApi) return;
    this.api.completeWarrant(id).subscribe({
      next: (w) => { this.trocaMandado(w); this.toast.success('Mandado dado como executado.'); },
      error: (e) => { console.error('[DPVA] Falha a concluir mandado:', e); this.toast.error('Falha ao concluir.'); }
    });
  }

  deleteWarrant(id: string): void {
    if (!this.useApi) return;
    const antes = this._warrants().find((w) => w.id === id);
    this._warrants.update((l) => l.filter((w) => w.id !== id));
    this.api.deleteWarrant(id).subscribe({
      next: () => {
        this.toast.success('Mandado eliminado.');
        if (antes) this.audit.record('Eliminou', 'Mandado', antes.reference);
      },
      error: (e) => {
        console.error('[DPVA] Falha a eliminar mandado:', e);
        if (antes) this._warrants.update((l) => [antes, ...l]);
        this.toast.error('Falha ao eliminar o mandado.');
      }
    });
  }

  /** A supervisão abriu o pedido: fica em análise e o agente é avisado. */
  openWarrant(id: string): void {
    if (!this.useApi) return;
    this.api.openWarrant(id).subscribe({
      next: (w) => this.trocaMandado(w),
      error: (e) => console.error('[DPVA] Falha a abrir mandado:', e)
    });
  }

  /** Mensagem na conversa do mandado. */
  messageWarrant(id: string, body?: string, imageUrl?: string): void {
    if (!this.useApi) return;
    this.api.messageWarrant(id, body, imageUrl).subscribe({
      next: (w) => this.trocaMandado(w),
      error: (e) => { console.error('[DPVA] Falha a enviar mensagem:', e); this.toast.error('Falha ao enviar a mensagem.'); }
    });
  }

  /** Recarrega um mandado — usado enquanto a conversa está aberta. */
  refreshWarrant(id: string): void {
    if (!this.useApi) return;
    this.api.getWarrants().subscribe({
      next: (l) => {
        const novo = l.find((w) => w.id === id);
        if (novo) this.trocaMandado(novo);
      },
      error: () => { /* recarrega à próxima */ }
    });
  }

  private trocaMandado(novo: Warrant): void {
    this._warrants.update((l) => l.map((w) => (w.id === novo.id ? novo : w)));
  }

  /** Mensagem na conversa de uma queixa. */
  messageComplaint(id: string, body?: string, imageUrl?: string): void {
    if (!this.useApi) return;
    this.api.messageComplaint(id, body, imageUrl).subscribe({
      next: (nova) => this._complaints.update((l) => l.map((c) => (c.id === id ? nova : c))),
      error: (e) => { console.error('[DPVA] Falha a enviar mensagem:', e); this.toast.error('Falha ao enviar a mensagem.'); }
    });
  }

  /** Recarrega uma queixa — usado enquanto a conversa está aberta. */
  refreshComplaint(id: string): void {
    if (!this.useApi) return;
    this.api.getComplaints().subscribe({
      next: (l) => {
        const nova = l.find((c) => c.id === id);
        if (nova) this._complaints.update((x) => x.map((c) => (c.id === id ? nova : c)));
      },
      error: () => { /* recarrega à próxima; não vale um aviso */ }
    });
  }

  /** O cidadão atualiza a sua própria ficha. */
  updateMyCivilianProfile(p: { birthDate?: string; phone?: string; photoUrl?: string }): Observable<Civilian> {
    return this.api.updateMyProfile(p).pipe(
      tap((civil) => {
        this._civilians.update((l) => l.map((c) => (c.id === civil.id ? civil : c)));
        this.toast.success('Ficha atualizada.');
      })
    );
  }

  /** O cidadão regista um veículo seu. */
  registerMyVehicle(v: Partial<CivilianVehicle>): Observable<CivilianVehicle> {
    return this.api.registerMyVehicle(v).pipe(
      tap((novo) => {
        this._civilianVehicles.update((l) => [novo, ...l]);
        this.toast.success('Veículo registado.');
      })
    );
  }

  // ---- Sugestões de promoção -------------------------------------------
  /** Carrega as propostas (só a supervisão lá chega). */
  loadPromotions(): void {
    if (!this.useApi) return;
    this.api.getPromotions().subscribe({
      next: (l) => this._promotions.set(l),
      error: (e) => console.error('[DPVA] Falha a carregar promoções:', e)
    });
  }

  addPromotion(officerId: string, proposedRank: string, reason?: string): void {
    if (!this.useApi) return;
    this.api.createPromotion({ officerId, proposedRank, reason }).subscribe({
      next: (p) => {
        this._promotions.update((l) => [p, ...l]);
        this.toast.success('Sugestão de promoção criada.');
        this.audit.record('Criou', 'Promoção', `${p.officerName}: ${p.currentRank} → ${p.proposedRank}`);
      },
      error: (e) => { console.error('[DPVA] Falha a sugerir promoção:', e); this.toast.error('Falha ao criar a sugestão.'); }
    });
  }

  votePromotion(id: string, vote: 'A favor' | 'Contra'): void {
    if (!this.useApi) return;
    this.api.votePromotion(id, vote).subscribe({
      next: (p) => { this.trocaPromocao(p); this.toast.success('Voto registado.'); },
      error: (e) => { console.error('[DPVA] Falha a votar:', e); this.toast.error('Falha ao votar.'); }
    });
  }

  commentPromotion(id: string, body: string): void {
    if (!this.useApi) return;
    this.api.commentPromotion(id, body).subscribe({
      next: (p) => this.trocaPromocao(p),
      error: (e) => { console.error('[DPVA] Falha a comentar:', e); this.toast.error('Falha ao enviar o comentário.'); }
    });
  }

  /** Fecha a votação. Aprovar sobe mesmo a patente do agente. */
  decidePromotion(id: string, status: 'Aprovada' | 'Recusada'): void {
    if (!this.useApi) return;
    this.api.decidePromotion(id, status).subscribe({
      next: (p) => {
        this.trocaPromocao(p);
        // Aprovar fecha a votação; a patente muda-se depois, na ficha do agente.
        this.toast.success(status === 'Aprovada'
          ? 'Sugestão aprovada — falta aplicar a patente.'
          : 'Sugestão recusada.');
        this.audit.record('Atualizou', 'Promoção', `${p.officerName} — ${status}`);
      },
      error: (e) => { console.error('[DPVA] Falha a decidir:', e); this.toast.error('Falha ao fechar a votação.'); }
    });
  }

  deletePromotion(id: string): void {
    if (!this.useApi) return;
    const antes = this._promotions().find((p) => p.id === id);
    this._promotions.update((l) => l.filter((p) => p.id !== id));
    this.api.deletePromotion(id).subscribe({
      next: () => this.toast.success('Sugestão eliminada.'),
      error: (e) => {
        console.error('[DPVA] Falha a eliminar:', e);
        if (antes) this._promotions.update((l) => [antes, ...l]);
        this.toast.error('Falha ao eliminar.');
      }
    });
  }

  private trocaPromocao(nova: PromotionProposal): void {
    this._promotions.update((l) => l.map((p) => (p.id === nova.id ? nova : p)));
  }

  // ---- Formações / Calendário -----------------------------------------
  addTrainingEvent(t: Omit<TrainingEvent, 'id' | 'status' | 'createdAt'>, status: TrainingStatus = 'Sugerida', silent = false): void {
    const temp: TrainingEvent = { ...t, id: 'te-' + Math.random().toString(36).slice(2, 8), status, createdAt: new Date().toISOString() };
    if (this.useApi) {
      this.api.createTrainingEvent({ ...t, status }).subscribe({
        next: (created) => { this._trainingEvents.update((l) => [...l, created]); if (!silent) this.toast.success('Formação sugerida.'); },
        error: (e) => { console.error('[DPVA] Falha a criar evento:', e); if (!silent) this.toast.error('Falha ao criar o evento.'); }
      });
    } else {
      this._trainingEvents.update((l) => [...l, temp]);
      if (!silent) this.toast.success('Formação sugerida.');
    }
    this.audit.record('Criou', 'Formação', t.title);
  }

  setTrainingStatus(id: string, status: TrainingStatus, handledBy?: string): void {
    this._trainingEvents.update((l) => l.map((t) => (t.id === id ? { ...t, status, handledBy } : t)));
    if (this.useApi) {
      this.api.updateTrainingEvent(id, { status, handled_by: handledBy ?? null }).subscribe({
        next: () => this.toast.success(`Evento ${status.toLowerCase()}.`),
        error: (e) => { console.error('[DPVA] Falha a atualizar evento:', e); this.toast.error('Falha ao atualizar.'); }
      });
    } else { this.toast.success(`Evento ${status.toLowerCase()}.`); }
    this.audit.record('Atualizou', 'Formação', status);
  }

  /** Marca a presença de um agente (Vai / Não vai). */
  setTrainingAttendance(id: string, officerName: string, going: boolean): void {
    let att: Record<string, 'Vai' | 'Não vai'> = {};
    this._trainingEvents.update((l) => l.map((t) => {
      if (t.id !== id) return t;
      att = { ...(t.attendance ?? {}), [officerName]: going ? 'Vai' : 'Não vai' };
      return { ...t, attendance: att };
    }));
    if (this.useApi) {
      this.api.updateTrainingEvent(id, { attendance: att }).subscribe({
        error: (e) => console.error('[DPVA] Falha a marcar presença:', e)
      });
    }
  }

  deleteTrainingEvent(id: string): void {
    const removed = this._trainingEvents().find((t) => t.id === id);
    this._trainingEvents.update((l) => l.filter((t) => t.id !== id));
    if (this.useApi) {
      this.api.deleteTrainingEvent(id).subscribe({
        next: () => this.toast.success('Formação eliminada.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar formação:', e); this.toast.error('Falha ao eliminar.'); }
      });
    } else { this.toast.success('Formação eliminada.'); }
    if (removed) this.audit.record('Eliminou', 'Formação', removed.title);
  }

  /** Limpa os dados sensíveis da memória ao terminar sessão. */
  clearProtected(): void {
    if (!this.useApi) return;
    this.protectedLoaded = false;
    this._reports.set([]);
    this._civilians.set([]);
    this._civilianVehicles.set([]);
    this._bodycams.set([]);
    this._complaints.set([]);
    this._impounds.set([]);
    this._appointments.set([]);
    this._legals.set([]);
    this._legalRequests.set([]);
    this._assets.set([]);
    this._resetRequests.set([]);
    this._applications.set([]);
    this._trainingEvents.set([]);
    this._certificates.set([]);
    this._examRequests.set([]);
    this._mopSections.set([]);
    this._uniforms.set([]);
    this._commCodes.set([]);
    this._absences.set([]);
  }

  // ---- Inventário do agente (veículos / armas / equipamento) ----------
  assetsForOfficer(officerId: string): AgentAsset[] {
    return this._assets().filter((a) => a.officerId === officerId);
  }

  addAsset(a: Omit<AgentAsset, 'id' | 'createdAt'>): AgentAsset {
    const temp: AgentAsset = { ...a, id: 'as-' + Math.random().toString(36).slice(2, 8), createdAt: new Date().toISOString() };
    if (this.useApi) {
      this.api.createAsset(a).subscribe({
        next: (created) => this._assets.update((l) => [created, ...l]),
        error: (e) => console.error('[DPVA] Falha a registar item de inventário:', e)
      });
    } else {
      this._assets.update((l) => [temp, ...l]);
    }
    this.audit.record('Criou', 'Inventário', `${a.kind} — ${a.model || a.gearType || a.plate || ''}`.trim());
    this.toast.success(`${a.kind} registado no inventário.`);
    return temp;
  }

  updateAsset(id: string, patch: Partial<AgentAsset>): void {
    this._assets.update((l) => l.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    const full = this._assets().find((a) => a.id === id);
    if (this.useApi && full) {
      this.api.updateAsset(id, full).subscribe({
        error: (e) => console.error('[DPVA] Falha a atualizar item de inventário:', e)
      });
    }
  }

  setAssetStatus(id: string, status: AssetStatus): void {
    this.updateAsset(id, { status });
    const a = this._assets().find((x) => x.id === id);
    this.audit.record('Atualizou', 'Inventário', a ? `${a.kind} → ${status}` : id);
  }

  deleteAsset(id: string): void {
    const removed = this._assets().find((a) => a.id === id);
    this._assets.update((l) => l.filter((a) => a.id !== id));
    if (this.useApi) {
      this.api.deleteAsset(id).subscribe({
        error: (e) => console.error('[DPVA] Falha a eliminar item de inventário:', e)
      });
    }
    if (removed) { this.audit.record('Eliminou', 'Inventário', `${removed.kind} — ${removed.model || removed.gearType || removed.plate || ''}`.trim()); this.toast.success('Item eliminado do inventário.'); }
  }

  // ---- Unidades (servidor) --------------------------------------------
  addUnit(name: string, hidden = false): void {
    const clean = name.trim();
    if (!clean) return;
    if (this._units().some((u) => u.name.toLowerCase() === clean.toLowerCase())) { this.toast.error('Já existe uma unidade com esse nome.'); return; }
    if (this.useApi) {
      this.api.createUnit(clean, hidden).subscribe({
        next: (created) => { this._units.update((l) => [...l, created]); this.toast.success('Unidade criada.'); },
        error: (e) => { console.error('[DPVA] Falha a criar unidade:', e); this.toast.error('Falha ao criar a unidade.'); }
      });
    } else {
      this._units.update((l) => [...l, { id: 'u-' + Math.random().toString(36).slice(2, 8), name: clean, hidden }]);
      this.toast.success('Unidade criada.');
    }
    this.audit.record('Criou', 'Unidade', clean);
  }
  toggleUnitHidden(id: string): void {
    const u = this._units().find((x) => x.id === id);
    if (!u) return;
    const hidden = !u.hidden;
    this._units.update((l) => l.map((x) => (x.id === id ? { ...x, hidden } : x)));
    if (this.useApi) {
      this.api.updateUnit(id, { hidden }).subscribe({ error: (e) => console.error('[DPVA] Falha a atualizar unidade:', e) });
    }
  }
  deleteUnit(id: string): void {
    const removed = this._units().find((u) => u.id === id);
    this._units.update((l) => l.filter((u) => u.id !== id));
    if (this.useApi) {
      this.api.deleteUnit(id).subscribe({
        next: () => this.toast.success('Unidade eliminada.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar unidade:', e); this.toast.error('Falha ao eliminar.'); }
      });
    } else if (removed) { this.toast.success('Unidade eliminada.'); }
    if (removed) this.audit.record('Eliminou', 'Unidade', removed.name);
  }

  // ---- Código Penal (gerido pelo procurador) --------------------------
  addPenalArticle(a: PenalArticle): void {
    if (this.useApi) {
      this.api.createPenalArticle(a).subscribe({
        next: (created) => { this._penalCode.update((l) => [...l, created]); this.toast.success('Artigo adicionado.'); },
        error: (e) => { console.error('[DPVA] Falha a adicionar artigo:', e); this.toast.error('Falha ao adicionar o artigo.'); }
      });
    } else {
      this._penalCode.update((l) => [...l, { ...a, id: 'pa-' + Math.random().toString(36).slice(2, 8) }]);
      this.toast.success('Artigo adicionado.');
    }
    this.audit.record('Criou', 'Artigo Penal', `${a.code} — ${a.title}`);
  }
  updatePenalArticle(id: string, a: PenalArticle): void {
    this._penalCode.update((l) => l.map((x) => (x.id === id ? { ...x, ...a, id } : x)));
    if (this.useApi) {
      this.api.updatePenalArticle(id, a).subscribe({
        next: () => this.toast.success('Artigo atualizado.'),
        error: (e) => { console.error('[DPVA] Falha a atualizar artigo:', e); this.toast.error('Falha ao atualizar.'); }
      });
    } else { this.toast.success('Artigo atualizado.'); }
    this.audit.record('Atualizou', 'Artigo Penal', `${a.code} — ${a.title}`);
  }
  deletePenalArticle(id: string): void {
    const removed = this._penalCode().find((x) => x.id === id);
    this._penalCode.update((l) => l.filter((x) => x.id !== id));
    if (this.useApi) {
      this.api.deletePenalArticle(id).subscribe({
        next: () => this.toast.success('Artigo eliminado.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar artigo:', e); this.toast.error('Falha ao eliminar.'); }
      });
    } else { this.toast.success('Artigo eliminado.'); }
    if (removed) this.audit.record('Eliminou', 'Artigo Penal', `${removed.code} — ${removed.title}`);
  }

  // ---- Manual de Operações (MOP) — gerido pela supervisão -------------
  addMopSection(s: Omit<MopSection, 'id'>): void {
    if (this.useApi) {
      this.api.createMopSection(s).subscribe({
        next: (created) => { this._mopSections.update((l) => [...l, created]); this.toast.success('Secção adicionada.'); },
        error: (e) => { console.error('[DPVA] Falha a adicionar secção MOP:', e); this.toast.error('Falha ao adicionar a secção.'); }
      });
    } else {
      this._mopSections.update((l) => [...l, { ...s, id: 'mop-' + Math.random().toString(36).slice(2, 8) }]);
      this.toast.success('Secção adicionada.');
    }
    this.audit.record('Criou', 'MOP', s.title);
  }
  updateMopSection(id: string, s: Partial<MopSection>): void {
    this._mopSections.update((l) => l.map((x) => (x.id === id ? { ...x, ...s, id } : x)));
    if (this.useApi) {
      const cur = this._mopSections().find((x) => x.id === id);
      this.api.updateMopSection(id, cur ?? s).subscribe({
        next: () => this.toast.success('Secção atualizada.'),
        error: (e) => { console.error('[DPVA] Falha a atualizar secção MOP:', e); this.toast.error('Falha ao atualizar.'); }
      });
    } else { this.toast.success('Secção atualizada.'); }
    this.audit.record('Atualizou', 'MOP', s.title ?? id);
  }
  deleteMopSection(id: string): void {
    const removed = this._mopSections().find((x) => x.id === id);
    this._mopSections.update((l) => l.filter((x) => x.id !== id));
    if (this.useApi) {
      this.api.deleteMopSection(id).subscribe({
        next: () => this.toast.success('Secção eliminada.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar secção MOP:', e); this.toast.error('Falha ao eliminar.'); }
      });
    } else { this.toast.success('Secção eliminada.'); }
    if (removed) this.audit.record('Eliminou', 'MOP', removed.title);
  }
  /** Troca a ordem de duas secções (reordenar para cima/baixo) e persiste a posição. */
  moveMopSection(id: string, dir: -1 | 1): void {
    const list = [...this._mopSections()];
    const i = list.findIndex((x) => x.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const reindexed = list.map((x, idx) => ({ ...x, position: idx }));
    this._mopSections.set(reindexed);
    if (this.useApi) {
      for (const x of [reindexed[i], reindexed[j]]) {
        this.api.updateMopSection(x.id, x).subscribe({ error: (e) => console.error('[DPVA] Falha a reordenar MOP:', e) });
      }
    }
    this.audit.record('Reordenou', 'MOP', reindexed[j].title);
  }

  // ---- Fardamento (gerido pela supervisão) ----------------------------
  addUniform(u: Omit<UniformEntry, 'id'>): void {
    if (this.useApi) {
      this.api.createUniformEntry(u).subscribe({
        next: (created) => { this._uniforms.update((l) => [...l, created]); this.toast.success('Fardamento adicionado.'); },
        error: (e) => { console.error('[DPVA] Falha a adicionar fardamento:', e); this.toast.error('Falha ao adicionar.'); }
      });
    } else {
      this._uniforms.update((l) => [...l, { ...u, id: 'uf-' + Math.random().toString(36).slice(2, 8) }]);
      this.toast.success('Fardamento adicionado.');
    }
    this.audit.record('Criou', 'Fardamento', u.title);
  }
  updateUniform(id: string, u: Partial<UniformEntry>): void {
    this._uniforms.update((l) => l.map((x) => (x.id === id ? { ...x, ...u, id } : x)));
    if (this.useApi) {
      const cur = this._uniforms().find((x) => x.id === id);
      this.api.updateUniformEntry(id, cur ?? u).subscribe({
        next: () => this.toast.success('Fardamento atualizado.'),
        error: (e) => { console.error('[DPVA] Falha a atualizar fardamento:', e); this.toast.error('Falha ao atualizar.'); }
      });
    } else { this.toast.success('Fardamento atualizado.'); }
    this.audit.record('Atualizou', 'Fardamento', u.title ?? id);
  }
  deleteUniform(id: string): void {
    const removed = this._uniforms().find((x) => x.id === id);
    this._uniforms.update((l) => l.filter((x) => x.id !== id));
    if (this.useApi) {
      this.api.deleteUniformEntry(id).subscribe({
        next: () => this.toast.success('Fardamento eliminado.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar fardamento:', e); this.toast.error('Falha ao eliminar.'); }
      });
    } else { this.toast.success('Fardamento eliminado.'); }
    if (removed) this.audit.record('Eliminou', 'Fardamento', removed.title);
  }

  // ---- Códigos de comunicação (geridos pela supervisão) ---------------
  addCommCode(c: Omit<CommCode, 'id'>): void {
    if (this.useApi) {
      this.api.createCommCode(c).subscribe({
        next: (created) => { this._commCodes.update((l) => [...l, created]); this.toast.success('Código adicionado.'); },
        error: (e) => { console.error('[DPVA] Falha a adicionar código:', e); this.toast.error('Falha ao adicionar.'); }
      });
    } else {
      this._commCodes.update((l) => [...l, { ...c, id: 'cc-' + Math.random().toString(36).slice(2, 8) }]);
      this.toast.success('Código adicionado.');
    }
    this.audit.record('Criou', 'Código', `${c.code} — ${c.meaning}`);
  }
  updateCommCode(id: string, c: Partial<CommCode>): void {
    this._commCodes.update((l) => l.map((x) => (x.id === id ? { ...x, ...c, id } : x)));
    if (this.useApi) {
      const cur = this._commCodes().find((x) => x.id === id);
      this.api.updateCommCode(id, cur ?? c).subscribe({
        next: () => this.toast.success('Código atualizado.'),
        error: (e) => { console.error('[DPVA] Falha a atualizar código:', e); this.toast.error('Falha ao atualizar.'); }
      });
    } else { this.toast.success('Código atualizado.'); }
    this.audit.record('Atualizou', 'Código', c.code ?? id);
  }
  deleteCommCode(id: string): void {
    const removed = this._commCodes().find((x) => x.id === id);
    this._commCodes.update((l) => l.filter((x) => x.id !== id));
    if (this.useApi) {
      this.api.deleteCommCode(id).subscribe({
        next: () => this.toast.success('Código eliminado.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar código:', e); this.toast.error('Falha ao eliminar.'); }
      });
    } else { this.toast.success('Código eliminado.'); }
    if (removed) this.audit.record('Eliminou', 'Código', removed.code);
  }

  // ---- Férias / Ausências ---------------------------------------------
  addAbsence(a: { officerId?: string; officerName: string; startDate: string; endDate: string; reason?: string }): void {
    if (this.useApi) {
      this.api.createAbsence(a).subscribe({
        next: (created) => { this._absences.update((l) => [created, ...l]); this.toast.success('Pedido de ausência submetido.'); },
        error: (e) => { console.error('[DPVA] Falha a submeter ausência:', e); this.toast.error('Falha ao submeter o pedido.'); }
      });
    } else {
      this._absences.update((l) => [{ ...a, id: 'ab-' + Math.random().toString(36).slice(2, 8), status: 'Pendente', createdAt: new Date().toISOString() }, ...l]);
      this.toast.success('Pedido de ausência submetido.');
    }
    this.audit.record('Criou', 'Ausência', `${a.officerName} (${a.startDate} a ${a.endDate})`);
  }
  setAbsenceStatus(id: string, status: AbsenceStatus, handledBy: string): void {
    this._absences.update((l) => l.map((x) => (x.id === id ? { ...x, status, handledBy } : x)));
    if (this.useApi) {
      this.api.updateAbsence(id, { status, handledBy }).subscribe({
        next: () => this.toast.success(`Ausência ${status.toLowerCase()}.`),
        error: (e) => { console.error('[DPVA] Falha a atualizar ausência:', e); this.toast.error('Falha ao atualizar.'); }
      });
    } else { this.toast.success(`Ausência ${status.toLowerCase()}.`); }
    this.audit.record('Atualizou', 'Ausência', status);
  }
  deleteAbsence(id: string): void {
    this._absences.update((l) => l.filter((x) => x.id !== id));
    if (this.useApi) {
      this.api.deleteAbsence(id).subscribe({
        next: () => this.toast.success('Pedido removido.'),
        error: (e) => { console.error('[DPVA] Falha a remover ausência:', e); this.toast.error('Falha ao remover.'); }
      });
    } else { this.toast.success('Pedido removido.'); }
  }

  // ---- Officers -------------------------------------------------------
  getOfficer(id: string): Officer | undefined {
    return this._officers().find((o) => o.id === id);
  }

  addOfficer(o: Omit<Officer, 'id'>): Officer {
    const temp: Officer = { ...o, id: 'o-' + Math.random().toString(36).slice(2, 8) };
    if (this.useApi) {
      this.api.createOfficer(o).subscribe({
        next: (created) => { this._officers.update((l) => [...l, created]); this.toast.success('Agente registado.'); },
        error: (e) => { console.error('[DPVA] Falha a criar agente:', e); this.toast.error('Falha ao registar o agente.'); }
      });
    } else {
      this._officers.update((l) => [...l, temp]);
      this.toast.success('Agente registado.');
    }
    this.audit.record('Criou', 'Agente', `${o.name} (#${o.badge})`);
    return temp;
  }

  updateOfficer(id: string, patch: Partial<Officer>): void {
    const before = this._officers().find((o) => o.id === id);
    this._officers.update((l) => l.map((o) => (o.id === id ? { ...o, ...patch } : o)));
    const full = this._officers().find((o) => o.id === id);
    // Deixou de ser provisório: o servidor arquiva os relatórios de FTO,
    // que saem do Portal FTO (continuam no histórico do perfil).
    const provisorio = (o?: Officer) => !!o && (o.isProvisional || o.rank === 'Agente Provisório');
    if (this.useApi && provisorio(before) && !provisorio(full)) {
      this._reports.update((l) => l.filter((r) => r.traineeId !== id));
    }
    if (this.useApi && full) {
      this.api.updateOfficer(id, full).subscribe({
        next: () => this.toast.success('Agente atualizado.'),
        error: (e) => { console.error('[DPVA] Falha a atualizar agente:', e); this.toast.error('Falha ao atualizar o agente.'); }
      });
    }
    this.audit.record('Atualizou', 'Agente', full ? `${full.name} (#${full.badge})` : id);
  }

  /** Devolve o URL de autorização do Discord (OAuth) para o agente ligar a conta. */
  discordLinkUrl(): Observable<{ url: string }> {
    return this.api.getDiscordLinkUrl();
  }

  /** O mesmo, para o portal do foro. */
  legalDiscordLinkUrl(): Observable<{ url: string }> {
    return this.api.getLegalDiscordLinkUrl();
  }

  /** O próprio agente liga o seu ID de Discord. */
  setMyDiscordId(officerId: string, discordId: string): void {
    this._officers.update((l) => l.map((o) => (o.id === officerId ? { ...o, discordId } : o)));
    if (this.useApi) {
      this.api.setMyDiscordId(discordId).subscribe({
        next: () => this.toast.success(discordId ? 'Discord ligado.' : 'Discord desligado.'),
        error: (e) => { console.error('[DPVA] Falha a guardar Discord ID:', e); this.toast.error('Falha ao guardar o ID de Discord.'); }
      });
    } else { this.toast.success('Discord ligado.'); }
  }

  deleteOfficer(id: string): void {
    const removed = this._officers().find((o) => o.id === id);
    this._officers.update((l) => l.filter((o) => o.id !== id));
    if (this.useApi) {
      this.api.deleteOfficer(id).subscribe({
        next: () => this.toast.success('Agente eliminado.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar agente:', e); this.toast.error('Falha ao eliminar o agente.'); }
      });
    } else {
      this.toast.success('Agente eliminado.');
    }
    this.audit.record('Eliminou', 'Agente', removed ? `${removed.name} (#${removed.badge})` : id);
  }

  // ---- Vehicles -------------------------------------------------------
  addVehicle(v: Omit<Vehicle, 'id'>): Vehicle {
    const temp: Vehicle = { ...v, id: 'v-' + Math.random().toString(36).slice(2, 8) };
    if (this.useApi) {
      this.api.createVehicle(v).subscribe({
        next: (created) => this._vehicles.update((l) => [...l, created]),
        error: (e) => console.error('[DPVA] Falha a criar viatura:', e)
      });
    } else {
      this._vehicles.update((l) => [...l, temp]);
    }
    this.audit.record('Criou', 'Viatura', v.name);
    return temp;
  }

  updateVehicle(id: string, patch: Partial<Vehicle>): void {
    this._vehicles.update((l) => l.map((v) => (v.id === id ? { ...v, ...patch } : v)));
    const full = this._vehicles().find((v) => v.id === id);
    if (this.useApi && full) {
      this.api.updateVehicle(id, full).subscribe({
        error: (e) => console.error('[DPVA] Falha a atualizar viatura:', e)
      });
    }
    this.audit.record('Atualizou', 'Viatura', full ? full.name : id);
  }

  deleteVehicle(id: string): void {
    const removed = this._vehicles().find((v) => v.id === id);
    this._vehicles.update((l) => l.filter((v) => v.id !== id));
    if (this.useApi) {
      this.api.deleteVehicle(id).subscribe({
        error: (e) => console.error('[DPVA] Falha a eliminar viatura:', e)
      });
    }
    this.audit.record('Eliminou', 'Viatura', removed ? removed.name : id);
  }

  // ---- Alert ----------------------------------------------------------
  setAlert(level: AlertLevel, message: string, updatedBy: string): void {
    this._alert.set({ level, message, updatedBy, updatedAt: new Date().toISOString() });
    if (this.useApi) {
      this.api.setAlert(level, message, updatedBy).subscribe({
        next: (a) => this._alert.set(a),
        error: (e) => console.error('[DPVA] Falha a atualizar alerta:', e)
      });
    }
    this.audit.record('Atualizou', 'Nível de Alerta', level);
    this.toast.success('Nível de alerta publicado.');
  }

  // ---- Training reports (FTO) ----------------------------------------
  reportsForTrainee(traineeId: string): TrainingReport[] {
    return this._reports().filter((r) => r.traineeId === traineeId);
  }

  /**
   * Histórico de formação (FTO) de um agente, com os relatórios arquivados.
   * Os arquivados não vêm no arranque — só se pedem ao abrir o perfil.
   */
  trainingHistory(officerId: string): Observable<TrainingReport[]> {
    if (!this.useApi) return of(this.reportsForTrainee(officerId));
    return this.api.getTraineeReports(officerId);
  }

  addReport(r: Omit<TrainingReport, 'id'>): TrainingReport {
    const temp: TrainingReport = { ...r, id: 'r-' + Math.random().toString(36).slice(2, 8) };
    if (this.useApi) {
      this.api.createReport(r).subscribe({
        next: (created) => this._reports.update((l) => [created, ...l]),
        error: (e) => console.error('[DPVA] Falha a criar relatório:', e)
      });
    } else {
      this._reports.update((l) => [temp, ...l]);
    }
    this.audit.record('Criou', 'Relatório FTO', `${r.traineeName} — ${r.patrol}`);
    return temp;
  }

  deleteReport(id: string): void {
    const removed = this._reports().find((r) => r.id === id);
    this._reports.update((l) => l.filter((r) => r.id !== id));
    if (this.useApi) {
      this.api.deleteReport(id).subscribe({
        error: (e) => console.error('[DPVA] Falha a eliminar relatório:', e)
      });
    }
    this.audit.record('Eliminou', 'Relatório FTO', removed ? removed.traineeName : id);
    this.toast.success('Relatório de formação eliminado.');
  }

  // ---- Civis (validação) ---------------------------------------------
  findCivilianByNss(nss: string): Civilian | undefined {
    return this._civilians().find((c) => c.nss.trim() === nss.trim());
  }

  /**
   * Cria um civil por um agente. Fica logo válido se quem regista é da
   * supervisão; caso contrário fica a aguardar validação. Devolve o criado.
   */
  registerCivilian(fullName: string, nss: string, profile: { birthDate?: string; phone?: string; photoUrl?: string } = {}): Observable<Civilian> {
    if (this.useApi) {
      return this.api.createCivilianByOfficer({ fullName: fullName.trim(), nss: nss.trim(), ...profile }).pipe(
        tap((created) => {
          this._civilians.update((l) => [created, ...l]);
          this.audit.record('Criou', 'Civil', created.fullName);
          this.toast.success(created.status === 'Pendente'
            ? 'Civil registado — a aguardar validação da supervisão.'
            : 'Civil registado.');
        })
      );
    }
    const civ: Civilian = { id: 'c-' + Math.random().toString(36).slice(2, 8), fullName: fullName.trim(), nss: nss.trim(), status: 'Válido', createdAt: new Date().toISOString(), ...profile };
    this._civilians.update((l) => [civ, ...l]);
    this.audit.record('Criou', 'Civil', civ.fullName);
    this.toast.success('Civil registado.');
    return of(civ);
  }
  /** Garante um civil pelo NSS: usa o existente ou cria um novo com o nome dado. */
  ensureCivilianByNss(nss: string, fullName: string): Observable<Civilian> {
    const existing = this.findCivilianByNss(nss);
    return existing ? of(existing) : this.registerCivilian(fullName, nss);
  }

  /**
   * Nome a mostrar para um agente: patente ATUAL + nome, resolvido no efetivo.
   *
   * Vários registos guardam "patente nome" como cópia no momento em que foram
   * criados. Isso é correto para o histórico (quem fez o quê, então), mas em
   * listagens vivas — inventário, certificados, exames — deixava a patente
   * antiga a aparecer depois de uma promoção. Quando o agente já não existe no
   * efetivo, usa-se a cópia guardada.
   */
  officerLabel(officerId: string | undefined, fallback: string): string {
    const o = officerId ? this._officers().find((x) => x.id === officerId) : undefined;
    return o ? `${o.rank} ${o.name}` : fallback;
  }

  // ---- Bodycams ---------------------------------------------------------
  /** Submete o link de uma gravação. */
  addBodycam(b: { kind: BodycamKind; title?: string; url?: string; fileUrl?: string; fileName?: string; fileSize?: number; mime?: string; hasIncident: boolean; incidentNote?: string }): Observable<Bodycam> {
    if (!this.useApi) {
      const novo: Bodycam = { id: 'bc-' + Math.random().toString(36).slice(2, 8), officerName: 'Agente', createdAt: new Date().toISOString(), ...b } as Bodycam;
      this._bodycams.update((l) => [novo, ...l]);
      return of(novo);
    }
    return this.api.createBodycam(b).pipe(
      tap((novo) => {
        this._bodycams.update((l) => [novo, ...l]);
        this.audit.record('Submeteu', 'Bodycam', novo.title ?? novo.fileName ?? novo.url ?? '');
        this.toast.success('Gravação submetida.');
      })
    );
  }

  /** Corrige uma gravação já submetida (título, tipo, link, ocorrência). */
  updateBodycam(id: string, b: { kind: BodycamKind; title?: string; url?: string; fileUrl?: string; fileName?: string; fileSize?: number; mime?: string; hasIncident: boolean; incidentNote?: string }): Observable<Bodycam> {
    if (!this.useApi) {
      this._bodycams.update((l) => l.map((x) => (x.id === id ? { ...x, ...b } as Bodycam : x)));
      return of(this._bodycams().find((x) => x.id === id)!);
    }
    return this.api.updateBodycam(id, b).pipe(
      tap((novo) => {
        this._bodycams.update((l) => l.map((x) => (x.id === id ? novo : x)));
        this.audit.record('Editou', 'Bodycam', novo.title ?? novo.fileName ?? novo.url ?? '');
        this.toast.success('Gravação atualizada.');
      })
    );
  }

  deleteBodycam(id: string): void {
    this._bodycams.update((l) => l.filter((b) => b.id !== id));
    if (!this.useApi) { this.toast.success('Gravação removida.'); return; }
    this.api.deleteBodycam(id).subscribe({
      next: () => this.toast.success('Gravação removida.'),
      error: (e) => { console.error('[DPVA] Falha a remover bodycam:', e); this.toast.error('Falha ao remover a gravação.'); this.reloadProtected(); }
    });
  }

  /** O que fica afetado ao apagar um civil (para o aviso de confirmação). */
  async civilianImpact(id: string): Promise<CivilianImpact> {
    if (!this.useApi) return { vehicles: 0, complaints: 0, impounds: 0, appointments: 0, applications: 0 };
    try {
      return await firstValueFrom(this.api.civilianRelated(id));
    } catch {
      return { vehicles: 0, complaints: 0, impounds: 0, appointments: 0, applications: 0 };
    }
  }

  /**
   * Apaga um civil. Os carros dele ficam sem dono (a API trata disso), por
   * isso o registo automóvel local é recarregado a seguir.
   */
  deleteCivilian(id: string): void {
    const civ = this._civilians().find((c) => c.id === id);
    this._civilians.update((l) => l.filter((c) => c.id !== id));
    this._civilianVehicles.update((l) => l.map((v) => (v.ownerId === id ? { ...v, ownerId: undefined, ownerName: undefined } : v)));
    if (!this.useApi) { this.toast.success('Civil apagado.'); return; }
    this.api.deleteCivilian(id).subscribe({
      next: () => {
        this.audit.record('Apagou', 'Civil', civ ? civ.fullName : id);
        this.toast.success('Civil apagado.');
      },
      error: (e) => { console.error('[DPVA] Falha a apagar civil:', e); this.toast.error('Falha ao apagar o civil.'); this.reloadProtected(); }
    });
  }

  // ---- Registo automóvel civil -----------------------------------------
  /** Carros registados em nome de um civil. */
  vehiclesOfCivilian(civilianId: string): CivilianVehicle[] {
    return this._civilianVehicles().filter((v) => v.ownerId === civilianId);
  }

  /** Recarrega o registo automóvel a partir da API. */
  loadCivilianVehicles(): void {
    if (!this.useApi) return;
    this.api.getCivilianVehicles().subscribe({
      next: (l) => this._civilianVehicles.set(l),
      error: (e) => console.error('[DPVA] Falha a carregar o registo automóvel:', e)
    });
  }

  /** Detalhe de um carro (dono + histórico de apreensões), vindo da API. */
  loadCivilianVehicle(id: string): Observable<CivilianVehicle> {
    if (!this.useApi) {
      const local = this._civilianVehicles().find((v) => v.id === id);
      return of(local ?? { id, plate: '—', impoundCount: 0 });
    }
    return this.api.getCivilianVehicle(id).pipe(
      tap((v) => this._civilianVehicles.update((l) => l.map((x) => (x.id === v.id ? { ...x, ...v } : x))))
    );
  }

  /** Atualiza um carro (observações, dono, marca/modelo/cor). */
  updateCivilianVehicle(id: string, patch: Partial<CivilianVehicle>): void {
    this._civilianVehicles.update((l) => l.map((v) => (v.id === id ? { ...v, ...patch } : v)));
    if (!this.useApi) { this.toast.success('Veículo atualizado.'); return; }
    this.api.updateCivilianVehicle(id, patch).subscribe({
      next: (v) => {
        this._civilianVehicles.update((l) => l.map((x) => (x.id === v.id ? { ...x, ...v } : x)));
        this.audit.record('Atualizou', 'Veículo', v.plate);
        this.toast.success('Veículo atualizado.');
      },
      error: (e) => { console.error('[DPVA] Falha a atualizar veículo:', e); this.toast.error('Falha ao atualizar o veículo.'); }
    });
  }

  /** Regista um carro novo em nome de um civil. */
  addCivilianVehicle(v: Partial<CivilianVehicle>): Observable<CivilianVehicle> {
    if (!this.useApi) {
      const novo: CivilianVehicle = { id: 'v-' + Math.random().toString(36).slice(2, 8), plate: v.plate ?? '—', impoundCount: 0, ...v } as CivilianVehicle;
      this._civilianVehicles.update((l) => [novo, ...l]);
      return of(novo);
    }
    return this.api.createCivilianVehicle(v).pipe(
      tap((novo) => {
        this._civilianVehicles.update((l) => [novo, ...l]);
        this.audit.record('Criou', 'Veículo', novo.plate);
        this.toast.success('Veículo registado.');
      })
    );
  }

  /**
   * Apaga um carro do registo automóvel (chefia/supervisão).
   *
   * As apreensões ficam — a ligação é `nullOnDelete`, por isso o histórico
   * mantém-se, apenas deixa de estar ligado a uma ficha de veículo.
   */
  deleteCivilianVehicle(id: string): void {
    const v = this._civilianVehicles().find((x) => x.id === id);
    this._civilianVehicles.update((l) => l.filter((x) => x.id !== id));
    if (!this.useApi) { this.toast.success('Veículo apagado.'); return; }
    this.api.deleteCivilianVehicle(id).subscribe({
      next: () => {
        this.audit.record('Apagou', 'Veículo', v ? v.plate : id);
        this.toast.success('Veículo apagado.');
      },
      error: (e) => { console.error('[DPVA] Falha a apagar veículo:', e); this.toast.error('Falha ao apagar o veículo.'); this.reloadProtected(); }
    });
  }

  /** Envia o vídeo de uma bodycam e devolve o URL e os metadados. */
  uploadBodycamVideo(file: File): Observable<{ url: string; name: string; size: number; mime: string }> {
    return this.api.uploadBodycamVideo(file);
  }

  /** Envia a fotografia de um civil e devolve o URL. */
  uploadCivilianPhoto(file: File): Observable<string> {
    return this.api.uploadCivilianPhoto(file);
  }

  /** Edita os dados de um civil (nome, NSS, estado e perfil) — comando. */
  /**
   * Valida um civil com o código que ele ditou ao agente.
   *
   * A resposta traz a ficha já válida, por isso o painel desbloqueia no
   * momento — não é preciso recarregar nada.
   */
  validarCivilPorCodigo(id: string, code: string): Observable<Civilian> {
    return this.api.validarCivilPorCodigo(id, code).pipe(
      tap((civil) => {
        this._civilians.update((l) => l.map((c) => (c.id === id ? civil : c)));
        // A auditoria deste bypass é escrita no servidor: é lá que se sabe se
        // havia mesmo supervisão ao serviço, e daqui seria forjável.
        this.toast.success(`${civil.fullName} validado.`);
      })
    );
  }

  /**
   * Relê a ficha de um civil.
   *
   * Serve o painel enquanto espera pela validação: se for a supervisão a
   * validar entretanto, o agente vê a mudança sem fazer nada.
   */
  refreshCivilian(id: string): void {
    if (!this.useApi) return;
    this.api.getCivilian(id).subscribe({
      next: (civil) => this._civilians.update((l) => l.map((c) => (c.id === id ? civil : c))),
      error: () => { /* volta a tentar na próxima passagem */ }
    });
  }

  updateCivilian(id: string, patch: { fullName?: string; nss?: string; status?: CivilianStatus; birthDate?: string; phone?: string; photoUrl?: string }): void {
    this._civilians.update((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    if (this.useApi) {
      this.api.updateCivilian(id, patch).subscribe({
        next: () => this.toast.success('Civil atualizado.'),
        error: (e) => { console.error('[DPVA] Falha a atualizar civil:', e); this.toast.error('Falha ao atualizar (NSS já usado?).'); }
      });
    } else { this.toast.success('Civil atualizado.'); }
    const civ = this._civilians().find((c) => c.id === id);
    this.audit.record('Atualizou', 'Civil', civ ? civ.fullName : id);
  }

  addCivilian(c: Omit<Civilian, 'id' | 'status'>): Civilian {
    const civ: Civilian = { ...c, id: 'c-' + Math.random().toString(36).slice(2, 8), status: 'Pendente' };
    if (this.useApi) {
      this.api.createCivilian(c).subscribe({
        next: (created) => this._civilians.update((l) => [created, ...l]),
        error: (e) => console.error('[DPVA] Falha a criar pedido de civil:', e)
      });
    } else {
      this._civilians.update((l) => [civ, ...l]);
    }
    return civ;
  }

  setCivilianStatus(id: string, status: CivilianStatus, reviewedBy: string): void {
    this._civilians.update((l) => l.map((c) => (c.id === id ? { ...c, status, reviewedBy } : c)));
    const civ = this._civilians().find((c) => c.id === id);
    if (this.useApi) {
      this.api.updateCivilianStatus(id, status, reviewedBy).subscribe({
        error: (e) => console.error('[DPVA] Falha a atualizar civil:', e)
      });
    }
    this.audit.record('Atualizou', 'Civil (validação)', civ ? `${civ.fullName} → ${status}` : id);
  }

  resetCivilianPassword(id: string): void {
    const civ = this._civilians().find((c) => c.id === id);
    if (this.useApi) {
      this.api.resetCivilianPassword(id).subscribe({
        next: () => this.toast.success('Password reposta para "dpva123".'),
        error: (e) => { console.error('[DPVA] Falha a repor password de civil:', e); this.toast.error('Falha ao repor a password.'); }
      });
    } else {
      this._civilians.update((l) => l.map((c) => (c.id === id ? { ...c, password: 'dpva123', mustChangePassword: true } : c)));
      this.toast.success('Password reposta para "dpva123".');
    }
    this.audit.record('Atualizou', 'Password de Civil', civ ? civ.fullName : id);
  }

  // ---- Queixas / Tickets ---------------------------------------------
  /**
   * O cidadão pede o código de acesso ao formulário da queixa.
   *
   * A queixa é escrita por ele, mas só depois de um agente o atender: o pedido
   * fica à espera de atendimento e é o código que abre o formulário.
   */
  pedirCodigoQueixa(): Observable<Complaint> {
    return this.api.requestComplaintCode().pipe(
      tap((nova) => {
        this.trocaQueixa(nova);
        this.toast.success('Pedido registado. Dirige-te ao departamento para receberes o código.');
      })
    );
  }

  /** O agente confirma o atendimento e recebe o código para ditar. */
  emitirCodigoQueixa(id: string): Observable<{ code: string; expiresAt: string; complaint: Complaint }> {
    return this.api.issueComplaintCode(id).pipe(tap((r) => this.trocaQueixa(r.complaint)));
  }

  desbloquearQueixa(id: string, code: string): Observable<Complaint> {
    return this.api.unlockComplaint(id, code).pipe(tap((nova) => this.trocaQueixa(nova)));
  }

  submeterQueixa(id: string, c: { subject: string; category?: string; description: string }): Observable<Complaint> {
    return this.api.submitComplaint(id, c).pipe(
      tap((nova) => {
        this.trocaQueixa(nova);
        this.toast.success(`Queixa registada · ${nova.reference ?? ''}`);
      })
    );
  }

  /** Relê as queixas — o cidadão espera pelo código e pelas respostas. */
  refreshQueixas(): void {
    if (!this.useApi) return;
    this.api.getBootstrap().subscribe({
      next: (b) => this._complaints.set(b.complaints ?? []),
      error: () => { /* tenta à próxima */ }
    });
  }

  private trocaQueixa(nova: Complaint): void {
    this._complaints.update((l) => {
      const existe = l.some((c) => c.id === nova.id);
      return existe ? l.map((c) => (c.id === nova.id ? nova : c)) : [nova, ...l];
    });
  }

  /**
   * Muda o estado da queixa.
   *
   * O aviso ao cidadão é escrito pelo servidor a partir do estado, por isso a
   * queixa devolvida substitui a local — traz a resposta e a nova mensagem.
   */
  setComplaintStatus(id: string, status: ComplaintStatus): void {
    const antes = this._complaints().find((c) => c.id === id);
    this._complaints.update((l) => l.map((c) => (c.id === id ? { ...c, status } : c)));
    if (this.useApi) {
      this.api.updateComplaint(id, { status }).subscribe({
        next: (nova) => this._complaints.update((l) => l.map((c) => (c.id === id ? nova : c))),
        error: (e) => {
          console.error('[DPVA] Falha a atualizar queixa:', e);
          this.toast.error('Falha ao mudar o estado da queixa.');
          if (antes) this._complaints.update((l) => l.map((c) => (c.id === id ? antes : c)));
        }
      });
    }
    this.audit.record('Atualizou', 'Queixa', antes ? `${antes.subject} → ${status}` : id);
  }

  /** Elimina uma queixa (só permitido quando está Resolvida). */
  deleteComplaint(id: string): void {
    const removed = this._complaints().find((c) => c.id === id);
    this._complaints.update((l) => l.filter((c) => c.id !== id));
    if (this.useApi) {
      this.api.deleteComplaint(id).subscribe({
        next: () => this.toast.success('Queixa eliminada.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar queixa:', e); this.toast.error('Falha ao eliminar a queixa.'); }
      });
    } else { this.toast.success('Queixa eliminada.'); }
    if (removed) this.audit.record('Eliminou', 'Queixa', removed.subject);
  }

  // ---- Veículos apreendidos ------------------------------------------
  addImpound(v: Omit<ImpoundedVehicle, 'id'>): ImpoundedVehicle {
    const temp: ImpoundedVehicle = { ...v, id: 'i-' + Math.random().toString(36).slice(2, 8) };
    if (this.useApi) {
      this.api.createImpound(v).subscribe({
        next: (created) => {
          this._impounds.update((l) => [created, ...l]);
          // A apreensão inscreve a matrícula no registo automóvel (e atribui o
          // dono, se o carro não tinha nenhum). Sem recarregar, a aba Veículos
          // ficava desatualizada e uma tentativa de registo manual do mesmo
          // carro falhava com "matrícula já existe".
          this.loadCivilianVehicles();
        },
        error: (e) => console.error('[DPVA] Falha a registar apreensão:', e)
      });
    } else {
      this._impounds.update((l) => [temp, ...l]);
    }
    this.audit.record('Criou', 'Apreensão', `${v.make} ${v.model} (${v.plate})`);
    return temp;
  }

  deleteImpound(id: string): void {
    const removed = this._impounds().find((v) => v.id === id);
    this._impounds.update((l) => l.filter((v) => v.id !== id));
    if (this.useApi) {
      this.api.deleteImpound(id).subscribe({
        error: (e) => console.error('[DPVA] Falha a eliminar apreensão:', e)
      });
    }
    this.audit.record('Eliminou', 'Apreensão', removed ? removed.plate : id);
  }

  // ---- Marcações de levantamento -------------------------------------
  appointmentForImpound(impoundId: string): Appointment | undefined {
    return this._appointments().find((a) => a.impoundId === impoundId && a.status !== 'Rejeitada' && a.status !== 'Concluída');
  }

  addAppointment(a: Omit<Appointment, 'id' | 'status' | 'messages' | 'createdAt'>): Appointment {
    const appt: Appointment = {
      ...a, id: 'a-' + Math.random().toString(36).slice(2, 8),
      status: 'Pendente', messages: [], createdAt: new Date().toISOString()
    };
    if (this.useApi) {
      this.api.createAppointment(a).subscribe({
        next: (created) => this._appointments.update((l) => [created, ...l]),
        error: (e) => console.error('[DPVA] Falha a criar marcação:', e)
      });
    } else {
      this._appointments.update((l) => [appt, ...l]);
    }
    return appt;
  }

  setAppointmentStatus(id: string, status: AppointmentStatus): void {
    const ap = this._appointments().find((a) => a.id === id);
    this._appointments.update((l) => l.map((a) => (a.id === id ? { ...a, status } : a)));
    if (this.useApi) {
      this.api.updateAppointmentStatus(id, status).subscribe({
        // A resposta traz o agente que ficou com a marcação.
        next: (nova) => this.trocaMarcacao(nova),
        error: (e) => { console.error('[DPVA] Falha a atualizar marcação:', e); this.toast.error('Falha ao atualizar a marcação.'); }
      });
    }
    this.audit.record('Atualizou', 'Marcação', ap ? `${ap.plate} → ${status}` : id);
  }

  /** O agente sugere outra hora ao cidadão. */
  counterAppointment(id: string, counterAt: string, note?: string): void {
    if (!this.useApi) return;
    this.api.counterAppointment(id, counterAt, note).subscribe({
      next: (nova) => { this.trocaMarcacao(nova); this.toast.success('Hora sugerida ao cidadão.'); },
      error: (e) => { console.error('[DPVA] Falha a sugerir hora:', e); this.toast.error('Falha ao sugerir a hora.'); }
    });
  }

  /** O cidadão aceita ou recusa a hora sugerida pelo agente. */
  answerAppointment(id: string, accept: boolean): void {
    if (!this.useApi) return;
    this.api.answerAppointment(id, accept).subscribe({
      next: (nova) => {
        this.trocaMarcacao(nova);
        this.toast.success(accept ? 'Hora aceite — marcação confirmada.' : 'Hora recusada.');
      },
      error: (e) => { console.error('[DPVA] Falha a responder:', e); this.toast.error('Falha ao responder.'); }
    });
  }

  /** Envia uma mensagem na conversa da marcação: texto, imagem, ou as duas. */
  messageAppointment(id: string, body?: string, imageUrl?: string): void {
    if (!this.useApi) return;
    this.api.messageAppointment(id, body, imageUrl).subscribe({
      next: (nova) => this.trocaMarcacao(nova),
      error: (e) => { console.error('[DPVA] Falha a enviar mensagem:', e); this.toast.error('Falha ao enviar a mensagem.'); }
    });
  }

  /** Recarrega uma marcação — usado enquanto a conversa está aberta. */
  refreshAppointment(id: string): void {
    if (!this.useApi) return;
    this.api.getAppointments().subscribe({
      next: (l) => {
        const nova = l.find((a) => a.id === id);
        if (nova) this.trocaMarcacao(nova);
      },
      error: () => { /* a conversa recarrega à próxima; não vale um aviso */ }
    });
  }

  private trocaMarcacao(nova: Appointment): void {
    this._appointments.update((l) => l.map((a) => (a.id === nova.id ? nova : a)));
  }

  // ---- Pedidos de reposição de password -------------------------------
  loadResetRequests(): void {
    if (!this.useApi) return;
    this.api.getResetRequests().subscribe({
      next: (l) => this._resetRequests.set(l),
      error: (e) => console.error('[DPVA] Falha a carregar pedidos de password:', e)
    });
  }

  /** Pedido feito por um agente que perdeu a password (público). */
  requestPasswordReset(username: string): { ok: boolean; error?: string } {
    const officer = this._officers().find((o) => o.username.toLowerCase() === username.trim().toLowerCase());
    if (!this.useApi && !officer) return { ok: false, error: 'Utilizador não encontrado.' };
    if (this.useApi) {
      this.api.createResetRequest(username.trim()).subscribe({
        next: (r) => this._resetRequests.update((l) => [this.mapReset(r), ...l]),
        error: (e) => console.error('[DPVA] Falha a pedir reposição:', e)
      });
    } else {
      const req: PasswordResetRequest = {
        id: 'pr-' + Math.random().toString(36).slice(2, 8),
        username: username.trim(), officerName: officer?.name ?? username.trim(),
        status: 'Pendente', createdAt: new Date().toISOString()
      };
      this._resetRequests.update((l) => [req, ...l]);
    }
    return { ok: true };
  }

  /** Chefia aprova/rejeita; ao aprovar define uma nova password temporária. */
  handlePasswordReset(id: string, status: ResetStatus, handledBy: string, newPassword?: string): void {
    this._resetRequests.update((l) => l.map((r) => (r.id === id ? { ...r, status, handledBy } : r)));
    const req = this._resetRequests().find((r) => r.id === id);
    if (this.useApi) {
      this.api.updateResetRequest(id, status, newPassword).subscribe({
        error: (e) => console.error('[DPVA] Falha a tratar pedido:', e)
      });
    } else if (status === 'Aprovado' && req && newPassword) {
      // Mock: aplica a password temporária e força mudança no próximo login.
      const off = this._officers().find((o) => o.username === req.username);
      if (off) this.updateOfficer(off.id, { password: newPassword, mustChangePassword: true });
    }
    this.audit.record(status === 'Aprovado' ? 'Aprovou' : 'Rejeitou', 'Reposição de Password', req ? req.officerName : id);
  }

  private mapReset(r: any): PasswordResetRequest {
    return {
      id: String(r.id), username: r.username, officerName: r.officer_name ?? r.username,
      status: r.status ?? 'Pendente', handledBy: r.handled_by ?? undefined, createdAt: r.created_at ?? undefined
    };
  }

  // ---- Advogados / Procuradores -------------------------------------
  findLegalByBar(bar: string): LegalProfessional | undefined {
    return this._legals().find((l) => l.barNumber.trim().toLowerCase() === bar.trim().toLowerCase());
  }

  addLegal(l: Omit<LegalProfessional, 'id' | 'status'>): LegalProfessional {
    const legal: LegalProfessional = { ...l, id: 'j-' + Math.random().toString(36).slice(2, 8), status: 'Pendente' };
    if (this.useApi) {
      this.api.createLegal(l).subscribe({
        next: (created) => this._legals.update((x) => [created, ...x]),
        error: (e) => console.error('[DPVA] Falha a registar profissional jurídico:', e)
      });
    } else {
      this._legals.update((x) => [legal, ...x]);
    }
    return legal;
  }

  /** Muda o cargo de um membro do DOJ — uma nomeação, não uma validação. */
  setLegalRole(id: string, type: LegalType, reviewedBy: string): void {
    const antes = this._legals().find((l) => l.id === id);
    this._legals.update((x) => x.map((l) => (l.id === id ? { ...l, type } : l)));
    if (this.useApi) {
      this.api.updateLegalRole(id, type, reviewedBy).subscribe({
        next: () => this.toast.success(`${antes?.fullName ?? 'Membro'}: cargo alterado para ${type}.`),
        error: (e) => {
          console.error('[DPVA] Falha a mudar o cargo:', e);
          this.toast.error('Falha ao mudar o cargo.');
          if (antes) this._legals.update((x) => x.map((l) => (l.id === id ? antes : l)));
        }
      });
    }
    this.audit.record('Atualizou', 'Membro do DOJ', antes ? `${antes.fullName}: ${antes.type} → ${type}` : id);
  }

  setLegalStatus(id: string, status: LegalStatus, reviewedBy: string): void {
    this._legals.update((x) => x.map((l) => (l.id === id ? { ...l, status, reviewedBy } : l)));
    const l = this._legals().find((l) => l.id === id);
    if (this.useApi) {
      this.api.updateLegalStatus(id, status, reviewedBy).subscribe({
        error: (e) => console.error('[DPVA] Falha a atualizar profissional jurídico:', e)
      });
    }
    this.audit.record('Atualizou', 'Advogado/Procurador', l ? `${l.fullName} → ${status}` : id);
  }

  /**
   * Repõe a password de um agente.
   *
   * O caminho normal é o agente pedir e a chefia aprovar; isto serve para
   * quando ele perdeu o acesso e não consegue sequer fazer o pedido.
   */
  resetOfficerPassword(id: string): void {
    const o = this._officers().find((x) => x.id === id);
    this._officers.update((l) => l.map((x) => (x.id === id ? { ...x, mustChangePassword: true } : x)));
    if (!this.useApi) { this.toast.success('Password reposta.'); return; }
    this.api.resetOfficerPassword(id).subscribe({
      next: () => {
        this.toast.success(`Password de ${o?.name ?? 'agente'} reposta para "dpva123".`);
        this.audit.record('Repôs password', 'Agente', o ? `${o.rank} ${o.name}` : id);
      },
      error: (e) => { console.error('[DPVA] Falha a repor password:', e); this.toast.error('Falha ao repor a password.'); }
    });
  }

  resetLegalPassword(id: string): void {
    const l = this._legals().find((x) => x.id === id);
    if (this.useApi) {
      this.api.resetLegalPassword(id).subscribe({
        next: () => this.toast.success('Password reposta para "dpva123".'),
        error: (e) => { console.error('[DPVA] Falha a repor password jurídica:', e); this.toast.error('Falha ao repor a password.'); }
      });
    } else {
      this._legals.update((x) => x.map((p) => (p.id === id ? { ...p, password: 'dpva123', mustChangePassword: true } : p)));
      this.toast.success('Password reposta para "dpva123".');
    }
    this.audit.record('Atualizou', 'Password Jurídica', l ? l.fullName : id);
  }

  // ---- Pedidos de apoio jurídico ------------------------------------
  /** Requisita apoio jurídico. Devolve o pedido criado pelo servidor. */
  addLegalRequest(r: Partial<LegalRequest>): Observable<LegalRequest> {
    return this.api.createLegalRequest(r).pipe(
      tap((novo) => {
        this._legalRequests.update((x) => [novo, ...x]);
        this.audit.record('Criou', 'Pedido Jurídico', `${novo.typeNeeded} — ${novo.subject}`);
        this.toast.success(`Pedido ${novo.reference ?? ''} enviado ao foro.`);
      })
    );
  }

  /** Corrige um pedido já submetido. */
  editLegalRequest(id: string, r: Partial<LegalRequest>): Observable<LegalRequest> {
    return this.api.editLegalRequest(id, r).pipe(
      tap((novo) => {
        this._legalRequests.update((x) => x.map((p) => (p.id === id ? novo : p)));
        this.toast.success('Pedido atualizado.');
      })
    );
  }

  /** Mensagem na conversa do pedido. */
  mensagemJuridico(id: string, body?: string, imageUrl?: string): void {
    if (!this.useApi) return;
    this.api.messageLegalRequest(id, body, imageUrl).subscribe({
      next: (novo) => this._legalRequests.update((x) => x.map((p) => (p.id === id ? novo : p))),
      error: (e) => { console.error('[DPVA] Falha a enviar mensagem:', e); this.toast.error('Falha ao enviar a mensagem.'); }
    });
  }

  apagarPedidoJuridico(id: string): void {
    const antes = this._legalRequests();
    this._legalRequests.update((x) => x.filter((p) => p.id !== id));
    if (!this.useApi) return;
    this.api.deleteLegalRequest(id).subscribe({
      next: () => this.toast.success('Pedido eliminado.'),
      error: (e) => { console.error('[DPVA] Falha a apagar pedido:', e); this.toast.error('Falha ao eliminar o pedido.'); this._legalRequests.set(antes); }
    });
  }

  /** Relê os pedidos — o foro responde enquanto a conversa está aberta. */
  refreshJuridico(): void {
    if (!this.useApi) return;
    this.api.getLegalRequests().subscribe({
      next: (l) => this._legalRequests.set(l),
      error: () => { /* tenta à próxima */ }
    });
  }

  setLegalRequestStatus(id: string, status: LegalRequestStatus, handledBy?: string): void {
    this._legalRequests.update((x) => x.map((r) => (r.id === id ? { ...r, status, handledBy: handledBy ?? r.handledBy } : r)));
    if (this.useApi) {
      this.api.updateLegalRequest(id, status, handledBy).subscribe({
        error: (e) => console.error('[DPVA] Falha a atualizar pedido jurídico:', e)
      });
    }
  }

  // ---- Relatórios de patrulha ----------------------------------------
  loadPatrolReports(): void {
    if (!this.useApi) return;
    this.api.getPatrolReports().subscribe({
      next: (l) => this._patrolReports.set(l),
      error: (e) => console.error('[DPVA] Falha a carregar relatórios de patrulha:', e)
    });
  }

  /** Edita um relatório de patrulha. A API só deixa passar o autor. */
  updatePatrolReport(id: string, r: Omit<PatrolReport, 'id' | 'createdAt'>): void {
    this._patrolReports.update((l) => l.map((p) => (p.id === id ? { ...p, ...r } : p)));
    if (!this.useApi) { this.toast.success('Relatório atualizado.'); return; }
    this.api.updatePatrolReport(id, r).subscribe({
      next: (upd) => {
        this._patrolReports.update((l) => l.map((p) => (p.id === upd.id ? upd : p)));
        this.audit.record('Atualizou', 'Relatório de Patrulha', upd.officerName);
        this.toast.success('Relatório atualizado.');
      },
      error: (e) => {
        console.error('[DPVA] Falha a atualizar relatório de patrulha:', e);
        this.toast.error(e?.status === 403 ? 'Só o agente que criou o relatório o pode editar.' : 'Falha ao atualizar o relatório.');
        this.loadPatrolReports();
      }
    });
  }

  addPatrolReport(r: Omit<PatrolReport, 'id' | 'createdAt'>): PatrolReport {
    const rep: PatrolReport = { ...r, id: 'pp-' + Math.random().toString(36).slice(2, 8), createdAt: new Date().toISOString() };
    if (this.useApi) {
      this.api.createPatrolReport(r).subscribe({
        next: (created) => this._patrolReports.update((l) => [created, ...l]),
        error: (e) => console.error('[DPVA] Falha a submeter relatório de patrulha:', e)
      });
    } else {
      this._patrolReports.update((l) => [rep, ...l]);
    }
    this.audit.record('Criou', 'Relatório de Patrulha', r.officerName);
    this.toast.success('Relatório de patrulha submetido.');
    return rep;
  }

  deletePatrolReport(id: string): void {
    const removed = this._patrolReports().find((r) => r.id === id);
    this._patrolReports.update((l) => l.filter((r) => r.id !== id));
    if (this.useApi) {
      this.api.deletePatrolReport(id).subscribe({
        next: () => this.toast.success('Relatório de patrulha eliminado.'),
        error: (e) => { console.error('[DPVA] Falha a eliminar relatório de patrulha:', e); this.toast.error('Falha ao eliminar o relatório.'); }
      });
    } else {
      this.toast.success('Relatório de patrulha eliminado.');
    }
    this.audit.record('Eliminou', 'Relatório de Patrulha', removed ? removed.officerName : id);
  }
}
