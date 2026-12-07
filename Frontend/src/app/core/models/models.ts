// Hierarquia por ordem decrescente (topo → base)
export type Rank = string;

/** O Agente Provisório não conduz viaturas do departamento. */
export const PROVISIONAL_RANK: Rank = 'Agente Provisório';

/** A patente é igual ou superior ao mínimo? O provisório nunca é. */
export function rankAtLeast(rank: Rank | undefined, min?: Rank): boolean {
  if (!rank || rank === PROVISIONAL_RANK) return false;
  if (!min) return true;
  const i = RANKS.indexOf(rank), j = RANKS.indexOf(min);
  return i >= 0 && j >= 0 && i <= j;
}

export const RANKS: Rank[] = [
  'Chefe', 'Comandante', 'Tenente', 'Sargento', 'Coordenador',
  'Agente Principal III', 'Agente Principal II', 'Agente Principal I',
  'Agente III', 'Agente II', 'Agente I', 'Agente Provisório'
];

// Patentes com acesso ao Painel de Comando (além dos admin)
export const COMMAND_RANKS: Rank[] = ['Chefe', 'Comandante', 'Tenente', 'Sargento', 'Coordenador'];

// Patentes que podem gerir notícias da página inicial (além do admin)
export const NEWS_RANKS: Rank[] = ['Chefe', 'Comandante', 'Tenente', 'Sargento'];

// Unidades de alto comando (podem aprovar formações, etc.)
export const HIGH_COMMAND_UNITS = ['Chefia', 'Supervisão', 'Coordenação'];

// ---- Formações / Calendário ----
export type TrainingStatus = 'Sugerida' | 'Aceite' | 'Recusada';
export type EventKind = 'Formação' | 'Briefing' | 'Reunião' | 'Evento';
export type EventOrigin = 'Agentes' | 'Justiça' | 'Interna' | 'Cidadão'; // quem propôs uma reunião ('Interna' = entre agentes)

export interface TrainingEvent {
  id: string;
  title: string;
  description: string;
  scheduledAt: string;   // data/hora (ISO)
  location?: string;     // local
  proposedBy: string;    // FTO/agente que sugeriu
  status: TrainingStatus;
  handledBy?: string;    // supervisão que aceitou/recusou
  participants?: string[];              // agentes designados; ['TODOS'] = todo o efetivo; ['SUPERVISAO'] = coordenador+
  attendance?: Record<string, 'Vai' | 'Não vai'>; // presença por nome de agente
  kind?: EventKind;                     // Formação (default) | Briefing | Reunião
  origin?: EventOrigin;                 // reuniões: quem propôs (Agentes/Justiça)
  legalParticipants?: string[];         // reuniões: cédulas do jurídico convidadas
  createdAt?: string;
}

// ---- Férias / Ausências ----
export type AbsenceStatus = 'Pendente' | 'Aceite' | 'Recusada';
export interface AbsenceRequest {
  id: string;
  officerId?: string;
  officerName: string;   // snapshot
  startDate: string;     // YYYY-MM-DD
  endDate: string;       // YYYY-MM-DD
  reason?: string;
  status: AbsenceStatus;
  handledBy?: string;    // supervisão que tratou
  createdAt?: string;
}

// ---- Manual de Operações (MOP) ----
export interface MopSection {
  id: string;
  position?: number; // ordem no manual
  title: string;
  body: string;      // corpo da secção (texto com quebras de linha)
}

// ---- Fardamento (números de roupas FiveM) ----
// Categorias-padrão de uma farda (podem ser ajustadas ao editar).
export const UNIFORM_CATEGORIES = [
  'Máscaras', 'Jaquetas', 'Camisa', 'Luvas', 'Calças', 'Sapatos',
  'Acessórios', 'Mochila', 'Colete', 'Decalques', 'Chapéu'
];
export interface UniformItem {
  category: string;      // ex.: Jaquetas
  maleModel: string;     // modelo (masculino)
  maleTexture: string;   // textura (masculino)
  femaleModel: string;   // modelo (feminino)
  femaleTexture: string; // textura (feminino)
}
export interface UniformEntry {
  id: string;
  position?: number;
  title: string;         // título do tópico (ex.: 'Farda de Agente — Manga Cumprida')
  targets: string[];     // patentes/unidades a que se aplica; vazio = todos
  notes: string;         // observações
  imageUrl?: string;     // imagem da farda (data URL)
  items: UniformItem[];  // linhas da tabela (categoria + modelo/textura masc/fem)
}

// ---- Códigos de comunicação ----
export interface CommCode {
  id: string;
  position?: number;
  category: string; // ex.: 'Códigos 10', 'Alfabeto Fonético'
  code: string;     // ex.: '10-80'
  meaning: string;  // ex.: 'Perseguição em curso'
}

