import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  Officer, Vehicle, PenalArticle, AlertState, AlertLevel, TrainingReport,
  Civilian, CivilianStatus, Complaint, ComplaintStatus, ImpoundedVehicle,
  Appointment, AppointmentStatus, AuditLog, PasswordResetRequest, ResetStatus,
  LegalProfessional, LegalStatus, LegalType, LegalRequest, LegalRequestStatus, PatrolReport, AgentAsset, NewsPost,
  AuditFilters, AuditPage, RecruitmentApplication, TrainingEvent, Unit, Certificate, ExamRequest, MopSection, UniformEntry, CommCode, AbsenceRequest, AbsenceStatus, CivilianVehicle, CivilianImpact, Bodycam, AppNotification, NewsStatus, CoercionMeasure, PromotionProposal, Warrant, ChatMessage, CivilianMeeting, EventRequest, MopDoc
} from '../models/models';

/**
 * Cliente HTTP tipado para a API Laravel do DPVA.
 * Faz o mapeamento entre a API (snake_case) e os modelos do frontend (camelCase).
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  // ---------- Mapeamento ----------
  private officerToModel = (a: any): Officer => ({
    id: String(a.id),
    uid: a.uid ?? undefined,
    name: a.name, rank: a.rank, badge: a.badge, division: a.division,
    units: Array.isArray(a.units) ? a.units : (a.units ? JSON.parse(a.units) : undefined),
    status: a.status,
    photo: a.photo ?? '#1c3160', photoUrl: a.photo_url ?? undefined,
    bio: a.bio ?? '', joined: (a.joined ?? '').toString().slice(0, 10),
    role: a.role, username: a.username, email: a.email ?? undefined, password: a.password ?? '',
    isFTO: !!a.is_fto, isPR: !!a.is_pr, isProvisional: !!a.is_provisional,
    unitRoles: a.unit_roles ?? undefined,
    mustChangePassword: !!a.must_change_password,
    discordId: a.discord_id ?? undefined
  });
  setMyDiscordId(discordId: string): Observable<Officer> {
    return this.http.post<any>(`${this.base}/me/discord-id`, { discord_id: discordId || null }).pipe(map(this.officerToModel));
  }
  /** URL de autorização do Discord para um profissional do foro. */
  getLegalDiscordLinkUrl(): Observable<{ url: string }> {
    return this.http.get<{ url: string }>(`${this.base}/legal/me/discord/link`);
  }
  getDiscordLinkUrl(): Observable<{ url: string }> {
    return this.http.get<{ url: string }>(`${this.base}/me/discord/link`);
  }

  // SSO: pede ao backend um link de entrada automática no Portal Forense.
  forenseHandoff(): Observable<{ redirect: string }> {
    return this.http.post<{ redirect: string }>(`${this.base}/forense/handoff`, {});
  }

  private officerToApi = (o: Partial<Officer>): any => ({
    name: o.name, rank: o.rank, badge: o.badge, division: o.division,
    units: o.units ?? (o.division ? [o.division] : []),
    status: o.status,
    photo: o.photo ?? '#1c3160', photo_url: o.photoUrl ?? null,
    bio: o.bio ?? '', joined: o.joined ?? null,
    role: o.role ?? 'agent', username: o.username, email: o.email ?? null, password: o.password,
    is_fto: o.isFTO ?? false, is_pr: o.isPR ?? false, is_provisional: o.isProvisional ?? false,
    unit_roles: o.unitRoles ?? null,
    must_change_password: o.mustChangePassword ?? false,
    discord_id: o.discordId ?? null
  });

  private vehicleToModel = (v: any): Vehicle => ({
    id: String(v.id), name: v.name, unit: v.unit, minRank: v.min_rank ?? undefined,
    category: v.category, photoUrl: v.photo_url ?? undefined,
    topSpeed: Number(v.top_speed), operation: v.operation, crew: Number(v.crew),
    description: v.description ?? '', accent: v.accent ?? '#3b82f6'
  });

  private vehicleToApi = (v: Partial<Vehicle>): any => ({
    name: v.name, unit: v.unit, min_rank: v.minRank ?? null,
    category: v.category, photo_url: v.photoUrl ?? null, top_speed: v.topSpeed,
    operation: v.operation, crew: v.crew, description: v.description ?? '', accent: v.accent ?? '#3b82f6'
  });

  private penalToModel = (p: any): PenalArticle => ({
    id: p.id != null ? String(p.id) : undefined,
    articleNo: p.article_no != null ? Number(p.article_no) : undefined,
    code: p.code, title: p.title, body: p.body ?? undefined,
    category: p.category, severity: p.severity, fine: Number(p.fine), jail: Number(p.jail)
  });
  getPenalArticles(): Observable<PenalArticle[]> {
    return this.http.get<any[]>(`${this.base}/penal-articles`).pipe(map((l) => l.map(this.penalToModel)));
  }
  createPenalArticle(a: Partial<PenalArticle>): Observable<PenalArticle> {
    return this.http.post<any>(`${this.base}/penal-articles`, this.penalToApi(a)).pipe(map(this.penalToModel));
  }
  updatePenalArticle(id: number | string, a: Partial<PenalArticle>): Observable<PenalArticle> {
    return this.http.put<any>(`${this.base}/penal-articles/${id}`, this.penalToApi(a)).pipe(map(this.penalToModel));
  }
  deletePenalArticle(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/penal-articles/${id}`);
  }
  private penalToApi = (a: Partial<PenalArticle>): any => ({
    article_no: a.articleNo ?? null,
    code: a.code, title: a.title, body: a.body ?? null, category: a.category, severity: a.severity, fine: a.fine ?? 0, jail: a.jail ?? 0
  });

  // ---------- Manual de Operações (MOP) ----------
  private mopToModel = (s: any): MopSection => ({
    id: String(s.id), position: s.position != null ? Number(s.position) : undefined, title: s.title, body: s.body ?? ''
  });
  getMopSections(): Observable<MopSection[]> {
    return this.http.get<any[]>(`${this.base}/mop-sections`).pipe(map((l) => l.map(this.mopToModel)));
  }
  createMopSection(s: Partial<MopSection>): Observable<MopSection> {
    return this.http.post<any>(`${this.base}/mop-sections`, { position: s.position ?? 0, title: s.title, body: s.body ?? null }).pipe(map(this.mopToModel));
  }
  updateMopSection(id: number | string, s: Partial<MopSection>): Observable<MopSection> {
    return this.http.put<any>(`${this.base}/mop-sections/${id}`, { position: s.position, title: s.title, body: s.body ?? null }).pipe(map(this.mopToModel));
  }
  deleteMopSection(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/mop-sections/${id}`);
  }

  // ---------- Fardamento ----------
  private uniformToModel = (u: any): UniformEntry => {
    const targets = Array.isArray(u.targets) ? u.targets : (u.targets ? JSON.parse(u.targets) : []);
    const items = Array.isArray(u.items) ? u.items : (u.items ? JSON.parse(u.items) : []);
    return {
      id: String(u.id), position: u.position != null ? Number(u.position) : undefined,
      title: u.title ?? u.label ?? '', targets, notes: u.notes ?? '', imageUrl: u.image_url ?? undefined,
      items: (items ?? []).map((it: any) => ({
        category: it.category ?? '', maleModel: it.maleModel ?? '', maleTexture: it.maleTexture ?? '',
        femaleModel: it.femaleModel ?? '', femaleTexture: it.femaleTexture ?? ''
      }))
    };
  };
  private uniformToApi = (u: Partial<UniformEntry>): any => ({
    position: u.position ?? 0, title: u.title, targets: u.targets ?? [], notes: u.notes ?? null,
    image_url: u.imageUrl ?? null, items: u.items ?? []
  });
  getUniformEntries(): Observable<UniformEntry[]> {
    return this.http.get<any[]>(`${this.base}/uniform-entries`).pipe(map((l) => l.map(this.uniformToModel)));
  }
  createUniformEntry(u: Partial<UniformEntry>): Observable<UniformEntry> {
    return this.http.post<any>(`${this.base}/uniform-entries`, this.uniformToApi(u)).pipe(map(this.uniformToModel));
  }
  updateUniformEntry(id: number | string, u: Partial<UniformEntry>): Observable<UniformEntry> {
    return this.http.put<any>(`${this.base}/uniform-entries/${id}`, this.uniformToApi(u)).pipe(map(this.uniformToModel));
  }
  deleteUniformEntry(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/uniform-entries/${id}`);
  }

  // ---------- Códigos de comunicação ----------
  private codeToModel = (c: any): CommCode => ({
    id: String(c.id), position: c.position != null ? Number(c.position) : undefined,
    category: c.category, code: c.code, meaning: c.meaning
  });
  getCommCodes(): Observable<CommCode[]> {
    return this.http.get<any[]>(`${this.base}/comm-codes`).pipe(map((l) => l.map(this.codeToModel)));
  }
  createCommCode(c: Partial<CommCode>): Observable<CommCode> {
    return this.http.post<any>(`${this.base}/comm-codes`, { position: c.position ?? 0, category: c.category, code: c.code, meaning: c.meaning }).pipe(map(this.codeToModel));
  }
  updateCommCode(id: number | string, c: Partial<CommCode>): Observable<CommCode> {
    return this.http.put<any>(`${this.base}/comm-codes/${id}`, { position: c.position, category: c.category, code: c.code, meaning: c.meaning }).pipe(map(this.codeToModel));
  }
  deleteCommCode(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/comm-codes/${id}`);
  }

  private alertToModel = (a: any): AlertState => ({
    level: a.level, message: a.message ?? '',
    updatedBy: a.updated_by ?? '', updatedAt: a.updated_at ?? a.created_at ?? new Date().toISOString()
  });

  private reportToModel = (r: any): TrainingReport => ({
    id: String(r.id), traineeId: String(r.trainee_id), traineeName: r.trainee_name,
    ftoId: String(r.fto_id), ftoName: r.fto_name, date: r.date, patrol: r.patrol,
    scores: r.scores, summary: r.summary ?? '', strengths: r.strengths ?? '', improvements: r.improvements ?? '',
    recommendation: r.recommendation, archivedAt: r.archived_at ?? undefined
  });

  private reportToApi = (r: Partial<TrainingReport>): any => ({
    trainee_id: Number(r.traineeId), trainee_name: r.traineeName,
    fto_id: Number(r.ftoId), fto_name: r.ftoName, patrol: r.patrol, date: r.date,
    scores: r.scores, summary: r.summary ?? '', strengths: r.strengths ?? '', improvements: r.improvements ?? '',
    recommendation: r.recommendation
  });

  private civilianToModel = (c: any): Civilian => ({
    id: String(c.id), fullName: c.full_name, nss: c.nss, status: c.status,
    reviewedBy: c.reviewed_by ?? undefined,
    registeredBy: c.registered_by != null ? String(c.registered_by) : undefined,
    mustChangePassword: !!c.must_change_password,
    createdAt: c.created_at ?? undefined,
    birthDate: (c.birth_date ?? '').toString().slice(0, 10) || undefined,
    phone: c.phone ?? undefined,
    photoUrl: c.photo_url ?? undefined
  });

  // ---------- Registo automóvel civil ----------
  private civilianVehicleToModel = (v: any): CivilianVehicle => ({
    id: String(v.id), plate: v.plate,
    kind: v.kind ?? 'Carro', noPlate: !!v.no_plate,
    make: v.make ?? undefined, model: v.model ?? undefined, color: v.color ?? undefined,
    ownerId: v.owner_id != null ? String(v.owner_id) : undefined,
    notes: v.notes ?? undefined,
    impoundCount: Number(v.impound_count ?? v.impounds_count ?? 0),
    ownerName: v.owner?.full_name ?? undefined,
    ownerNss: v.owner?.nss ?? undefined,
    impounds: Array.isArray(v.impounds) ? v.impounds.map(this.impoundToModel) : undefined
  });

  // ---------- Notificações ----------
  private notificationToModel = (n: any): AppNotification => ({
    id: String(n.id), kind: n.kind, title: n.title,
    body: n.body ?? undefined, link: n.link ?? undefined,
    readAt: n.read_at ?? undefined, createdAt: n.created_at ?? undefined
  });

  getNotifications(): Observable<{ items: AppNotification[]; unread: number }> {
    return this.http.get<any>(`${this.base}/notifications`).pipe(
      map((r) => ({ items: (r.items ?? []).map(this.notificationToModel), unread: Number(r.unread ?? 0) }))
    );
  }
  markNotificationRead(id: string): Observable<void> {
    return this.http.post<void>(`${this.base}/notifications/${id}/read`, {});
  }
  markAllNotificationsRead(): Observable<void> {
    return this.http.post<void>(`${this.base}/notifications/read-all`, {});
  }
  deleteNotification(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/notifications/${id}`);
  }
  clearNotifications(): Observable<void> {
    return this.http.delete<void>(`${this.base}/notifications/clear`);
  }

  // ---------- Bodycams ----------
  private bodycamToModel = (b: any): Bodycam => ({
    id: String(b.id),
    officerId: b.officer_id != null ? String(b.officer_id) : undefined,
    officerName: b.officer_name,
    kind: b.kind ?? 'Incidente/Relatório',
    title: b.title ?? undefined,
    url: b.url ?? undefined,
    fileUrl: b.file_url ?? undefined,
    fileName: b.file_name ?? undefined,
    fileSize: b.file_size != null ? Number(b.file_size) : undefined,
    mime: b.mime ?? undefined,
    hasIncident: !!b.has_incident,
    incidentNote: b.incident_note ?? undefined,
    createdAt: b.created_at ?? undefined
  });

  getBodycams(): Observable<Bodycam[]> {
    return this.http.get<any[]>(`${this.base}/bodycams`).pipe(map((l) => l.map(this.bodycamToModel)));
  }
  createBodycam(b: { kind: string; title?: string; url?: string; fileUrl?: string; fileName?: string; fileSize?: number; mime?: string; hasIncident: boolean; incidentNote?: string }): Observable<Bodycam> {
    return this.http.post<any>(`${this.base}/bodycams`, {
      kind: b.kind, title: b.title ?? null,
      url: b.url ?? null,
      file_url: b.fileUrl ?? null, file_name: b.fileName ?? null,
      file_size: b.fileSize ?? null, mime: b.mime ?? null,
      has_incident: b.hasIncident, incident_note: b.incidentNote ?? null
    }).pipe(map(this.bodycamToModel));
  }

  /** Corrige uma gravação já submetida. */
  updateBodycam(id: string, b: { kind: string; title?: string; url?: string; fileUrl?: string; fileName?: string; fileSize?: number; mime?: string; hasIncident: boolean; incidentNote?: string }): Observable<Bodycam> {
    return this.http.put<any>(`${this.base}/bodycams/${id}`, {
      kind: b.kind, title: b.title ?? null,
      url: b.url ?? null,
      file_url: b.fileUrl ?? null, file_name: b.fileName ?? null,
      file_size: b.fileSize ?? null, mime: b.mime ?? null,
      has_incident: b.hasIncident, incident_note: b.incidentNote ?? null
    }).pipe(map(this.bodycamToModel));
  }

  /** Envia o vídeo da bodycam e devolve o URL e os metadados do ficheiro. */
  uploadBodycamVideo(file: File): Observable<{ url: string; name: string; size: number; mime: string }> {
    const fd = new FormData();
    fd.append('video', file);
    return this.http.post<any>(`${this.base}/uploads/bodycam-video`, fd);
  }
  deleteBodycam(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/bodycams/${id}`);
  }

  // ---- Validação presencial por código -----------------------------------
  /** O cidadão gera o código que vai ditar ao agente. */
  emitirCodigoValidacao(): Observable<{ code: string; expiresAt: string }> {
    return this.http.post<any>(`${this.base}/civilian/validation-code`, {}).pipe(
      map((r) => ({ code: r.code, expiresAt: r.expires_at }))
    );
  }

  /** Estado da validação do cidadão em sessão — usado para acompanhar sem F5. */
  estadoValidacao(): Observable<{ status: string; civilian: Civilian; active: boolean; expiresAt?: string }> {
    return this.http.get<any>(`${this.base}/civilian/validation-code`).pipe(
      map((r) => ({
        status: r.status,
        civilian: this.civilianToModel(r.civilian),
        active: !!r.active,
        expiresAt: r.expires_at ?? undefined
      }))
    );
  }

  /** O agente valida o cidadão com o código ditado. */
  validarCivilPorCodigo(id: string, code: string): Observable<Civilian> {
    return this.http.post<any>(`${this.base}/civilians/${id}/validate-code`, {
      code, no_supervision: true
    }).pipe(map(this.civilianToModel));
  }

  /** Ficha de um civil — serve para acompanhar a validação sem recarregar. */
  getCivilian(id: string): Observable<Civilian> {
    return this.http.get<any>(`${this.base}/civilians/${id}`).pipe(map(this.civilianToModel));
  }

  /** Contagem do que fica afetado ao apagar um civil. */
  civilianRelated(id: string): Observable<CivilianImpact> {
    return this.http.get<CivilianImpact>(`${this.base}/civilians/${id}/related`);
  }
  deleteCivilian(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/civilians/${id}`);
  }

  getCivilianVehicles(ownerId?: string): Observable<CivilianVehicle[]> {
    const q = ownerId ? `?owner_id=${encodeURIComponent(ownerId)}` : '';
    return this.http.get<any[]>(`${this.base}/civilian-vehicles${q}`).pipe(map((l) => l.map(this.civilianVehicleToModel)));
  }
  getCivilianVehicle(id: string): Observable<CivilianVehicle> {
    return this.http.get<any>(`${this.base}/civilian-vehicles/${id}`).pipe(map(this.civilianVehicleToModel));
  }
  createCivilianVehicle(v: Partial<CivilianVehicle>): Observable<CivilianVehicle> {
    return this.http.post<any>(`${this.base}/civilian-vehicles`, this.civilianVehicleToApi(v)).pipe(map(this.civilianVehicleToModel));
  }
  updateCivilianVehicle(id: string, v: Partial<CivilianVehicle>): Observable<CivilianVehicle> {
    return this.http.put<any>(`${this.base}/civilian-vehicles/${id}`, this.civilianVehicleToApi(v)).pipe(map(this.civilianVehicleToModel));
  }
  deleteCivilianVehicle(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/civilian-vehicles/${id}`);
  }

  /** Os veículos do próprio cidadão. */
  getMyVehicles(): Observable<CivilianVehicle[]> {
    return this.http.get<any[]>(`${this.base}/civilian/vehicles`).pipe(map((l) => l.map(this.civilianVehicleToModel)));
  }
  registerMyVehicle(v: Partial<CivilianVehicle>): Observable<CivilianVehicle> {
    return this.http.post<any>(`${this.base}/civilian/vehicles`, this.civilianVehicleToApi(v))
      .pipe(map(this.civilianVehicleToModel));
  }

  /** O cidadão atualiza a sua própria ficha. */
  updateMyProfile(p: { birthDate?: string; phone?: string; photoUrl?: string }): Observable<Civilian> {
    return this.http.put<any>(`${this.base}/civilian/me`, {
      birth_date: p.birthDate ?? null, phone: p.phone ?? null, photo_url: p.photoUrl ?? null,
    }).pipe(map(this.civilianToModel));
  }
  private civilianVehicleToApi(v: Partial<CivilianVehicle>): any {
    const b: any = {};
    if (v.plate !== undefined) b.plate = v.plate;
    if (v.kind !== undefined) b.kind = v.kind;
    if (v.noPlate !== undefined) b.no_plate = v.noPlate;
    if (v.make !== undefined) b.make = v.make || null;
    if (v.model !== undefined) b.model = v.model || null;
    if (v.color !== undefined) b.color = v.color || null;
    if (v.notes !== undefined) b.notes = v.notes || null;
    if (v.ownerId !== undefined) b.owner_id = v.ownerId ? Number(v.ownerId) : null;
    return b;
  }

  private complaintToModel = (c: any): Complaint => ({
    id: String(c.id), reference: c.reference ?? undefined,
    civilianId: c.civilian_id != null ? String(c.civilian_id) : undefined,
    civilianName: c.civilian_name, nss: c.nss, subject: c.subject,
    category: c.category ?? '', description: c.description ?? '', status: c.status,
    registeredBy: c.registered_by ?? undefined,
    codeExpiresAt: c.code_expires_at ?? undefined,
    codeIssuedBy: c.code_issued_by ?? undefined,
    codeUsedAt: c.code_used_at ?? undefined,
    response: c.response ?? undefined, respondedBy: c.responded_by ?? undefined,
    messages: (c.messages ?? []).map(this.chatToModel),
    createdAt: c.created_at ?? new Date().toISOString()
  });

  private impoundToModel = (v: any): ImpoundedVehicle => ({
    id: String(v.id), make: v.make, model: v.model, plate: v.plate, color: v.color,
    reason: v.reason, seats: Number(v.seats), officer: v.officer, impoundedAt: v.impounded_at,
    releaseAt: v.release_at,
    ownerId: v.owner_id != null ? String(v.owner_id) : undefined,
    ownerName: v.owner_name ?? undefined, ownerNss: v.owner_nss ?? undefined
  });

  // ---------- Agentes ----------
  getOfficers(): Observable<Officer[]> {
    return this.http.get<any[]>(`${this.base}/officers`).pipe(map((l) => l.map(this.officerToModel)));
  }

  /**
   * Um único pedido que devolve todas as coleções protegidas (arranque leve).
   * Com `only`, devolve só essas — é o que o tempo real usa para reler.
   */
  getBootstrap(only?: string[]): Observable<{
    officers: Officer[]; reports: TrainingReport[]; civilians: Civilian[]; complaints: Complaint[];
    impounds: ImpoundedVehicle[]; appointments: Appointment[]; legals: LegalProfessional[];
    legalRequests: LegalRequest[]; assets: AgentAsset[]; applications: RecruitmentApplication[];
    trainingEvents: TrainingEvent[]; mopSections: MopSection[]; uniformEntries: UniformEntry[];
    commCodes: CommCode[]; absences: AbsenceRequest[]; bodycams: Bodycam[];
    certificates: Certificate[]; examRequests: ExamRequest[]; civilianVehicles: CivilianVehicle[];
    coercionMeasures: CoercionMeasure[]; warrants: Warrant[];
    civilianMeetings: CivilianMeeting[]; eventRequests: EventRequest[];
  }> {
    const params: Record<string, string> = only?.length ? { only: only.join(',') } : {};
    return this.http.get<any>(`${this.base}/bootstrap`, { params }).pipe(map((b) => ({
      officers: (b.officers ?? []).map(this.officerToModel),
      reports: (b.reports ?? []).map(this.reportToModel),
      civilians: (b.civilians ?? []).map(this.civilianToModel),
      civilianVehicles: (b.civilianVehicles ?? []).map(this.civilianVehicleToModel),
      bodycams: (b.bodycams ?? []).map(this.bodycamToModel),
      complaints: (b.complaints ?? []).map(this.complaintToModel),
      impounds: (b.impounds ?? []).map(this.impoundToModel),
      appointments: (b.appointments ?? []).map(this.appointmentToModel),
      legals: (b.legals ?? []).map(this.legalToModel),
      legalRequests: (b.legalRequests ?? []).map(this.legalRequestToModel),
      assets: (b.assets ?? []).map(this.assetToModel),
      applications: (b.applications ?? []).map(this.appToModel),
      trainingEvents: (b.trainingEvents ?? []).map(this.trainingToModel),
      mopSections: (b.mopSections ?? []).map(this.mopToModel),
      uniformEntries: (b.uniformEntries ?? []).map(this.uniformToModel),
      commCodes: (b.commCodes ?? []).map(this.codeToModel),
      absences: (b.absences ?? []).map(this.absenceToModel),
      certificates: (b.certificates ?? []).map(this.certToModel),
      examRequests: (b.examRequests ?? []).map(this.examToModel),
      coercionMeasures: (b.coercionMeasures ?? []).map(this.coercionToModel),
      civilianMeetings: (b.civilianMeetings ?? []).map(this.meetingToModel),
      eventRequests: (b.eventRequests ?? []).map(this.eventRequestToModel),
      warrants: (b.warrants ?? []).map(this.warrantToModel),
    })));
  }
  /** Indicativo proposto para uma patente, com a gama e o que já está ocupado. */
  nextBadge(rank: string, officerId?: string): Observable<{ rank: string; range: string | null; badge: string | null; free: string[]; used: string[] }> {
    const params: Record<string, string> = { rank };
    if (officerId) params['officer_id'] = officerId;
    return this.http.get<any>(`${this.base}/officers-next-badge`, { params });
  }

  createOfficer(o: Partial<Officer>): Observable<Officer> {
    return this.http.post<any>(`${this.base}/officers`, this.officerToApi(o)).pipe(map(this.officerToModel));
  }
  updateOfficer(id: number | string, o: Partial<Officer>): Observable<Officer> {
    return this.http.put<any>(`${this.base}/officers/${id}`, this.officerToApi(o)).pipe(map(this.officerToModel));
  }
  deleteOfficer(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/officers/${id}`);
  }

  // ---------- Frota ----------
  getVehicles(): Observable<Vehicle[]> {
    return this.http.get<any[]>(`${this.base}/vehicles`).pipe(map((l) => l.map(this.vehicleToModel)));
  }
  createVehicle(v: Partial<Vehicle>): Observable<Vehicle> {
    return this.http.post<any>(`${this.base}/vehicles`, this.vehicleToApi(v)).pipe(map(this.vehicleToModel));
  }
  updateVehicle(id: number | string, v: Partial<Vehicle>): Observable<Vehicle> {
    return this.http.put<any>(`${this.base}/vehicles/${id}`, this.vehicleToApi(v)).pipe(map(this.vehicleToModel));
  }
  deleteVehicle(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/vehicles/${id}`);
  }

  // ---------- Código Penal ----------
  getPenalCode(): Observable<PenalArticle[]> {
    return this.http.get<any[]>(`${this.base}/penal-articles`).pipe(map((l) => l.map(this.penalToModel)));
  }

  // ---------- Nível de alerta ----------
  getAlert(): Observable<AlertState> {
    return this.http.get<any>(`${this.base}/alert`).pipe(map(this.alertToModel));
  }
  setAlert(level: AlertLevel, message: string, updatedBy: string): Observable<AlertState> {
    return this.http.put<any>(`${this.base}/alert`, { level, message, updated_by: updatedBy }).pipe(map(this.alertToModel));
  }

  // ---------- Recrutamento / Candidaturas ----------
  /** Conversa da candidatura: o comando fala por aqui, o candidato também. */
  messageApplication(id: string, body?: string, imageUrl?: string, comoCivil = false): Observable<RecruitmentApplication> {
    const url = comoCivil ? `${this.base}/civilian/recruitment/${id}/messages` : `${this.base}/recruitment/${id}/messages`;

    return this.http.post<any>(url, { body: body ?? null, image_url: imageUrl ?? null })
      .pipe(map(this.appToModel));
  }

  private appToModel = (a: any): RecruitmentApplication => ({
    id: String(a.id), civilianId: a.civilian_id != null ? String(a.civilian_id) : undefined,
    officerId: a.officer_id != null ? String(a.officer_id) : undefined,
    civilianName: a.civilian_name ?? '', fullName: a.full_name, nss: a.nss ?? '', age: Number(a.age ?? 0),
    phone: a.phone ?? undefined,
    discord: a.discord ?? '', education: a.education ?? '', presentation: a.presentation ?? undefined,
    motivations: a.motivations ?? '', objectives: a.objectives ?? undefined,
    experience: a.experience ?? '', other: a.other ?? undefined,
    psychFile: a.psych_file ?? undefined, docsFile: a.docs_file ?? undefined,
    // A lista leve (sem ficheiros) ou os documentos completos, quando se abre a candidatura.
    documents: Array.isArray(a.documents)
      ? a.documents.map((d: any, i: number) => ({ index: i, kind: d.kind ?? 'outros', name: d.name ?? undefined, data: d.data ?? undefined }))
      : (a.document_list ?? []).map((d: any) => ({ index: Number(d.index), kind: d.kind ?? 'outros', name: d.name ?? undefined })),
    events: (a.events ?? []).map((e: any) => ({
      id: String(e.id), status: e.status, kind: e.kind ?? 'estado', actor: e.actor ?? undefined,
      note: e.note ?? undefined, createdAt: e.created_at ?? undefined,
      revertedAt: e.reverted_at ?? undefined,
    })),
    messages: (a.messages ?? []).map(this.chatToModel),
    hasPsychFile: a.has_psych_file ?? (a.psych_file != null && a.psych_file !== ''),
    hasDocsFile: a.has_docs_file ?? (a.docs_file != null && a.docs_file !== ''),
    status: a.status ?? 'Nova', createdAt: a.created_at ?? new Date().toISOString()
  });
  private appToApi = (a: Partial<RecruitmentApplication>): any => ({
    civilian_id: a.civilianId ?? null, civilian_name: a.civilianName ?? null,
    full_name: a.fullName, nss: a.nss, age: a.age, phone: a.phone, discord: a.discord, education: a.education,
    presentation: a.presentation, motivations: a.motivations, objectives: a.objectives, other: a.other ?? null,
    documents: (a.documents ?? []).map((d) => ({ kind: d.kind, name: d.name ?? null, data: d.data }))
  });
  getApplications(): Observable<RecruitmentApplication[]> {
    return this.http.get<any[]>(`${this.base}/recruitment`).pipe(map((l) => l.map(this.appToModel)));
  }
  /** Candidatura completa (inclui os ficheiros base64) — carregada só quando necessário. */
  getApplication(id: number | string): Observable<RecruitmentApplication> {
    return this.http.get<any>(`${this.base}/recruitment/${id}`).pipe(map(this.appToModel));
  }
  submitApplication(a: Omit<RecruitmentApplication, 'id' | 'status' | 'createdAt'>): Observable<RecruitmentApplication> {
    return this.http.post<any>(`${this.base}/recruitment`, this.appToApi(a)).pipe(map(this.appToModel));
  }
  /** Faz a candidatura andar; o motivo segue nas decisões que o exigem. */
  moveApplication(id: string, status: string, note?: string): Observable<RecruitmentApplication> {
    return this.http.put<any>(`${this.base}/recruitment/${id}`, { status, note: note ?? null })
      .pipe(map(this.appToModel));
  }
  /** Anula o último passo da candidatura (decisão tomada por engano). */
  undoApplicationStep(id: string, note: string): Observable<RecruitmentApplication> {
    return this.http.post<any>(`${this.base}/recruitment/${id}/undo`, { note }).pipe(map(this.appToModel));
  }
  updateApplicationStatus(id: number | string, status: string): Observable<RecruitmentApplication> {
    return this.http.put<any>(`${this.base}/recruitment/${id}`, { status }).pipe(map(this.appToModel));
  }
  deleteApplication(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/recruitment/${id}`);
  }

  // ---------- Definições (settings) ----------
  getSettings(): Observable<Record<string, string>> {
    return this.http.get<Record<string, string>>(`${this.base}/settings`);
  }
  /** Abre ou fecha as candidaturas, com prazo de fecho automático. */
  setRecruitmentWindow(open: boolean, closesAt?: string): Observable<{ open: boolean; closes_at?: string }> {
    return this.http.put<any>(`${this.base}/recruitment-window`, { open, closes_at: closesAt ?? null });
  }
  setSetting(key: string, value: string): Observable<Record<string, string>> {
    return this.http.put<Record<string, string>>(`${this.base}/settings`, { key, value });
  }

  // ---------- Relatórios FTO ----------
  getReports(): Observable<TrainingReport[]> {
    return this.http.get<any[]>(`${this.base}/training-reports`).pipe(map((l) => l.map(this.reportToModel)));
  }
  createReport(r: Partial<TrainingReport>): Observable<TrainingReport> {
    return this.http.post<any>(`${this.base}/training-reports`, this.reportToApi(r)).pipe(map(this.reportToModel));
  }
  deleteReport(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/training-reports/${id}`);
  }
  /** Percurso de formação de um agente, incluindo os relatórios arquivados. */
  getTraineeReports(officerId: number | string): Observable<TrainingReport[]> {
    return this.http.get<any[]>(`${this.base}/trainees/${officerId}/reports`).pipe(map((l) => l.map(this.reportToModel)));
  }

  // ---------- Civis ----------
  getCivilians(): Observable<Civilian[]> {
    return this.http.get<any[]>(`${this.base}/civilians`).pipe(map((l) => l.map(this.civilianToModel)));
  }
  createCivilian(c: { fullName: string; nss: string; password?: string }): Observable<Civilian> {
    return this.http.post<any>(`${this.base}/civilians`, { full_name: c.fullName, nss: c.nss, password: c.password }).pipe(map(this.civilianToModel));
  }
  createCivilianByOfficer(c: { fullName: string; nss: string; birthDate?: string; phone?: string; photoUrl?: string }): Observable<Civilian> {
    return this.http.post<any>(`${this.base}/officer-civilians`, {
      full_name: c.fullName, nss: c.nss,
      birth_date: c.birthDate || null, phone: c.phone || null, photo_url: c.photoUrl || null
    }).pipe(map(this.civilianToModel));
  }
  civilianLogin(nss: string, password: string): Observable<{ civilian: Civilian; token: string }> {
    return this.http.post<any>(`${this.base}/civilian-login`, { nss, password }).pipe(map((r) => ({ civilian: this.civilianToModel(r.civilian), token: r.token })));
  }
  resetCivilianPassword(id: number | string): Observable<void> {
    return this.http.post<void>(`${this.base}/civilians/${id}/reset-password`, {});
  }
  changeCivilianPassword(currentPassword: string, password: string): Observable<Civilian> {
    return this.http.post<any>(`${this.base}/civilian/change-password`, { current_password: currentPassword, password }).pipe(map(this.civilianToModel));
  }
  updateCivilianStatus(id: number | string, status: CivilianStatus, reviewedBy: string): Observable<Civilian> {
    return this.http.put<any>(`${this.base}/civilians/${id}`, { status, reviewed_by: reviewedBy }).pipe(map(this.civilianToModel));
  }
  updateCivilian(id: number | string, c: { fullName?: string; nss?: string; status?: CivilianStatus; reviewedBy?: string; birthDate?: string; phone?: string; photoUrl?: string }): Observable<Civilian> {
    const body: any = {};
    if (c.fullName !== undefined) body.full_name = c.fullName;
    if (c.nss !== undefined) body.nss = c.nss;
    if (c.status !== undefined) body.status = c.status;
    if (c.reviewedBy !== undefined) body.reviewed_by = c.reviewedBy;
    if (c.birthDate !== undefined) body.birth_date = c.birthDate || null;
    if (c.phone !== undefined) body.phone = c.phone || null;
    if (c.photoUrl !== undefined) body.photo_url = c.photoUrl || null;
    return this.http.put<any>(`${this.base}/civilians/${id}`, body).pipe(map(this.civilianToModel));
  }

  // ---------- Queixas ----------
  getComplaints(): Observable<Complaint[]> {
    return this.http.get<any[]>(`${this.base}/complaints`).pipe(map((l) => l.map(this.complaintToModel)));
  }
  /** O cidadão pede o código de acesso ao formulário da queixa. */
  requestComplaintCode(): Observable<Complaint> {
    return this.http.post<any>(`${this.base}/civilian/complaints`, {}).pipe(map(this.complaintToModel));
  }
  /** O agente confirma o atendimento; o código volta em claro, uma vez. */
  issueComplaintCode(id: string): Observable<{ code: string; expiresAt: string; complaint: Complaint }> {
    return this.http.post<any>(`${this.base}/complaints/${id}/code`, {}).pipe(
      map((r) => ({ code: r.code, expiresAt: r.expires_at, complaint: this.complaintToModel(r.complaint) }))
    );
  }
  /** O cidadão desbloqueia o formulário com o código do balcão. */
  unlockComplaint(id: string, code: string): Observable<Complaint> {
    return this.http.post<any>(`${this.base}/civilian/complaints/${id}/unlock`, { code })
      .pipe(map(this.complaintToModel));
  }
  /** O cidadão escreve a queixa e submete-a. */
  submitComplaint(id: string, c: { subject: string; category?: string; description: string }): Observable<Complaint> {
    return this.http.put<any>(`${this.base}/civilian/complaints/${id}`, {
      subject: c.subject, category: c.category || null, description: c.description,
    }).pipe(map(this.complaintToModel));
  }
  updateComplaint(id: number | string, patch: { status?: ComplaintStatus }): Observable<Complaint> {
    return this.http.put<any>(`${this.base}/complaints/${id}`, patch).pipe(map(this.complaintToModel));
  }
  deleteComplaint(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/complaints/${id}`);
  }

  // ---------- Veículos apreendidos ----------
  getImpounds(): Observable<ImpoundedVehicle[]> {
    return this.http.get<any[]>(`${this.base}/impounded-vehicles`).pipe(map((l) => l.map(this.impoundToModel)));
  }
  createImpound(v: Omit<ImpoundedVehicle, 'id'>): Observable<ImpoundedVehicle> {
    return this.http.post<any>(`${this.base}/impounded-vehicles`, {
      make: v.make, model: v.model, plate: v.plate, color: v.color,
      reason: v.reason, seats: v.seats, officer: v.officer,
      impounded_at: v.impoundedAt, release_at: v.releaseAt,
      owner_id: v.ownerId ? Number(v.ownerId) : null,
      owner_name: v.ownerName ?? null, owner_nss: v.ownerNss ?? null
    }).pipe(map(this.impoundToModel));
  }
  deleteImpound(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/impounded-vehicles/${id}`);
  }

  // ---------- Marcações de levantamento ----------
  /** Mensagens de conversa — o formato é o mesmo nas marcações e nas queixas. */
  private chatToModel = (m: any): ChatMessage => ({
    id: String(m.id), sender: m.sender, senderName: m.sender_name,
    body: m.body ?? undefined, imageUrl: m.image_url ?? undefined,
    createdAt: m.created_at ?? undefined,
  });

  private appointmentToModel = (a: any): Appointment => ({
    id: String(a.id), impoundId: String(a.impound_id), plate: a.plate,
    nss: a.nss, civilianName: a.civilian_name, scheduledAt: a.scheduled_at,
    status: a.status,
    officerId: a.officer_id != null ? String(a.officer_id) : undefined,
    officerName: a.officer_name ?? undefined,
    counterAt: a.counter_at ?? undefined,
    counterNote: a.counter_note ?? undefined,
    messages: (a.messages ?? []).map(this.chatToModel),
    createdAt: a.created_at ?? undefined
  });

  getAppointments(): Observable<Appointment[]> {
    return this.http.get<any[]>(`${this.base}/appointments`).pipe(map((l) => l.map(this.appointmentToModel)));
  }
  createAppointment(a: { impoundId: string; plate: string; nss: string; civilianName: string; scheduledAt: string }): Observable<Appointment> {
    return this.http.post<any>(`${this.base}/appointments`, {
      impound_id: Number(a.impoundId), plate: a.plate, nss: a.nss,
      civilian_name: a.civilianName, scheduled_at: a.scheduledAt
    }).pipe(map(this.appointmentToModel));
  }
  updateAppointmentStatus(id: number | string, status: AppointmentStatus): Observable<Appointment> {
    return this.http.put<any>(`${this.base}/appointments/${id}`, { status }).pipe(map(this.appointmentToModel));
  }
  /** O agente sugere outra hora ao cidadão. */
  counterAppointment(id: string, counterAt: string, note?: string): Observable<Appointment> {
    return this.http.post<any>(`${this.base}/appointments/${id}/counter`, {
      counter_at: counterAt, counter_note: note ?? null,
    }).pipe(map(this.appointmentToModel));
  }
  /** O cidadão aceita ou recusa a hora sugerida. */
  answerAppointment(id: string, accept: boolean): Observable<Appointment> {
    return this.http.post<any>(`${this.base}/appointments/${id}/answer`, { accept })
      .pipe(map(this.appointmentToModel));
  }
  /** Mensagem na conversa da marcação: texto, imagem, ou as duas. */
  messageAppointment(id: string, body?: string, imageUrl?: string): Observable<Appointment> {
    return this.http.post<any>(`${this.base}/appointments/${id}/messages`, {
      body: body ?? null, image_url: imageUrl ?? null,
    }).pipe(map(this.appointmentToModel));
  }

  // ---------- Autenticação (Sanctum) ----------
  login(username: string, password: string): Observable<{ token: string; officer: Officer; is_admin: boolean; is_fto: boolean }> {
    return this.http.post<any>(`${this.base}/login`, { username, password }).pipe(
      map((r) => ({ token: r.token, officer: this.officerToModel(r.officer), is_admin: r.is_admin, is_fto: r.is_fto }))
    );
  }
  me(): Observable<{ officer: Officer; is_admin: boolean; is_fto: boolean }> {
    return this.http.get<any>(`${this.base}/me`).pipe(
      map((r) => ({ officer: this.officerToModel(r.officer), is_admin: r.is_admin, is_fto: r.is_fto }))
    );
  }
  logout(): Observable<void> {
    return this.http.post<void>(`${this.base}/logout`, {});
  }
  changePassword(currentPassword: string, newPassword: string): Observable<Officer> {
    return this.http.post<any>(`${this.base}/change-password`, { current_password: currentPassword, password: newPassword }).pipe(map(this.officerToModel));
  }

  // ---------- Upload de foto de agente ----------
  uploadOfficerPhoto(file: File): Observable<string> {
    const fd = new FormData();
    fd.append('photo', file);
    return this.http.post<any>(`${this.base}/uploads/officer-photo`, fd).pipe(map((r) => r.url));
  }

  /** Envia a fotografia de um civil e devolve o URL público. */
  uploadCivilianPhoto(file: File): Observable<string> {
    const fd = new FormData();
    fd.append('photo', file);
    return this.http.post<any>(`${this.base}/uploads/civilian-photo`, fd).pipe(map((r) => r.url));
  }

  // ---------- Pedidos de reposição de password ----------
  private resetToModel = (r: any): PasswordResetRequest => ({
    id: String(r.id), username: r.username, officerName: r.officer_name,
    status: r.status, handledBy: r.handled_by ?? undefined, createdAt: r.created_at ?? undefined
  });
  getResetRequests(): Observable<PasswordResetRequest[]> {
    return this.http.get<any[]>(`${this.base}/password-reset-requests`).pipe(map((l) => l.map(this.resetToModel)));
  }
  createResetRequest(username: string): Observable<any> {
    return this.http.post<any>(`${this.base}/password-reset-requests`, { username });
  }
  updateResetRequest(id: number | string, status: ResetStatus, newPassword?: string): Observable<PasswordResetRequest> {
    return this.http.put<any>(`${this.base}/password-reset-requests/${id}`, { status, new_password: newPassword }).pipe(map(this.resetToModel));
  }

  // ---------- Registo de atividade ----------
  private auditToModel = (a: any): AuditLog => ({
    id: String(a.id), actor: a.actor, actorType: a.actor_type ?? undefined,
    actorId: a.actor_id != null ? String(a.actor_id) : undefined,
    action: a.action, entity: a.entity,
    entityId: a.entity_id ?? undefined, entityLabel: a.entity_label ?? undefined,
    detail: a.detail ?? '', changes: a.changes ?? undefined,
    ip: a.ip ?? undefined, userAgent: a.user_agent ?? undefined,
    method: a.method ?? undefined, path: a.path ?? undefined, requestId: a.request_id ?? undefined,
    createdAt: a.created_at ?? new Date().toISOString()
  });
  /** Registo de atividade: paginado e filtrado no servidor. */
  getAuditLogs(f: AuditFilters, page: number, perPage: number): Observable<AuditPage> {
    const params: Record<string, string> = { page: String(page), per_page: String(perPage) };
    const chaves: Record<keyof AuditFilters, string> = {
      q: 'q', action: 'action', entity: 'entity', actorType: 'actor_type', actorId: 'actor_id',
      entityId: 'entity_id', requestId: 'request_id', from: 'from', to: 'to',
    };
    for (const [k, nome] of Object.entries(chaves)) {
      const v = f[k as keyof AuditFilters];
      if (v) params[nome] = String(v);
    }
    return this.http.get<any>(`${this.base}/audit-logs`, { params }).pipe(map((r) => ({
      items: (r.data ?? []).map(this.auditToModel),
      total: Number(r.total ?? 0), page: Number(r.page ?? 1), lastPage: Number(r.last_page ?? 1),
      perPage: Number(r.per_page ?? perPage), retentionDays: Number(r.retention_days ?? 30),
      actions: r.actions ?? [], entities: r.entities ?? [], fields: r.fields ?? {},
    })));
  }

  // ---------- Advogados / Procuradores ----------
  private legalToModel = (l: any): LegalProfessional => ({
    id: String(l.id), fullName: l.full_name, barNumber: l.bar_number, type: l.type,
    status: l.status, reviewedBy: l.reviewed_by ?? undefined, mustChangePassword: !!l.must_change_password,
    discordId: l.discord_id ?? undefined,
    createdAt: l.created_at ?? undefined
  });
  getLegals(): Observable<LegalProfessional[]> {
    return this.http.get<any[]>(`${this.base}/legal-professionals`).pipe(map((l) => l.map(this.legalToModel)));
  }
  createLegal(l: { fullName: string; barNumber: string; type: string; password?: string }): Observable<LegalProfessional> {
    return this.http.post<any>(`${this.base}/legal-professionals`, {
      full_name: l.fullName, bar_number: l.barNumber, type: l.type, password: l.password
    }).pipe(map(this.legalToModel));
  }
  /** Muda o cargo de um membro do DOJ — é do comando, não do próprio. */
  updateLegalRole(id: number | string, type: LegalType, reviewedBy: string): Observable<LegalProfessional> {
    return this.http.put<any>(`${this.base}/legal-professionals/${id}`, { type, reviewed_by: reviewedBy }).pipe(map(this.legalToModel));
  }
  updateLegalStatus(id: number | string, status: LegalStatus, reviewedBy: string): Observable<LegalProfessional> {
    return this.http.put<any>(`${this.base}/legal-professionals/${id}`, { status, reviewed_by: reviewedBy }).pipe(map(this.legalToModel));
  }
  /** Repõe a password de um agente para a inicial. */
  resetOfficerPassword(id: number | string): Observable<void> {
    return this.http.post<void>(`${this.base}/officers/${id}/reset-password`, {});
  }
  resetLegalPassword(id: number | string): Observable<void> {
    return this.http.post<void>(`${this.base}/legal-professionals/${id}/reset-password`, {});
  }
  changeLegalPassword(currentPassword: string, password: string): Observable<LegalProfessional> {
    return this.http.post<any>(`${this.base}/legal/change-password`, { current_password: currentPassword, password }).pipe(map(this.legalToModel));
  }
  legalLogin(barNumber: string, password: string): Observable<{ legal: LegalProfessional; token: string }> {
    return this.http.post<any>(`${this.base}/legal-login`, { bar_number: barNumber, password }).pipe(map((r) => ({ legal: this.legalToModel(r.legal), token: r.token })));
  }

  getLegalRequests(): Observable<LegalRequest[]> {
    return this.http.get<any[]>(`${this.base}/legal-requests`).pipe(map((l) => l.map(this.legalRequestToModel)));
  }
  private legalRequestToModel = (r: any): LegalRequest => ({
    id: String(r.id),
    reference: r.reference ?? undefined,
    officerId: r.officer_id != null ? String(r.officer_id) : undefined,
    officerName: r.officer_name,
    typeNeeded: r.type_needed,
    subject: r.subject,
    details: r.details ?? '',
    status: r.status ?? 'Pendente',
    handledBy: r.handled_by ?? undefined,
    detaineeName: r.detainee_name ?? undefined,
    detaineeNss: r.detainee_nss ?? undefined,
    recordKind: r.record_kind ?? undefined,
    recordRef: r.record_ref ?? undefined,
    articles: r.articles ?? [],
    privateLawyerId: r.private_lawyer_id != null ? String(r.private_lawyer_id) : undefined,
    privateLawyerName: r.private_lawyer_name ?? undefined,
    messages: (r.messages ?? []).map(this.chatToModel),
    createdAt: r.created_at ?? undefined,
  });

  /** Corpo do pedido, tal como o servidor o espera. */
  private legalRequestBody(r: Partial<LegalRequest>): any {
    return {
      officer_name: r.officerName ?? null,
      type_needed: r.typeNeeded,
      subject: r.subject,
      details: r.details ?? null,
      detainee_name: r.detaineeName || null,
      detainee_nss: r.detaineeNss || null,
      record_kind: r.recordKind || null,
      record_ref: r.recordRef || null,
      articles: r.articles ?? [],
      private_lawyer_id: r.privateLawyerId ? Number(r.privateLawyerId) : null,
      private_lawyer_name: r.privateLawyerName || null,
    };
  }

  /** Corrige um pedido já submetido. */
  editLegalRequest(id: string, r: Partial<LegalRequest>): Observable<LegalRequest> {
    return this.http.put<any>(`${this.base}/legal-requests/${id}`, this.legalRequestBody(r))
      .pipe(map(this.legalRequestToModel));
  }
  messageLegalRequest(id: string, body?: string, imageUrl?: string): Observable<LegalRequest> {
    return this.http.post<any>(`${this.base}/legal-requests/${id}/messages`, {
      body: body ?? null, image_url: imageUrl ?? null,
    }).pipe(map(this.legalRequestToModel));
  }
  deleteLegalRequest(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/legal-requests/${id}`);
  }

  createLegalRequest(r: Partial<LegalRequest>): Observable<LegalRequest> {
    return this.http.post<any>(`${this.base}/legal-requests`, this.legalRequestBody(r))
      .pipe(map(this.legalRequestToModel));
  }
  updateLegalRequest(id: number | string, status: LegalRequestStatus, handledBy?: string): Observable<LegalRequest> {
    return this.http.put<any>(`${this.base}/legal-requests/${id}`, { status, handled_by: handledBy }).pipe(map(this.legalRequestToModel));
  }

  // ---------- Relatórios de patrulha ----------
  private patrolToModel = (p: any): PatrolReport => ({
    id: String(p.id), officerId: p.officer_id != null ? String(p.officer_id) : undefined,
    officerName: p.officer_name, entryAt: p.entry_at, exitAt: p.exit_at,
    patrolType: p.patrol_type ?? 'Normal', zone: p.zone ?? '',
    zoneX: p.zone_x != null ? Number(p.zone_x) : undefined,
    zoneY: p.zone_y != null ? Number(p.zone_y) : undefined,
    vehicles: p.vehicles ?? '', accompaniedBy: p.accompanied_by ?? undefined,
    description: p.description ?? '', createdAt: p.created_at ?? undefined
  });
  getPatrolReports(): Observable<PatrolReport[]> {
    return this.http.get<any[]>(`${this.base}/patrol-reports`).pipe(map((l) => l.map(this.patrolToModel)));
  }
  createPatrolReport(p: Omit<PatrolReport, 'id' | 'createdAt'>): Observable<PatrolReport> {
    return this.http.post<any>(`${this.base}/patrol-reports`, {
      officer_name: p.officerName, entry_at: p.entryAt, exit_at: p.exitAt,
      patrol_type: p.patrolType, zone: p.zone, zone_x: p.zoneX ?? null, zone_y: p.zoneY ?? null,
      vehicles: p.vehicles, accompanied_by: p.accompaniedBy ?? null, description: p.description
    }).pipe(map(this.patrolToModel));
  }
  updatePatrolReport(id: string, p: Omit<PatrolReport, 'id' | 'createdAt'>): Observable<PatrolReport> {
    return this.http.put<any>(`${this.base}/patrol-reports/${id}`, {
      entry_at: p.entryAt, exit_at: p.exitAt,
      patrol_type: p.patrolType, zone: p.zone, zone_x: p.zoneX ?? null, zone_y: p.zoneY ?? null,
      vehicles: p.vehicles, accompanied_by: p.accompaniedBy ?? null, description: p.description
    }).pipe(map(this.patrolToModel));
  }
  deletePatrolReport(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/patrol-reports/${id}`);
  }

  // ---------- Inventário do agente ----------
  private assetToModel = (a: any): AgentAsset => ({
    id: String(a.id), officerId: String(a.officer_id ?? ''), officerName: a.officer_name ?? '',
    kind: a.kind, buyer: a.buyer, purchaseDate: (a.purchase_date ?? '').toString().slice(0, 10),
    status: a.status ?? 'Ativo',
    model: a.model ?? undefined, plate: a.plate ?? undefined, unit: a.unit ?? undefined,
    weaponClass: a.weapon_class ?? undefined, serial: a.serial ?? undefined, gearType: a.gear_type ?? undefined,
    createdAt: a.created_at ?? undefined
  });
  private assetToApi = (a: Partial<AgentAsset>): any => ({
    officer_id: a.officerId ?? null, officer_name: a.officerName ?? null,
    kind: a.kind, buyer: a.buyer, purchase_date: a.purchaseDate ?? null, status: a.status ?? 'Ativo',
    model: a.model ?? null, plate: a.plate ?? null, unit: a.unit ?? null,
    weapon_class: a.weaponClass ?? null, serial: a.serial ?? null, gear_type: a.gearType ?? null
  });
  getAssets(): Observable<AgentAsset[]> {
    return this.http.get<any[]>(`${this.base}/agent-assets`).pipe(map((l) => l.map(this.assetToModel)));
  }
  createAsset(a: Omit<AgentAsset, 'id' | 'createdAt'>): Observable<AgentAsset> {
    return this.http.post<any>(`${this.base}/agent-assets`, this.assetToApi(a)).pipe(map(this.assetToModel));
  }
  updateAsset(id: number | string, a: Partial<AgentAsset>): Observable<AgentAsset> {
    return this.http.put<any>(`${this.base}/agent-assets/${id}`, this.assetToApi(a)).pipe(map(this.assetToModel));
  }
  deleteAsset(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/agent-assets/${id}`);
  }

  // ---------- Notícias ----------
  private newsToModel = (n: any): NewsPost => ({
    id: String(n.id), title: n.title, body: n.body ?? '', imageUrl: n.image_url ?? undefined, author: n.author ?? '',
    status: (n.status ?? 'Publicada') as NewsStatus,
    submittedBy: n.submitted_by != null ? String(n.submitted_by) : undefined,
    reviewedBy: n.reviewed_by ?? undefined,
    reviewNote: n.review_note ?? undefined,
    createdAt: n.created_at ?? new Date().toISOString(), updatedAt: n.updated_at ?? undefined
  });

  /** A supervisão confirma ou recusa uma notícia pendente. */
  reviewNews(id: string, status: 'Publicada' | 'Recusada', note?: string): Observable<NewsPost> {
    return this.http.post<any>(`${this.base}/news/${id}/review`, { status, review_note: note ?? null })
      .pipe(map(this.newsToModel));
  }
  getNews(): Observable<NewsPost[]> {
    return this.http.get<any[]>(`${this.base}/news`).pipe(map((l) => l.map(this.newsToModel)));
  }
  createNews(n: { title: string; body: string; author: string; imageUrl?: string }): Observable<NewsPost> {
    return this.http.post<any>(`${this.base}/news`, { title: n.title, body: n.body, author: n.author, image_url: n.imageUrl ?? null }).pipe(map(this.newsToModel));
  }
  updateNews(id: number | string, patch: { title: string; body: string; imageUrl?: string }): Observable<NewsPost> {
    return this.http.put<any>(`${this.base}/news/${id}`, { title: patch.title, body: patch.body, image_url: patch.imageUrl ?? null }).pipe(map(this.newsToModel));
  }
  deleteNews(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/news/${id}`);
  }

  // ---------- Formações / Calendário ----------
  private trainingToModel = (t: any): TrainingEvent => ({
    id: String(t.id), title: t.title, description: t.description ?? '',
    scheduledAt: t.scheduled_at, location: t.location ?? undefined,
    proposedBy: t.proposed_by ?? '', status: t.status ?? 'Sugerida',
    handledBy: t.handled_by ?? undefined,
    participants: Array.isArray(t.participants) ? t.participants : (t.participants ? JSON.parse(t.participants) : undefined),
    attendance: t.attendance && typeof t.attendance === 'object' ? t.attendance : (t.attendance ? JSON.parse(t.attendance) : undefined),
    kind: t.kind ?? undefined, origin: t.origin ?? undefined,
    legalParticipants: Array.isArray(t.legal_participants) ? t.legal_participants : (t.legal_participants ? JSON.parse(t.legal_participants) : undefined),
    createdAt: t.created_at ?? undefined
  });
  getTrainingEvents(): Observable<TrainingEvent[]> {
    return this.http.get<any[]>(`${this.base}/training-events`).pipe(map((l) => l.map(this.trainingToModel)));
  }
  createTrainingEvent(t: { title: string; description: string; scheduledAt: string; location?: string; proposedBy: string; participants?: string[]; status?: string; kind?: string; origin?: string; legalParticipants?: string[]; attendance?: Record<string, string> }): Observable<TrainingEvent> {
    return this.http.post<any>(`${this.base}/training-events`, {
      title: t.title, description: t.description, scheduled_at: t.scheduledAt, location: t.location ?? null, proposed_by: t.proposedBy,
      participants: t.participants ?? null, status: t.status ?? null, attendance: t.attendance ?? null,
      kind: t.kind ?? null, origin: t.origin ?? null, legal_participants: t.legalParticipants ?? null
    }).pipe(map(this.trainingToModel));
  }
  updateTrainingEvent(id: number | string, patch: any): Observable<TrainingEvent> {
    return this.http.put<any>(`${this.base}/training-events/${id}`, patch).pipe(map(this.trainingToModel));
  }
  deleteTrainingEvent(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/training-events/${id}`);
  }

  // ---------- Unidades ----------
  private unitToModel = (u: any): Unit => ({ id: String(u.id), name: u.name, hidden: !!u.hidden });
  getUnits(): Observable<Unit[]> {
    return this.http.get<any[]>(`${this.base}/units`).pipe(map((l) => l.map(this.unitToModel)));
  }
  createUnit(name: string, hidden: boolean): Observable<Unit> {
    return this.http.post<any>(`${this.base}/units`, { name, hidden }).pipe(map(this.unitToModel));
  }
  updateUnit(id: number | string, patch: { name?: string; hidden?: boolean }): Observable<Unit> {
    return this.http.put<any>(`${this.base}/units/${id}`, patch).pipe(map(this.unitToModel));
  }
  deleteUnit(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/units/${id}`);
  }

  // ---------- Certificados ----------
  private certToModel = (c: any): Certificate => ({
    id: String(c.id), officerId: c.officer_id != null ? String(c.officer_id) : '',
    officerName: c.officer_name ?? '', title: c.title, kind: c.kind === 'Formação' ? 'Formação' : 'Certificado',
    description: c.description ?? undefined,
    issuedBy: c.issued_by ?? '', issuedAt: c.created_at ?? new Date().toISOString()
  });
  getCertificates(): Observable<Certificate[]> {
    return this.http.get<any[]>(`${this.base}/certificates`).pipe(map((l) => l.map(this.certToModel)));
  }
  createCertificate(c: { officerId?: string; officerName: string; title: string; kind?: string; description?: string; issuedBy: string }): Observable<Certificate> {
    return this.http.post<any>(`${this.base}/certificates`, {
      officer_id: c.officerId ?? null, officer_name: c.officerName, title: c.title, kind: c.kind ?? 'Certificado', description: c.description ?? null, issued_by: c.issuedBy
    }).pipe(map(this.certToModel));
  }
  updateCertificate(id: number | string, c: { title?: string; kind?: string; description?: string }): Observable<Certificate> {
    return this.http.put<any>(`${this.base}/certificates/${id}`, {
      title: c.title, kind: c.kind, description: c.description ?? null
    }).pipe(map(this.certToModel));
  }
  deleteCertificate(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/certificates/${id}`);
  }

  // ---------- Férias / Ausências ----------
  private absenceToModel = (a: any): AbsenceRequest => ({
    id: String(a.id), officerId: a.officer_id != null ? String(a.officer_id) : undefined,
    officerName: a.officer_name ?? '', startDate: (a.start_date ?? '').toString().slice(0, 10),
    endDate: (a.end_date ?? '').toString().slice(0, 10), reason: a.reason ?? undefined,
    status: a.status ?? 'Pendente', handledBy: a.handled_by ?? undefined, createdAt: a.created_at ?? undefined
  });
  getAbsences(): Observable<AbsenceRequest[]> {
    return this.http.get<any[]>(`${this.base}/absence-requests`).pipe(map((l) => l.map(this.absenceToModel)));
  }
  createAbsence(a: { officerId?: string; officerName: string; startDate: string; endDate: string; reason?: string }): Observable<AbsenceRequest> {
    return this.http.post<any>(`${this.base}/absence-requests`, {
      officer_id: a.officerId ?? null, officer_name: a.officerName, start_date: a.startDate, end_date: a.endDate, reason: a.reason ?? null
    }).pipe(map(this.absenceToModel));
  }
  updateAbsence(id: number | string, patch: { status?: AbsenceStatus; handledBy?: string }): Observable<AbsenceRequest> {
    return this.http.put<any>(`${this.base}/absence-requests/${id}`, { status: patch.status, handled_by: patch.handledBy ?? null }).pipe(map(this.absenceToModel));
  }
  deleteAbsence(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/absence-requests/${id}`);
  }

  // ---------- Exames de provisórios ----------
  private examToModel = (e: any): ExamRequest => ({
    id: String(e.id), officerId: e.officer_id != null ? String(e.officer_id) : '',
    officerName: e.officer_name ?? '', preferredAt: e.preferred_at ?? undefined, notes: e.notes ?? undefined,
    status: e.status ?? 'Pendente', examiner: e.examiner ?? undefined, scheduledAt: e.scheduled_at ?? undefined,
    handledBy: e.handled_by ?? undefined,
    counterAt: e.counter_at ?? undefined, counterBy: e.counter_by ?? undefined, counterNote: e.counter_note ?? undefined,
    result: e.result ?? undefined, resultNote: e.result_note ?? undefined,
    createdAt: e.created_at ?? undefined
  });
  // ---- Medidas de coação -----------------------------------------------
  // ---- Reuniões com a supervisão ----------------------------------------
  private meetingToModel = (m: any): CivilianMeeting => ({
    id: String(m.id),
    civilianId: String(m.civilian_id),
    civilianName: m.civilian_name,
    nss: m.nss,
    subject: m.subject,
    reason: m.reason ?? undefined,
    preferredAt: m.preferred_at,
    location: m.location ?? undefined,
    status: m.status ?? 'Pendente',
    attendees: (m.attendees ?? []).map((a: any) => ({
      id: String(a.id), name: a.name, rank: a.rank ?? '',
    })),
    confirmedAt: m.confirmed_at ?? undefined,
    closedBy: m.closed_by ?? undefined,
    decisionNote: m.decision_note ?? undefined,
    proposedAt: m.proposed_at ?? undefined,
    proposedBy: m.proposed_by ?? undefined,
    proposedByName: m.proposed_by_name ?? undefined,
    proposalNote: m.proposal_note ?? undefined,
    messages: (m.messages ?? []).map(this.chatToModel),
    createdAt: m.created_at ?? undefined,
  });

  getCivilianMeetings(): Observable<CivilianMeeting[]> {
    return this.http.get<any[]>(`${this.base}/civilian-meetings`).pipe(map((l) => l.map(this.meetingToModel)));
  }
  /** O cidadão pede uma reunião à supervisão. */
  createCivilianMeeting(m: { subject: string; reason?: string; preferredAt: string; location?: string }): Observable<CivilianMeeting> {
    return this.http.post<any>(`${this.base}/civilian/meetings`, {
      subject: m.subject, reason: m.reason ?? null,
      preferred_at: m.preferredAt, location: m.location ?? null,
    }).pipe(map(this.meetingToModel));
  }
  /** Um membro da supervisão diz que vai (ou desmarca). */
  attendCivilianMeeting(id: string): Observable<CivilianMeeting> {
    return this.http.post<any>(`${this.base}/civilian-meetings/${id}/attend`, {}).pipe(map(this.meetingToModel));
  }
  answerCivilianMeeting(id: string, status: string, note?: string): Observable<CivilianMeeting> {
    return this.http.post<any>(`${this.base}/civilian-meetings/${id}/answer`, {
      status, decision_note: note ?? null,
    }).pipe(map(this.meetingToModel));
  }
  deleteCivilianMeeting(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/civilian-meetings/${id}`);
  }
  /** Mensagem na conversa da reunião. */
  messageCivilianMeeting(id: string, body?: string, imageUrl?: string): Observable<CivilianMeeting> {
    return this.http.post<any>(`${this.base}/civilian-meetings/${id}/messages`, {
      body: body ?? null, image_url: imageUrl ?? null,
    }).pipe(map(this.meetingToModel));
  }
  /** Propor outra hora para a reunião. */
  proposeCivilianMeeting(id: string, proposedAt: string, note?: string): Observable<CivilianMeeting> {
    return this.http.post<any>(`${this.base}/civilian-meetings/${id}/propose`, {
      proposed_at: proposedAt, note: note ?? null,
    }).pipe(map(this.meetingToModel));
  }
  /** Aceitar ou recusar a hora proposta pelo outro lado. */
  answerMeetingProposal(id: string, accept: boolean): Observable<CivilianMeeting> {
    return this.http.post<any>(`${this.base}/civilian-meetings/${id}/answer-proposal`, { accept })
      .pipe(map(this.meetingToModel));
  }
  /** Ponto de encontro da reunião. */
  setMeetingPlace(id: string, location: string): Observable<CivilianMeeting> {
    return this.http.post<any>(`${this.base}/civilian-meetings/${id}/place`, { location })
      .pipe(map(this.meetingToModel));
  }

  // ---- Etiquetas da frota -----------------------------------------------
  // ---- Manuais no Google Docs -------------------------------------------
  getMopDocs(): Observable<MopDoc[]> {
    return this.http.get<MopDoc[]>(`${this.base}/mop-docs`);
  }
  saveMopDocs(docs: MopDoc[]): Observable<MopDoc[]> {
    return this.http.put<MopDoc[]>(`${this.base}/mop-docs`, { docs });
  }

  getFleetCategories(): Observable<string[]> {
    return this.http.get<string[]>(`${this.base}/fleet-categories`);
  }
  saveFleetCategories(categories: string[], renames: Record<string, string>): Observable<string[]> {
    return this.http.put<string[]>(`${this.base}/fleet-categories`, { categories, renames });
  }

  // ---- Apoio policial a eventos -----------------------------------------
  private eventRequestToModel = (e: any): EventRequest => ({
    id: String(e.id),
    reference: e.reference ?? undefined,
    civilianId: String(e.civilian_id),
    civilianName: e.civilian_name,
    nss: e.nss,
    codeIssuedBy: e.code_issued_by ?? undefined,
    codeIssuedAt: e.code_issued_at ?? undefined,
    codeExpiresAt: e.code_expires_at ?? undefined,
    codeUsedAt: e.code_used_at ?? undefined,
    title: e.title ?? undefined,
    kind: e.kind ?? undefined,
    startsAt: e.starts_at ?? undefined,
    endsAt: e.ends_at ?? undefined,
    location: e.location ?? undefined,
    expectedPeople: e.expected_people != null ? Number(e.expected_people) : undefined,
    contact: e.contact ?? undefined,
    plan: e.plan ?? undefined,
    needs: e.needs ?? undefined,
    photos: e.photos ?? [],
    status: e.status ?? 'Código pedido',
    reviewedBy: e.reviewed_by ?? undefined,
    signedBy: e.signed_by ?? undefined,
    reviewedAt: e.reviewed_at ?? undefined,
    decisionNote: e.decision_note ?? undefined,
    messages: (e.messages ?? []).map(this.chatToModel),
    createdAt: e.created_at ?? undefined,
  });

  getEventRequests(): Observable<EventRequest[]> {
    return this.http.get<any[]>(`${this.base}/event-requests`).pipe(map((l) => l.map(this.eventRequestToModel)));
  }
  /** O cidadão pede o código de acesso ao formulário. */
  createEventRequest(): Observable<EventRequest> {
    return this.http.post<any>(`${this.base}/civilian/event-requests`, {}).pipe(map(this.eventRequestToModel));
  }
  /** O agente confirma o atendimento; o código volta em claro, uma vez. */
  issueEventCode(id: string): Observable<{ code: string; expiresAt: string; request: EventRequest }> {
    return this.http.post<any>(`${this.base}/event-requests/${id}/code`, {}).pipe(
      map((r) => ({ code: r.code, expiresAt: r.expires_at, request: this.eventRequestToModel(r.request) }))
    );
  }
  /** O cidadão desbloqueia o formulário com o código do balcão. */
  unlockEventRequest(id: string, code: string): Observable<EventRequest> {
    return this.http.post<any>(`${this.base}/civilian/event-requests/${id}/unlock`, { code })
      .pipe(map(this.eventRequestToModel));
  }
  submitEventRequest(id: string, e: {
    title: string; kind: string; startsAt: string; endsAt?: string; location: string;
    expectedPeople?: number; contact?: string; plan: string; needs?: string; photos: string[];
  }): Observable<EventRequest> {
    return this.http.put<any>(`${this.base}/civilian/event-requests/${id}`, {
      title: e.title, kind: e.kind, starts_at: e.startsAt, ends_at: e.endsAt || null,
      location: e.location, expected_people: e.expectedPeople ?? null, contact: e.contact || null,
      plan: e.plan, needs: e.needs || null, photos: e.photos,
    }).pipe(map(this.eventRequestToModel));
  }
  messageEventRequest(id: string, body?: string, imageUrl?: string): Observable<EventRequest> {
    return this.http.post<any>(`${this.base}/event-requests/${id}/messages`, {
      body: body ?? null, image_url: imageUrl ?? null,
    }).pipe(map(this.eventRequestToModel));
  }
  reviewEventRequest(id: string, status: string, note?: string): Observable<EventRequest> {
    return this.http.post<any>(`${this.base}/event-requests/${id}/review`, {
      status, decision_note: note ?? null,
    }).pipe(map(this.eventRequestToModel));
  }
  deleteEventRequest(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/event-requests/${id}`);
  }

  private coercionToModel = (m: any): CoercionMeasure => ({
    id: String(m.id),
    civilianId: m.civilian_id != null ? String(m.civilian_id) : undefined,
    civilianName: m.civilian_name, nss: m.nss, kind: m.kind ?? 'Apresentação periódica',
    startDate: (m.start_date ?? '').toString().slice(0, 10),
    endDate: (m.end_date ?? '').toString().slice(0, 10),
    frequency: m.frequency ?? 'Diária', process: m.process ?? undefined, notes: m.notes ?? undefined,
    status: m.status ?? 'Ativa', createdBy: m.created_by ?? '', closedBy: m.closed_by ?? undefined,
    checkins: (m.checkins ?? []).map((c: any) => ({
      id: String(c.id), day: (c.day ?? '').toString().slice(0, 10),
      registeredBy: c.registered_by ?? '', note: c.note ?? undefined,
    })),
    createdAt: m.created_at ?? undefined,
  });

  getCoercionMeasures(): Observable<CoercionMeasure[]> {
    return this.http.get<any[]>(`${this.base}/coercion-measures`).pipe(map((l) => l.map(this.coercionToModel)));
  }
  createCoercionMeasure(m: Partial<CoercionMeasure>): Observable<CoercionMeasure> {
    return this.http.post<any>(`${this.base}/coercion-measures`, {
      civilian_id: m.civilianId ?? null, civilian_name: m.civilianName, nss: m.nss, kind: m.kind,
      start_date: m.startDate, end_date: m.endDate, frequency: m.frequency,
      process: m.process ?? null, notes: m.notes ?? null,
    }).pipe(map(this.coercionToModel));
  }
  updateCoercionMeasure(id: string, patch: Record<string, unknown>): Observable<CoercionMeasure> {
    return this.http.put<any>(`${this.base}/coercion-measures/${id}`, patch).pipe(map(this.coercionToModel));
  }
  checkinCoercionMeasure(id: string, day?: string, note?: string): Observable<CoercionMeasure> {
    return this.http.post<any>(`${this.base}/coercion-measures/${id}/checkin`, { day: day ?? null, note: note ?? null })
      .pipe(map(this.coercionToModel));
  }
  removeCoercionCheckin(id: string, day: string): Observable<CoercionMeasure> {
    return this.http.delete<any>(`${this.base}/coercion-measures/${id}/checkin/${day}`).pipe(map(this.coercionToModel));
  }
  deleteCoercionMeasure(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/coercion-measures/${id}`);
  }

  // ---- Sugestões de promoção -------------------------------------------
  private promotionToModel = (p: any): PromotionProposal => ({
    id: String(p.id), officerId: String(p.officer_id), officerName: p.officer_name,
    currentRank: p.current_rank, proposedRank: p.proposed_rank, reason: p.reason ?? undefined,
    status: p.status ?? 'Em Votação', proposedBy: p.proposed_by ?? '', decidedBy: p.decided_by ?? undefined,
    votes: (p.votes ?? []).map((v: any) => ({
      id: String(v.id), officerId: String(v.officer_id), officerName: v.officer_name, vote: v.vote,
    })),
    comments: (p.comments ?? []).map((c: any) => ({
      id: String(c.id), officerId: c.officer_id != null ? String(c.officer_id) : undefined,
      officerName: c.officer_name, body: c.body, createdAt: c.created_at ?? undefined,
    })),
    createdAt: p.created_at ?? undefined,
  });

  getPromotions(): Observable<PromotionProposal[]> {
    return this.http.get<any[]>(`${this.base}/promotions`).pipe(map((l) => l.map(this.promotionToModel)));
  }
  createPromotion(p: { officerId: string; proposedRank: string; reason?: string }): Observable<PromotionProposal> {
    return this.http.post<any>(`${this.base}/promotions`, {
      officer_id: p.officerId, proposed_rank: p.proposedRank, reason: p.reason ?? null,
    }).pipe(map(this.promotionToModel));
  }
  votePromotion(id: string, vote: string): Observable<PromotionProposal> {
    return this.http.post<any>(`${this.base}/promotions/${id}/vote`, { vote }).pipe(map(this.promotionToModel));
  }
  commentPromotion(id: string, body: string): Observable<PromotionProposal> {
    return this.http.post<any>(`${this.base}/promotions/${id}/comment`, { body }).pipe(map(this.promotionToModel));
  }
  decidePromotion(id: string, status: string): Observable<PromotionProposal> {
    return this.http.post<any>(`${this.base}/promotions/${id}/decide`, { status }).pipe(map(this.promotionToModel));
  }
  deletePromotion(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/promotions/${id}`);
  }

  // ---- Pedidos de mandado ------------------------------------------------
  private warrantToModel = (w: any): Warrant => ({
    id: String(w.id), reference: w.reference,
    officerId: w.officer_id != null ? String(w.officer_id) : undefined,
    officerName: w.officer_name ?? '',
    subjectName: w.subject_name,
    subjectBirthDate: (w.subject_birth_date ?? '').toString().slice(0, 10) || undefined,
    subjectNss: w.subject_nss ?? undefined,
    kind: w.kind, reportRef: w.report_ref ?? undefined, occurredAt: w.occurred_at,
    location: w.location ?? undefined,
    lat: w.lat != null ? Number(w.lat) : undefined,
    lng: w.lng != null ? Number(w.lng) : undefined,
    articles: w.articles ?? [], reason: w.reason ?? '', evidence: w.evidence ?? [],
    status: w.status, reviewedBy: w.reviewed_by ?? undefined, reviewedAt: w.reviewed_at ?? undefined,
    reviewNote: w.review_note ?? undefined,
    completedAt: w.completed_at ?? undefined, completedBy: w.completed_by ?? undefined,
    messages: (w.messages ?? []).map(this.chatToModel),
    createdAt: w.created_at ?? undefined,
  });

  getWarrants(): Observable<Warrant[]> {
    return this.http.get<any[]>(`${this.base}/warrants`).pipe(map((l) => l.map(this.warrantToModel)));
  }
  createWarrant(w: Partial<Warrant>): Observable<Warrant> {
    return this.http.post<any>(`${this.base}/warrants`, {
      subject_name: w.subjectName, subject_birth_date: w.subjectBirthDate || null,
      subject_nss: w.subjectNss || null, kind: w.kind, report_ref: w.reportRef || null,
      occurred_at: w.occurredAt, location: w.location || null,
      lat: w.lat ?? null, lng: w.lng ?? null,
      articles: w.articles ?? [], reason: w.reason, evidence: w.evidence ?? [],
    }).pipe(map(this.warrantToModel));
  }
  reviewWarrant(id: string, status: 'Aprovado' | 'Recusado', note?: string): Observable<Warrant> {
    return this.http.post<any>(`${this.base}/warrants/${id}/review`, { status, review_note: note ?? null })
      .pipe(map(this.warrantToModel));
  }
  completeWarrant(id: string): Observable<Warrant> {
    return this.http.post<any>(`${this.base}/warrants/${id}/complete`, {}).pipe(map(this.warrantToModel));
  }
  deleteWarrant(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/warrants/${id}`);
  }
  /** A supervisão abriu o pedido — passa a "Em Análise". */
  openWarrant(id: string): Observable<Warrant> {
    return this.http.post<any>(`${this.base}/warrants/${id}/open`, {}).pipe(map(this.warrantToModel));
  }
  /** Mensagem na conversa do mandado. */
  messageWarrant(id: string, body?: string, imageUrl?: string): Observable<Warrant> {
    return this.http.post<any>(`${this.base}/warrants/${id}/messages`, {
      body: body ?? null, image_url: imageUrl ?? null,
    }).pipe(map(this.warrantToModel));
  }

  /** Mensagem na conversa de uma queixa. */
  messageComplaint(id: string, body?: string, imageUrl?: string): Observable<Complaint> {
    return this.http.post<any>(`${this.base}/complaints/${id}/messages`, {
      body: body ?? null, image_url: imageUrl ?? null,
    }).pipe(map(this.complaintToModel));
  }

  getExamRequests(): Observable<ExamRequest[]> {
    return this.http.get<any[]>(`${this.base}/exam-requests`).pipe(map((l) => l.map(this.examToModel)));
  }
  createExamRequest(e: { officerId?: string; officerName: string; preferredAt?: string; notes?: string }): Observable<ExamRequest> {
    return this.http.post<any>(`${this.base}/exam-requests`, {
      officer_id: e.officerId ?? null, officer_name: e.officerName, preferred_at: e.preferredAt ?? null, notes: e.notes ?? null
    }).pipe(map(this.examToModel));
  }
  updateExamRequest(id: number | string, patch: any): Observable<ExamRequest> {
    return this.http.put<any>(`${this.base}/exam-requests/${id}`, patch).pipe(map(this.examToModel));
  }
  /** Resposta do provisório à data proposta pela supervisão. */
  answerExamRequest(id: string, accept: boolean, preferredAt?: string): Observable<ExamRequest> {
    return this.http.post<any>(`${this.base}/exam-requests/${id}/answer`, {
      accept, preferred_at: preferredAt ?? null,
    }).pipe(map(this.examToModel));
  }
  deleteExamRequest(id: number | string): Observable<void> {
    return this.http.delete<void>(`${this.base}/exam-requests/${id}`);
  }
}