// ---- Notícias / Comunicados (página inicial) ----
/** Estado de uma notícia no circuito de confirmação. */
export type NewsStatus = 'Pendente' | 'Publicada' | 'Recusada';

export interface NewsPost {
  id: string;
  title: string;
  body: string;
  imageUrl?: string; // imagem embutida (data URL) — opcional
  author: string;    // quem publicou (patente + nome)
  status: NewsStatus;
  submittedBy?: string; // agente de Relações Públicas que a escreveu
  reviewedBy?: string;  // supervisão que confirmou ou recusou
  reviewNote?: string;  // motivo, quando recusada
  createdAt: string;
  updatedAt?: string;
}

export type Division = string;

// Unidade / divisão do departamento (geríveis pelo Comando)
export interface Unit {
  id: string;
  name: string;
  hidden: boolean; // se true, não é visível aos civis (ex.: Investigação, Tático)
}

// Unidades por defeito.
// Alto comando (Chefia, Supervisão, Coordenação) e subunidades sensíveis
// (Investigação, Tático) estão ocultas ao público — só visíveis a quem tem sessão.
export const DEFAULT_UNITS: Unit[] = [
  { id: 'u-chefia', name: 'Chefia', hidden: true },
  { id: 'u-supervisao', name: 'Supervisão', hidden: true },
  { id: 'u-coordenacao', name: 'Coordenação', hidden: true },
  { id: 'u-patrulha', name: 'Patrulha', hidden: false },
  { id: 'u-transito', name: 'Unidade de Trânsito', hidden: false },
  { id: 'u-investigacao', name: 'Investigação', hidden: true },
  { id: 'u-tatico', name: 'Tático', hidden: true }
];

// Fallback estático (usado só se a lista dinâmica ainda não carregou)
export const HIDDEN_UNITS: Division[] = ['Chefia', 'Supervisão', 'Coordenação', 'Investigação', 'Tático'];

// Divisão principal do agente (uma só). Estrutura hierárquica do departamento.
export const MAIN_DIVISIONS: Division[] = ['Chefia', 'Supervisão', 'Coordenação', 'Patrulha'];

// Unidades = progressão de carreira que o agente pode seguir (pode ter várias).
export const CAREER_UNITS: Division[] = ['Unidade de Trânsito', 'Investigação', 'Unidade Tática da Polícia'];

// Responsáveis de uma unidade (quem não consta é membro simples).
export type UnitRole = 'Coordenador' | 'Supervisor' | 'Formador';

// Ordena agentes por distintivo, crescente (numérico quando possível).
export function byBadgeAsc(a: { badge: string }, b: { badge: string }): number {
  const na = Number(a.badge), nb = Number(b.badge);
  if (!isNaN(na) && !isNaN(nb) && a.badge.trim() !== '' && b.badge.trim() !== '') return na - nb;
  return String(a.badge).localeCompare(String(b.badge));
}

// ---- Relatório de Patrulha (preenchido pelo agente no fim da patrulha) ----
export const PATROL_TYPES = [
  'Normal',
  'Trânsito (Patrulha Trânsito)',
  'Trânsito (Mike)',
  'Trânsito (Interceptor)'
] as const;
export type PatrolType = (typeof PATROL_TYPES)[number];

export interface PatrolReport {
  id: string;
  officerId?: string;    // agente que o criou — só ele pode editar/apagar
  officerName: string;   // Nome do Agente (apenas o nome, sem patente)
  entryAt: string;       // Data e hora de entrada (ISO)
  exitAt: string;        // Hora de saída (ISO)
  patrolType: string;    // Tipo de patrulha (seleção única)
  zone: string;          // Zona de patrulha (nome opcional)
  zoneX?: number;        // marcador no mapa (0-100 %)
  zoneY?: number;
  vehicles: string;      // Viaturas (da frota)
  accompaniedBy?: string; // agente(s) que acompanharam a patrulha
  description: string;   // Descrição de patrulhas
  createdAt?: string;
}

export type Role = 'admin' | 'agent';

export type OfficerStatus = 'EM SERVIÇO' | 'FORA DE SERVIÇO' | 'LICENÇA';

export interface Officer {
  id: string;
  uid?: string;       // identificador único (mostrado no perfil)
  name: string;
  rank: Rank;
  badge: string;
  division: Division;
  status: OfficerStatus;
  units?: Division[]; // pode pertencer a várias unidades ao mesmo tempo
  photo: string;      // fallback accent color for the initials avatar
  photoUrl?: string;  // uploaded photo (data URL: .png / .jpg)
  discordId?: string; // ID de Discord (para receber menções/notificações)
  bio: string;
  joined: string; // date
  role: Role;         // nível de permissão
  username: string;   // login credential
  email?: string;     // email institucional (…@dpva.rp) — também serve para login
  password: string;   // mock only
  isFTO?: boolean;         // Field Training Officer (pode avaliar provisórios)
  isPR?: boolean;          // Relações Públicas (escreve notícias, sujeitas a confirmação)
  /**
   * Cargo que ocupa em cada unidade, quando não é membro simples.
   * Ex.: { 'Unidade de Trânsito': 'Coordenador', 'FTO': 'Formador' }
   */
  unitRoles?: Record<string, UnitRole>;
  isProvisional?: boolean; // agente provisório em formação
  mustChangePassword?: boolean; // obrigado a mudar a password no próximo login
}

// ---- Inventário do Agente (veículos / armas / equipamento) ----
export type AssetKind = 'Veículo' | 'Arma' | 'Equipamento';
export type AssetBuyer = 'Agente' | 'Departamento';
export type AssetStatus = 'Ativo' | 'Roubado' | 'Perdido';
export type WeaponClass = 'I' | 'II' | 'III';

// Classes de arma (rótulos descritivos)
export const WEAPON_CLASSES: { value: WeaponClass; label: string }[] = [
  { value: 'I', label: 'Classe I — Pistolas' },
  { value: 'II', label: 'Classe II — SMG' },
  { value: 'III', label: 'Classe III — Alto calibre (M4A1, SCAR…)' }
];

export const GEAR_TYPES = ['Tazer', 'Lanterna', 'Bastão', 'Colete', 'Rádio', 'Algemas', 'Outro'] as const;

export interface AgentAsset {
  id: string;
  officerId: string;    // agente dono do registo
  officerName: string;  // snapshot do nome (patente + nome)
  kind: AssetKind;
  buyer: AssetBuyer;    // quem pagou: o Agente ou o Departamento
  purchaseDate: string; // data de compra (YYYY-MM-DD)
  status: AssetStatus;  // Ativo / Roubado / Perdido
  // Veículo
  model?: string;       // modelo (veículo e arma)
  plate?: string;       // matrícula (veículo)
  unit?: string;        // unidade (veículo) — ex.: Unidade de Patrulha
  // Arma
  weaponClass?: WeaponClass; // I / II / III
  serial?: string;      // nº de série (arma e equipamento)
  // Equipamento
  gearType?: string;    // tipo (Tazer, Lanterna, Bastão…)
  createdAt?: string;
}

// ---- Recrutamento / Candidaturas ----
/** O percurso de uma candidatura, do dia em que entra até à decisão final. */
export type RecruitmentStatus =
  | 'Nova'
  | 'Em Análise'
  | 'Entrevista'
  | 'Recrutamento'
  | 'Exame'
  | 'Aprovada'
  | 'Recusada'
  | 'Reprovada';

/** Para onde cada estado pode seguir, com o rótulo do botão que lá leva. */
export const RECRUITMENT_STEPS: Record<RecruitmentStatus, { to: RecruitmentStatus; label: string }[]> = {
  'Nova': [
    { to: 'Em Análise', label: 'Pôr em análise' },
    { to: 'Recusada', label: 'Recusar' },
  ],
  'Em Análise': [
    { to: 'Entrevista', label: 'Aceitar para entrevista' },
    { to: 'Recusada', label: 'Recusar' },
  ],
  'Entrevista': [
    { to: 'Recrutamento', label: 'Aprovar para recrutamento' },
    { to: 'Exame', label: 'Aprovar a exame' },
    { to: 'Reprovada', label: 'Reprovar' },
  ],
  'Recrutamento': [
    { to: 'Aprovada', label: 'Dar como aprovado' },
    { to: 'Reprovada', label: 'Reprovar' },
  ],
  'Exame': [
    { to: 'Aprovada', label: 'Dar como aprovado' },
    { to: 'Reprovada', label: 'Reprovar' },
  ],
  'Aprovada': [],
  'Recusada': [],
  'Reprovada': [],
};

/** Decisões que obrigam a explicar o motivo ao candidato. */
export const RECRUITMENT_WITH_REASON: RecruitmentStatus[] = ['Recusada', 'Reprovada'];

/** Uma passagem de estado, para o histórico da candidatura. */
export interface RecruitmentEvent {
  id: string;
  status: RecruitmentStatus;
  /** 'estado' = passagem normal; 'anulacao' = anulou o passo anterior (volta a `status`). */
  kind?: 'estado' | 'anulacao';
  actor?: string;
  note?: string;
  createdAt?: string;
  /** Preenchido quando este passo foi anulado. */
  revertedAt?: string;
}

/** Tipos de documento que o candidato pode anexar. */
export type RecruitmentDocKind = 'identificacao' | 'carta' | 'cv' | 'formacao' | 'habilitacoes' | 'outros';

export const RECRUITMENT_DOC_LABELS: Record<RecruitmentDocKind, string> = {
  identificacao: 'Documento de Identificação',
  carta: 'Carta de Condução',
  cv: 'Curriculum Vitae (CV)',
  formacao: 'Certificados de Formação Profissional',
  habilitacoes: 'Certificados de Habilitações Académicas',
  outros: 'Outros documentos',
};

/** Um anexo da candidatura. `data` (base64) só vem quando se abre a candidatura. */
export interface RecruitmentDocument {
  index: number;
  kind: RecruitmentDocKind;
  name?: string;
  data?: string;
}

export interface RecruitmentApplication {
  id: string;
  civilianId?: string;    // civil que se candidatou (relação, se tiver conta)
  civilianName: string;   // snapshot (nome da conta)
  /** Agente provisório criado pela aprovação (removido se ela for anulada). */
  officerId?: string;
  fullName: string;       // Nome Completo
  nss: string;            // NSS / Nº Cartão de Cidadão
  age: number;            // Idade
  phone?: string;         // Contacto telefónico
  discord: string;        // Discord com #
  education: string;      // Nível Habilitacional
  presentation?: string;  // Apresentação pessoal (percurso e experiências)
  motivations: string;    // Motivações
  objectives?: string;    // Expectativas e objetivos profissionais
  experience: string;     // Experiência profissional (candidaturas antigas)
  other?: string;         // Informações complementares
  /** Anexos por tipo (identificação, carta, CV, certificados…). */
  documents?: RecruitmentDocument[];
  psychFile?: string;     // Exame Psicotécnico (ficheiro embutido; só carregado a pedido)
  docsFile?: string;      // Documentos Complementares (opcional; só carregado a pedido)
  hasPsychFile?: boolean; // flag leve (sem carregar o ficheiro)
  /** O percurso por onde a candidatura passou. */
  events?: RecruitmentEvent[];
  /** Conversa entre o candidato e o departamento. */
  messages?: ChatMessage[];
  hasDocsFile?: boolean;
  status: RecruitmentStatus;
  createdAt: string;
}

// ---- Exames de provisórios (progressão para Agente I) ----
export type ExamStatus = 'Pendente' | 'Contraproposta' | 'Agendado' | 'Recusado' | 'Concluído';
/** Veredicto do examinador. Reprovar obriga a justificar. */
export type ExamResult = 'Aprovado' | 'Reprovado';

export interface ExamRequest {
  id: string;
  officerId: string;    // agente provisório
  officerName: string;  // snapshot
  preferredAt?: string; // data/hora proposta pelo provisório
  notes?: string;
  status: ExamStatus;
  examiner?: string;    // agente examinador designado
  scheduledAt?: string; // data/hora confirmada pela supervisão
  handledBy?: string;   // supervisão que tratou
  counterAt?: string;   // data alternativa proposta pela supervisão
  counterBy?: string;   // quem a propôs
  counterNote?: string; // porquê
  result?: ExamResult;  // veredicto do examinador
  resultNote?: string;  // justificação (obrigatória ao reprovar)
  createdAt?: string;
}

// ---- Pedidos de mandado ----
export const WARRANT_KINDS = ['Captura', 'Intimação/Intimidação', 'Prisão'] as const;
export type WarrantKind = typeof WARRANT_KINDS[number];
export type WarrantStatus = 'Pendente' | 'Em Análise' | 'Aprovado' | 'Recusado' | 'Concluído';

/** Artigo do Código Penal invocado num mandado (cópia, para o documento). */
export interface WarrantArticle {
  code: string;
  title: string;
}

export interface Warrant {
  id: string;
  reference: string;      // MND-2026-0001
  officerId?: string;
  officerName: string;    // quem pediu

  subjectName: string;
  subjectBirthDate?: string;
  subjectNss?: string;

  kind: WarrantKind;
  reportRef?: string;     // n.º de relatório/incidente, escrito à mão
  occurredAt: string;

  location?: string;
  lat?: number;
  lng?: number;

  articles: WarrantArticle[];
  reason: string;
  evidence: string[];     // imagens (data URL)

  status: WarrantStatus;
  reviewedBy?: string;    // quem assinou
  reviewedAt?: string;
  reviewNote?: string;
  completedAt?: string;
  completedBy?: string;
  messages: ChatMessage[];   // conversa entre o agente e a supervisão
  createdAt?: string;
}

// ---- Medidas de coação ----
export type CoercionStatus = 'Ativa' | 'Concluída' | 'Revogada';

/** Uma apresentação do cidadão no departamento, num dia concreto. */
export interface CoercionCheckin {
  id: string;
  day: string;           // yyyy-MM-dd
  registeredBy: string;  // agente que confirmou
  note?: string;
}

/** Reunião pedida por um cidadão à supervisão. */
export type MeetingStatus = 'Pendente' | 'Confirmada' | 'Recusada' | 'Concluída';

export interface MeetingAttendee {
  id: string;
  name: string;
  rank: string;
}

export interface CivilianMeeting {
  id: string;
  civilianId: string;
  civilianName: string;
  nss: string;
  subject: string;
  reason?: string;
  preferredAt: string;
  location?: string;
  status: MeetingStatus;
  /** Membros da supervisão que confirmaram presença. */
  attendees: MeetingAttendee[];
  confirmedAt?: string;
  closedBy?: string;
  decisionNote?: string;
  /** Hora proposta em alternativa, à espera de resposta do outro lado. */
  proposedAt?: string;
  proposedBy?: string;
  proposedByName?: string;
  proposalNote?: string;
  messages: ChatMessage[];
  createdAt?: string;
}

/** Presenças da supervisão necessárias para a reunião ficar marcada. */
export const MEETING_MINIMO = 2;

/** Pedido de apoio policial a um evento ou festa. */
export type EventRequestStatus =
  'Código pedido' | 'Código emitido' | 'Pendente' | 'Aprovado' | 'Recusado';

export const EVENT_KINDS = [
  'Festa privada', 'Evento público', 'Concerto', 'Feira / Mercado', 'Prova desportiva', 'Outro'
] as const;

export interface EventRequest {
  id: string;
  reference?: string;
  civilianId: string;
  civilianName: string;
  nss: string;
  /** Estado do código dado ao balcão — o formulário só abre depois de usado. */
  codeIssuedBy?: string;
  codeIssuedAt?: string;
  codeExpiresAt?: string;
  codeUsedAt?: string;
  title?: string;
  kind?: string;
  startsAt?: string;
  endsAt?: string;
  location?: string;
  expectedPeople?: number;
  contact?: string;
  plan?: string;
  needs?: string;
  photos: string[];
  status: EventRequestStatus;
  reviewedBy?: string;
  /** Quem assina a autorização: o Chefe da Polícia. */
  signedBy?: string;
  reviewedAt?: string;
  decisionNote?: string;
  messages: ChatMessage[];
  createdAt?: string;
}

export interface CoercionMeasure {
  id: string;
  civilianId?: string;
  civilianName: string;
  nss: string;
  kind: string;          // ex.: 'Apresentação periódica'
  startDate: string;     // yyyy-MM-dd
  endDate: string;       // yyyy-MM-dd
  frequency: string;     // ex.: 'Diária'
  process?: string;      // n.º do processo judicial
  notes?: string;
  status: CoercionStatus;
  createdBy: string;
  closedBy?: string;
  checkins: CoercionCheckin[];
  createdAt?: string;
}

// ---- Sugestões de promoção ----
export type PromotionStatus = 'Em Votação' | 'Aprovada' | 'Recusada';
export type PromotionVoteValue = 'A favor' | 'Contra';

export interface PromotionVote {
  id: string;
  officerId: string;
  officerName: string;
  vote: PromotionVoteValue;
}

export interface PromotionComment {
  id: string;
  officerId?: string;
  officerName: string;
  body: string;
  createdAt?: string;
}

export interface PromotionProposal {
  id: string;
  officerId: string;
  officerName: string;
  currentRank: string;
  proposedRank: string;
  reason?: string;
  status: PromotionStatus;
  proposedBy: string;
  decidedBy?: string;
  votes: PromotionVote[];
  comments: PromotionComment[];
  createdAt?: string;
}

// ---- Certificados (formações concluídas) ----
export type CertificateKind = 'Certificado' | 'Formação';
export interface Certificate {
  id: string;
  officerId: string;    // agente a quem foi atribuído
  officerName: string;  // snapshot
  title: string;        // ex.: "Curso de Condução Táctica"
  kind: CertificateKind; // Certificado ou Formação
  description?: string;
  issuedBy: string;     // chefia/admin que emitiu
  issuedAt: string;     // data de emissão (ISO)
}

// ---- Departamento de Justiça (apoio jurídico) ----
/**
 * Cargos do DOJ, do topo para a base e por ramo: direção, foro, ministério
 * público, advocacia e AFA. 'Advogado' é o cargo antigo: não se escolhe, mas
 * continua válido para quem já estava registado com ele.
 */
export const LEGAL_ROLES = [
  'Diretor',
  'Vice-diretor',
  'Juiz-Presidente',
  'Juiz',
  'Juiz de Apelação',
  'Procurador Geral',
  'Procurador',
  'Diretora da Ordem de Advogados',
  'Advogado de Estado',
  'Diretor-AFA',
  'Vice-diretor AFA',
  'Auditor Fiscal',
] as const;
export type LegalRole = (typeof LEGAL_ROLES)[number];
export type LegalType = LegalRole | 'Advogado';
/** O que um agente pode pedir: um dos dois, ou os dois ao mesmo tempo. */
/** O que se pede num apoio jurídico. */
export type LegalNeed =
  | 'Advogado'
  | 'Procurador'
  | 'Ambos'
  | 'Advogado privado'
  | 'Advogado privado e Procurador';

export const LEGAL_NEEDS: { id: LegalNeed; label: string; desc: string }[] = [
  { id: 'Advogado', label: 'Advogado', desc: 'Um advogado do quadro para acompanhar o detido.' },
  { id: 'Procurador', label: 'Procurador', desc: 'Um procurador para o Ministério Público.' },
  { id: 'Ambos', label: 'Advogado e Procurador', desc: 'Os dois, do quadro.' },
  { id: 'Advogado privado', label: 'Advogado privado', desc: 'O advogado do próprio detido, chamado pelo nome.' },
  { id: 'Advogado privado e Procurador', label: 'Advogado privado e Procurador', desc: 'O advogado do detido e um procurador.' },
];
export type LegalStatus = 'Pendente' | 'Válido' | 'Rejeitado';

export interface LegalProfessional {
  id: string;
  fullName: string;
  barNumber: string;   // nº de cédula / ordem — usado como utilizador
  type: LegalType;
  password?: string;
  status: LegalStatus;
  reviewedBy?: string;
  mustChangePassword?: boolean; // obrigado a mudar a password no próximo login
  /** Discord ligado — obrigatório para usar o portal do foro. */
  discordId?: string;
  createdAt?: string;
}

export type LegalRequestStatus = 'Pendente' | 'Aceite' | 'Concluído';

export interface LegalRequest {
  id: string;
  reference?: string;
  officerId?: string;
  officerName: string;  // agente que requisitou
  typeNeeded: LegalNeed;
  subject: string;
  details: string;
  status: LegalRequestStatus;
  handledBy?: string;   // profissional que aceitou
  /** O detido a que o pedido diz respeito. */
  detaineeName?: string;
  detaineeNss?: string;
  /** Relatório ou incidente que deu origem ao pedido. */
  recordKind?: 'Relatório' | 'Incidente';
  recordRef?: string;
  articles: WarrantArticle[];
  /** Advogado privado do detido, quando é ele o chamado. */
  privateLawyerId?: string;
  privateLawyerName?: string;
  messages: ChatMessage[];
  createdAt?: string;
}

// ---- Pedidos de reposição de password ----
export type ResetStatus = 'Pendente' | 'Aprovado' | 'Rejeitado';

export interface PasswordResetRequest {
  id: string;
  username: string;
  officerName: string;
  status: ResetStatus;
  handledBy?: string;   // chefia que tratou
  createdAt?: string;
}

// ---- Formação de Campo (FTO) ----
// Competências alinhadas ao template oficial de Relatório FTO
export const REPORT_CATEGORIES = [
  'Avaliação Global do Turno',
  'Comunicações via Rádio',
  'Condução e Marcha de Urgência',
  'Abordagens'
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export type Recommendation = 'Satisfatório' | 'Necessita Melhorar' | 'Não Recomendado';

export interface TrainingReport {
  id: string;
  traineeId: string;
  traineeName: string;
  ftoId: string;
  ftoName: string;
  date: string;    // ISO
  patrol: string;  // ex: "Patrulha #14 · Turno Noite"
  scores: Record<ReportCategory, number>; // 1-5 por categoria
  summary: string;      // Resumo das Ocorrências (narrativa de patrulha)
  strengths: string;    // Pontos Fortes Demonstrados
  improvements: string; // Focos de Melhoria
  recommendation: Recommendation;
  /** Preenchido quando o provisório passou a agente: o relatório fica no histórico. */
  archivedAt?: string;
}

/**
 * Etiqueta de uma viatura da frota.
 *
 * Deixou de ser uma lista fechada: a supervisão gere as etiquetas no portal e
 * elas chegam do servidor. As de origem ficam como recurso de arranque.
 */
export type VehicleCategory = string;

/** Um manual alojado no Google Docs, mostrado dentro do portal. */
export interface MopDoc {
  name: string;
  url: string;
}

export const DEFAULT_VEHICLE_CATEGORIES = ['Patrulha', 'Interceção', 'SUV', 'Aéreo', 'Tático / SWAT'];

export interface Vehicle {
  id: string;
  name: string;      // model
  unit: string;      // assigned unit
  /**
   * Patente mínima para conduzir. O acesso é cumulativo: quem está acima
   * também conduz. Vazio = qualquer patente, menos o Agente Provisório.
   */
  minRank?: Rank;
  photoUrl?: string; // foto do veículo (data URL) — opcional
  category: VehicleCategory;
  topSpeed: number;  // km/h
  operation: string; // operation category
  crew: number;
  description: string;
  accent: string;    // tailwind color token for illustration
}

/** Títulos do Código Penal de Vila Aurora, pela ordem do documento. */
export const PENAL_CATEGORIES = [
  'Contra Pessoas', 'Contra Terceiros', 'Fraude', 'Contra Propriedade',
  'Administração Pública', 'Ordem Pública', 'Saúde Pública',
  'Segurança Pública', 'Rodoviário',
] as const;
export type PenalCategory = typeof PENAL_CATEGORIES[number];

/**
 * O Código distingue crime (com pena de prisão) de contraordenação (só multa);
 * "Crime Grave" separa as penas mais pesadas, para o agente ver de relance.
 */
export const PENAL_SEVERITIES = ['Contraordenação', 'Crime', 'Crime Grave'] as const;
export type PenalSeverity = typeof PENAL_SEVERITIES[number];

export interface PenalArticle {
  id?: string;         // id no servidor (para editar/eliminar)
  articleNo?: number;  // número do artigo, que dá a ordem do documento
  code: string;
  title: string;
  body?: string;       // corpo do artigo (pontos, alíneas) — texto rico
  category: PenalCategory;
  severity: PenalSeverity;
  fine: number;        // $
  jail: number;        // meses (0 = sem prisão)
}

export type AlertLevel = 'VERDE' | 'AMARELO' | 'VERMELHO';

export interface AlertState {
  level: AlertLevel;
  message: string;
  updatedBy: string;
  updatedAt: string;
}

// ---- Civis (validação) ----
export type CivilianStatus = 'Pendente' | 'Válido' | 'Rejeitado';

export interface Civilian {
  id: string;
  fullName: string;   // Nome Completo
  nss: string;        // NSS / Nº Cartão de Cidadão (único) — usado como utilizador
  password?: string;  // password da conta de cidadão (mock: texto simples)
  status: CivilianStatus;
  reviewedBy?: string; // administrador que reviu
  registeredBy?: string; // agente que o registou (fica a aguardar validação)
  mustChangePassword?: boolean; // obrigado a mudar a password no próximo login
  createdAt?: string;
  // ---- Perfil (preenchido depois, nos detalhes do civil) ----
  birthDate?: string; // Data de nascimento (yyyy-MM-dd)
  phone?: string;     // Número de telemóvel
  photoUrl?: string;  // Fotografia
}

/**
 * Link de uma gravação de bodycam (Medal, Outplayed…) submetida por um agente.
 * A supervisão vê as de todo o efetivo; um agente vê apenas as suas.
 */
/** Para que serve a gravação — decide também quem a pode ver. */
export const BODYCAM_KINDS = ['Incidente/Relatório', 'Investigação', 'Assuntos Internos'] as const;
export type BodycamKind = typeof BODYCAM_KINDS[number];

export interface Bodycam {
  id: string;
  officerId?: string;
  officerName: string;
  kind: BodycamKind;   // as de investigação abrem-se à Unidade de Investigação
  title?: string;      // como identificar a gravação de relance
  url?: string;        // link externo (Medal, Outplayed…)
  fileUrl?: string;    // ou ficheiro carregado para o portal
  fileName?: string;
  fileSize?: number;   // bytes
  mime?: string;
  hasIncident: boolean;   // há ocorrência associada?
  incidentNote?: string;  // qual (texto livre)
  createdAt?: string;
}

/** Aviso do portal dirigido a um agente. */
export interface AppNotification {
  id: string;
  kind: string;      // assunto: queixa, apreensao, ausencia…
  title: string;
  body?: string;
  link?: string;     // secção do dashboard a abrir
  readAt?: string;
  createdAt?: string;
}

/** Registos ligados a um civil — mostrado antes de o apagar. */
export interface CivilianImpact {
  vehicles: number;
  complaints: number;
  impounds: number;
  appointments: number;
  applications: number;
}

/**
 * Carro de civil (registo automóvel). Existe por si, independentemente das
 * apreensões: pode não ter dono conhecido e guarda observações dos agentes.
 */
/** Um veículo de civil é um carro ou um motociclo. */
export type CivilianVehicleKind = 'Carro' | 'Motociclo';

export interface CivilianVehicle {
  kind?: CivilianVehicleKind;
  /** Motociclo a circular sem chapa — a matrícula deixa de o identificar. */
  noPlate?: boolean;
  id: string;
  plate: string;        // Matrícula (forma canónica: letras e dígitos)
  make?: string;        // Marca
  model?: string;       // Modelo
  color?: string;       // Cor
  ownerId?: string;     // Civil dono (pode não existir)
  notes?: string;       // Observações
  impoundCount: number; // Quantas vezes foi apreendido
  // Só vêm no detalhe (GET de um carro):
  ownerName?: string;
  ownerNss?: string;
  impounds?: ImpoundedVehicle[];
}

// ---- Registo de atividade / auditoria ----
export type AuditActorType = 'agente' | 'civil' | 'foro' | 'visitante' | 'sistema';

export interface AuditLog {
  id: string;
  actor: string;      // quem fez (nome, como estava no momento)
  actorType?: AuditActorType;
  actorId?: string;
  action: string;     // Criou / Atualizou / Eliminou / Entrou / Acesso negado…
  entity: string;     // Agente / Queixa / Sessão / ...
  entityId?: string;
  entityLabel?: string; // como se identifica o registo (referência, nome…)
  detail: string;     // resumo legível
  /** O que mudou, campo a campo. */
  changes?: Record<string, { de: unknown; para: unknown }>;
  ip?: string;
  userAgent?: string;
  method?: string;
  path?: string;
  /** Id comum a todas as linhas da mesma ação. */
  requestId?: string;
  createdAt: string;
}

/** Filtros do registo de atividade (todos opcionais). */
export interface AuditFilters {
  q?: string;
  action?: string;
  entity?: string;
  actorType?: AuditActorType | '';
  actorId?: string;
  entityId?: string;
  requestId?: string;
  from?: string;
  to?: string;
}

/** Uma página do registo de atividade, com as opções dos filtros. */
export interface AuditPage {
  items: AuditLog[];
  total: number;
  page: number;
  lastPage: number;
  perPage: number;
  retentionDays: number;
  actions: string[];
  entities: string[];
  fields: Record<string, string>;
}

// ---- Queixas / Tickets ----
/**
 * A queixa nasce como pedido de código: o cidadão pede-o no portal, um agente
 * atende-o ao balcão e dita-lho, e só com ele o formulário abre. Os três
 * últimos estados são os da queixa já escrita.
 */
export type ComplaintStatus = 'Código pedido' | 'Código emitido' | 'Aberta' | 'Em Análise' | 'Resolvida';

/** Estados em que a queixa já existe como queixa. */
export const COMPLAINT_OPEN_STATES: ComplaintStatus[] = ['Aberta', 'Em Análise', 'Resolvida'];

export const COMPLAINT_CATEGORIES = [
  'Roubo / Furto',
  'Agressão',
  'Vandalismo',
  'Acidente de Viação',
  'Ruído / Ordem Pública',
  'Outro'
] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export interface Complaint {
  messages?: ChatMessage[];   // conversa entre o cidadão e os agentes
  id: string;
  reference?: string;     // identificador público (ex.: QX-00012) — dado ao cidadão
  civilianId?: string;    // civil associado (relação)
  civilianName: string;
  nss: string;
  subject: string;
  category: string;
  /** Descrição escrita pelo cidadão, com formatação simples (HTML limpo). */
  description: string;
  status: ComplaintStatus;
  registeredBy?: string;  // agente que atendeu o cidadão ao balcão
  /** Código do balcão: até quando vale e se já foi usado. */
  codeExpiresAt?: string;
  codeIssuedBy?: string;
  codeUsedAt?: string;
  response?: string;      // resposta do agente ao cidadão
  respondedBy?: string;   // agente que respondeu
  createdAt: string;
}

// ---- Veículos Apreendidos ----
export interface ImpoundedVehicle {
  id: string;
  make: string;        // Marca
  model: string;       // Modelo
  plate: string;       // Matrícula
  color: string;       // Cor
  reason: string;      // Motivo da apreensão
  seats: number;       // Lotação
  officer: string;     // Agente responsável
  impoundedAt: string; // Data e hora da apreensão (ISO)
  releaseAt: string;   // Data/hora em que pode ser desaprendida (ISO)
  ownerId?: string;    // civil dono do veículo (relação)
  ownerName?: string;  // nome do dono (snapshot)
  ownerNss?: string;   // NSS do dono (snapshot)
}

// ---- Marcações de levantamento (desapreender) ----
export type AppointmentStatus = 'Pendente' | 'Contraproposta' | 'Confirmada' | 'Concluída' | 'Rejeitada';

/** Uma mensagem de conversa — serve as marcações e as queixas. */
export interface ChatMessage {
  id: string;
  /** De quem é a mensagem: 'Agente', 'Cidadão' ou 'Supervisão'. */
  sender: string;
  senderName: string;
  body?: string;      // texto — opcional quando é só imagem
  imageUrl?: string;  // imagem embutida (data URL)
  createdAt?: string;
}

/** @deprecated Usa ChatMessage — fica pelo nome antigo para não partir imports. */
export type AppointmentMessage = ChatMessage;

export interface Appointment {
  id: string;
  impoundId: string;    // veículo apreendido a levantar
  plate: string;        // matrícula (snapshot)
  nss: string;          // NSS do civil que marca
  civilianName: string; // nome do civil (snapshot)
  scheduledAt: string;  // data/hora marcada (ISO)
  status: AppointmentStatus;
  officerId?: string;   // agente que aceitou a marcação
  officerName?: string; // patente + nome, para o cidadão saber com quem trata
  counterAt?: string;   // hora sugerida pelo agente
  counterNote?: string;
  messages: AppointmentMessage[];
  createdAt?: string;
}
