import {
  Officer, Vehicle, PenalArticle, AlertState, TrainingReport,
  Civilian, Complaint, ImpoundedVehicle, Appointment,
  LegalProfessional, LegalRequest, PatrolReport, AgentAsset
} from '../models/models';

export const OFFICERS: Officer[] = [
  { id: 'o-001', uid: "VA-49FA0B52", name: "Beatriz Lobato", rank: "Sargento", badge: "108", division: "Chefia", units: ["Chefia"], status: "EM SERVIÇO", photo: "#c8952b", isFTO: true, joined: "2024-01-10", role: "agent", username: "beatriz.lobato", email: "beatriz.lobato@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Sargento da Divisão de Chefia do DPVA." },
  { id: 'o-002', uid: "VA-AEBD0725", name: "Helena Matos", rank: "Chefe", badge: "101", division: "Chefia", units: ["Chefia"], status: "EM SERVIÇO", photo: "#1c3160", isFTO: true, joined: "2024-01-10", role: "agent", username: "helena.matos", email: "helena.matos@dpva.rp", password: 'dpva123', bio: "Chefe da Divisão de Chefia do DPVA." },
  { id: 'o-003', uid: "VA-C4A8A6CA", name: "Duarte Quintela", rank: "Chefe", badge: "102", division: "Chefia", units: ["Chefia"], status: "EM SERVIÇO", photo: "#152443", isFTO: true, joined: "2024-01-10", role: "agent", username: "duarte.quintela", email: "duarte.quintela@dpva.rp", password: 'dpva123', bio: "Chefe da Divisão de Chefia do DPVA." },
  { id: 'o-004', uid: "VA-AFB273AF", name: "Marta Seabra", rank: "Tenente", badge: "105", division: "Chefia", units: ["Chefia"], status: "EM SERVIÇO", photo: "#0f1a30", isFTO: true, joined: "2024-01-10", role: "agent", username: "marta.seabra", email: "marta.seabra@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Tenente da Divisão de Chefia do DPVA." },
  { id: 'o-005', uid: "VA-BE2D4902", name: "Tomás Albergaria", rank: "Tenente", badge: "106", division: "Chefia", units: ["Chefia"], status: "EM SERVIÇO", photo: "#c8952b", isFTO: true, joined: "2024-01-10", role: "agent", username: "tomas.albergaria", email: "tomas.albergaria@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Tenente da Divisão de Chefia do DPVA." },
  { id: 'o-006', uid: "VA-F37DF10D", name: "Raul Fontoura", rank: "Sargento", badge: "107", division: "Chefia", units: ["Chefia"], status: "EM SERVIÇO", photo: "#1c3160", isFTO: true, joined: "2024-01-10", role: "agent", username: "raul.fontoura", email: "raul.fontoura@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Sargento da Divisão de Chefia do DPVA." },
  { id: 'o-007', uid: "VA-60CD162D", name: "Nuno Carrilho", rank: "Coordenador", badge: "112", division: "Chefia", units: ["Chefia","Investigação","Tático"], status: "EM SERVIÇO", photo: "#152443", isFTO: true, joined: "2024-01-10", role: "admin", username: "nuno.carrilho", email: "nuno.carrilho@dpva.rp", password: 'dpva123', bio: "Coordenador da Divisão de Chefia do DPVA." },
  { id: 'o-008', uid: "VA-6D7CB689", name: "Leonor Brandão", rank: "Coordenador", badge: "113", division: "Chefia", units: ["Chefia"], status: "EM SERVIÇO", photo: "#0f1a30", isFTO: true, joined: "2024-01-10", role: "agent", username: "leonor.brandao", email: "leonor.brandao@dpva.rp", password: 'dpva123', bio: "Coordenador da Divisão de Chefia do DPVA." },
  { id: 'o-009', uid: "VA-A61CAB38", name: "Diego Navarro", rank: "Agente Principal I", badge: "143", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#c8952b", isFTO: true, joined: "2024-01-10", role: "agent", username: "diego.navarro", email: "diego.navarro@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-010', uid: "VA-0EFF31FD", name: "Erik Lindqvist", rank: "Agente Principal I", badge: "150", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#1c3160", isFTO: true, joined: "2024-01-10", role: "agent", username: "erik.lindqvist", email: "erik.lindqvist@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-011', uid: "VA-0F13D57E", name: "Ricardo Peixoto", rank: "Agente Principal I", badge: "151", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#152443", isFTO: true, joined: "2024-01-10", role: "agent", username: "ricardo.peixoto", email: "ricardo.peixoto@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-012', uid: "VA-54E26CEB", name: "Gonçalo Teixeira", rank: "Agente Principal I", badge: "160", division: "Patrulha", units: ["Patrulha"], status: "FORA DE SERVIÇO", photo: "#0f1a30", isFTO: true, joined: "2024-01-10", role: "agent", username: "goncalo.teixeira", email: "goncalo.teixeira@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-013', uid: "VA-C354F773", name: "Filipe Amaral", rank: "Agente Principal I", badge: "161", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#c8952b", isFTO: true, joined: "2024-01-10", role: "agent", username: "filipe.amaral", email: "filipe.amaral@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-014', uid: "VA-84AF68AF", name: "Mateo Ribeiro", rank: "Agente Principal I", badge: "162", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#1c3160", isFTO: true, joined: "2024-01-10", role: "agent", username: "mateo.ribeiro", email: "mateo.ribeiro@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-015', uid: "VA-FEEF4402", name: "Zé Carvalhal", rank: "Agente Principal I", badge: "163", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#152443", isFTO: true, joined: "2024-01-10", role: "agent", username: "ze.carvalhal", email: "ze.carvalhal@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-016', uid: "VA-C49537B0", name: "Artur Meireles", rank: "Agente Principal I", badge: "164", division: "Patrulha", units: ["Patrulha"], status: "FORA DE SERVIÇO", photo: "#0f1a30", isFTO: true, joined: "2024-01-10", role: "agent", username: "artur.meireles", email: "artur.meireles@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-017', uid: "VA-90E490E4", name: "Vasco Pestana", rank: "Agente Principal I", badge: "165", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#c8952b", isFTO: true, joined: "2024-01-10", role: "agent", username: "vasco.pestana", email: "vasco.pestana@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-018', uid: "VA-2AFEBBEF", name: "Greta Hoffmann", rank: "Agente Principal I", badge: "166", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#1c3160", isFTO: true, joined: "2024-01-10", role: "agent", username: "greta.hoffmann", email: "greta.hoffmann@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-019', uid: "VA-E6A052B8", name: "Nathan Brooks", rank: "Agente Principal I", badge: "167", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#152443", isFTO: true, joined: "2024-01-10", role: "agent", username: "nathan.brooks", email: "nathan.brooks@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Principal I da Divisão de Patrulha do DPVA." },
  { id: 'o-020', uid: "VA-6713BB0E", name: "Caio Moreira", rank: "Agente I", badge: "168", division: "Patrulha", units: ["Patrulha","Unidade de Trânsito"], status: "EM SERVIÇO", photo: "#0f1a30", joined: "2024-01-10", role: "agent", username: "caio.moreira", email: "caio.moreira@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-021', uid: "VA-1EA2ED85", name: "Hugo Barreiros", rank: "Agente I", badge: "169", division: "Patrulha", units: ["Patrulha"], status: "FORA DE SERVIÇO", photo: "#c8952b", joined: "2024-01-10", role: "agent", username: "hugo.barreiros", email: "hugo.barreiros@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-022', uid: "VA-4A82C3B5", name: "André Falcão", rank: "Agente I", badge: "170", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#1c3160", joined: "2024-01-10", role: "agent", username: "andre.falcao", email: "andre.falcao@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-023', uid: "VA-812A7B9E", name: "Tiago Rebelo", rank: "Agente I", badge: "171", division: "Patrulha", units: ["Patrulha"], status: "FORA DE SERVIÇO", photo: "#152443", joined: "2024-01-10", role: "agent", username: "tiago.rebelo", email: "tiago.rebelo@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-024', uid: "VA-5029A346", name: "Daniel Ashford", rank: "Agente I", badge: "172", division: "Patrulha", units: ["Patrulha"], status: "FORA DE SERVIÇO", photo: "#0f1a30", joined: "2024-01-10", role: "agent", username: "daniel.ashford", email: "daniel.ashford@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-025', uid: "VA-1EAE0CD4", name: "Rui Saldanha", rank: "Agente I", badge: "173", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#c8952b", joined: "2024-01-10", role: "agent", username: "rui.saldanha", email: "rui.saldanha@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-026', uid: "VA-5A090AAB", name: "Samuel Prates Lacerda", rank: "Agente I", badge: "174", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#1c3160", joined: "2024-01-10", role: "agent", username: "samuel.lacerda", email: "samuel.lacerda@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-027', uid: "VA-4BBD784F", name: "Olivia Grant", rank: "Agente I", badge: "175", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#152443", joined: "2024-01-10", role: "agent", username: "olivia.grant", email: "olivia.grant@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-028', uid: "VA-BE9F3D39", name: "Bernardo Cunha", rank: "Agente I", badge: "176", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#0f1a30", joined: "2024-01-10", role: "agent", username: "bernardo.cunha", email: "bernardo.cunha@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-029', uid: "VA-66D911F4", name: "Ethan Reyes", rank: "Agente I", badge: "177", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#c8952b", joined: "2024-01-10", role: "agent", username: "ethan.reyes", email: "ethan.reyes@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-030', uid: "VA-ADB8F8E7", name: "Lucas Vidal", rank: "Agente I", badge: "178", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#1c3160", joined: "2024-01-10", role: "agent", username: "lucas.vidal", email: "lucas.vidal@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-031', uid: "VA-EB985ADC", name: "Owen Fletcher", rank: "Agente I", badge: "190", division: "Patrulha", units: ["Patrulha"], status: "FORA DE SERVIÇO", photo: "#152443", joined: "2024-01-10", role: "agent", username: "owen.fletcher", email: "owen.fletcher@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-032', uid: "VA-AAA1E80D", name: "Joel Macedo", rank: "Agente I", badge: "191", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#0f1a30", joined: "2024-01-10", role: "agent", username: "joel.macedo", email: "joel.macedo@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente I da Divisão de Patrulha do DPVA." },
  { id: 'o-033', uid: "VA-C5D1420E", name: "Afonso Tavares", rank: "Agente Provisório", badge: "192", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#c8952b", isProvisional: true, joined: "2024-01-10", role: "agent", username: "afonso.tavares", email: "afonso.tavares@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Provisório da Divisão de Patrulha do DPVA." },
  { id: 'o-034', uid: "VA-F7887FCD", name: "Rafael Gouveia", rank: "Agente Provisório", badge: "193", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#1c3160", isProvisional: true, joined: "2024-01-10", role: "agent", username: "rafael.gouveia", email: "rafael.gouveia@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Provisório da Divisão de Patrulha do DPVA." },
  { id: 'o-035', uid: "VA-2F0F2FB7", name: "Noah Whitfield", rank: "Agente Provisório", badge: "194", division: "Patrulha", units: ["Patrulha"], status: "EM SERVIÇO", photo: "#152443", isProvisional: true, joined: "2024-01-10", role: "agent", username: "noah.whitfield", email: "noah.whitfield@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Provisório da Divisão de Patrulha do DPVA." },
  { id: 'o-036', uid: "VA-055CA0D8", name: "Luca Benedetti", rank: "Agente Provisório", badge: "195", division: "Patrulha", units: ["Patrulha"], status: "FORA DE SERVIÇO", photo: "#0f1a30", isProvisional: true, joined: "2024-01-10", role: "agent", username: "luca.benedetti", email: "luca.benedetti@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Provisório da Divisão de Patrulha do DPVA." },
  { id: 'o-037', uid: "VA-4B2083B6", name: "Vicente Lopes", rank: "Agente Provisório", badge: "197", division: "Patrulha", units: ["Patrulha"], status: "FORA DE SERVIÇO", photo: "#c8952b", isProvisional: true, joined: "2024-01-10", role: "agent", username: "vicente.lopes", email: "vicente.lopes@dpva.rp", password: 'dpva123', mustChangePassword: true, bio: "Agente Provisório da Divisão de Patrulha do DPVA." },
];

export const VEHICLES: Vehicle[] = [
  {
    id: 'v-001', name: 'Vapid Stanier — Viatura de Patrulha', unit: 'Divisão de Patrulha',
    category: 'Patrulha', topSpeed: 210, operation: 'Resposta geral / Proximidade', crew: 2,
    accent: '#3b82f6',
    description: 'Viatura padrão de patrulha urbana. Equipada com rádio digital, computador de bordo e barra de luzes LED.'
  },
  {
    id: 'v-002', name: 'Bravado Buffalo — Unidade Intercetora', unit: 'Patrulha de Autoestrada',
    category: 'Interceção', topSpeed: 265, operation: 'Perseguição / Interceção', crew: 2,
    accent: '#e6b64c',
    description: 'Unidade de alto desempenho para perseguições e interceção rodoviária. Motor V8 e suspensão reforçada.'
  },
  {
    id: 'v-003', name: 'Declasse Granger — SUV de Patrulha', unit: 'Divisão de Patrulha',
    category: 'SUV', topSpeed: 185, operation: 'Patrulha / Transporte', crew: 2,
    accent: '#22c55e',
    description: 'SUV de patrulha para terrenos difíceis e transporte de equipa.'
  },
  {
    id: 'v-004', name: 'Buckingham Maverick — Helicóptero', unit: 'Unidade Aérea "Águia 1"',
    category: 'Aéreo', topSpeed: 250, operation: 'Vigilância aérea / Apoio', crew: 3,
    accent: '#38bdf8',
    description: 'Helicóptero de patrulha com câmara térmica, holofote e ligação de vídeo em direto ao comando.'
  },
  {
    id: 'v-005', name: 'Brute Riot — Tático / SWAT', unit: 'Unidade Tática (SWAT)',
    category: 'Tático / SWAT', topSpeed: 140, operation: 'Intervenção de alto risco', crew: 8,
    accent: '#ef4444',
    description: 'Veículo blindado de intervenção. Transporte de equipa tática, aríete frontal e proteção balística.'
  },
  {
    id: 'v-006', name: 'Ubermacht Sentinel — Viatura Descaracterizada', unit: 'Divisão de Investigação',
    category: 'Interceção', topSpeed: 240, operation: 'Vigilância / Investigação', crew: 2,
    accent: '#94a3b8',
    description: 'Viatura descaracterizada para vigilância e operações de investigação discretas.'
  }
];

export const PENAL_CODE: PenalArticle[] = [
  { code: 'Art. 1.º', articleNo: 1, title: 'Agressão', category: 'Contra Pessoas', severity: 'Crime', fine: 1200, jail: 8 },
  { code: 'Art. 3.º', articleNo: 3, title: 'Homicídio Qualificado', category: 'Contra Pessoas', severity: 'Crime Grave', fine: 15000, jail: 70 },
  { code: 'Art. 9.º', articleNo: 9, title: 'Roubo', category: 'Contra Terceiros', severity: 'Crime', fine: 2000, jail: 15 },
  { code: 'Art. 10.º', articleNo: 10, title: 'Assalto à Mão Armada', category: 'Contra Terceiros', severity: 'Crime Grave', fine: 7500, jail: 35 },
  { code: 'Art. 14.º', articleNo: 14, title: 'Falsificação de Documentos', category: 'Fraude', severity: 'Crime', fine: 2500, jail: 12 },
  { code: 'Art. 18.º', articleNo: 18, title: 'Invasão de Propriedade', category: 'Contra Propriedade', severity: 'Crime', fine: 750, jail: 4 },
  { code: 'Art. 22.º', articleNo: 22, title: 'Fuga à Autoridade', category: 'Administração Pública', severity: 'Crime', fine: 1500, jail: 10 },
  { code: 'Art. 29.º', articleNo: 29, title: 'Tentativa', category: 'Ordem Pública', severity: 'Contraordenação', fine: 0, jail: 0 },
  { code: 'Art. 32.º', articleNo: 32, title: 'Tráfico de Estupefacientes', category: 'Saúde Pública', severity: 'Crime Grave', fine: 9000, jail: 35 },
  { code: 'Art. 35.º', articleNo: 35, title: 'Posse de Arma Proibida', category: 'Segurança Pública', severity: 'Crime Grave', fine: 6000, jail: 30 },
  { code: 'Art. 39.º', articleNo: 39, title: 'Excesso de Velocidade', category: 'Rodoviário', severity: 'Contraordenação', fine: 350, jail: 0 },
  { code: 'Art. 42.º', articleNo: 42, title: 'Condução Perigosa', category: 'Rodoviário', severity: 'Crime', fine: 1500, jail: 8 }
];

export const TRAINING_REPORTS: TrainingReport[] = [
  {
    id: 'r-001', traineeId: 'o-033', traineeName: 'Afonso Tavares',
    ftoId: 'o-001', ftoName: 'Sgt. Beatriz Lobato',
    date: '2026-07-28T22:10:00', patrol: 'Patrulha #14 · Turno Noite',
    scores: {
      'Avaliação Global do Turno': 4, 'Comunicações via Rádio': 4,
      'Condução e Marcha de Urgência': 4, 'Abordagens': 4
    },
    summary: 'Turno com duas paragens de trânsito e apoio a uma ocorrência de furto. Sem incidentes de maior.',
    strengths: 'Excelente domínio do código penal e comunicação rádio clara. Manteve a calma numa paragem de risco.',
    improvements: 'Precisa de melhorar o posicionamento tático em abordagens a veículos.',
    recommendation: 'Satisfatório'
  },
  {
    id: 'r-002', traineeId: 'o-033', traineeName: 'Afonso Tavares',
    ftoId: 'o-009', ftoName: 'Principal Diego Navarro',
    date: '2026-08-01T15:40:00', patrol: 'Patrulha #09 · Turno Tarde',
    scores: {
      'Avaliação Global do Turno': 5, 'Comunicações via Rádio': 5,
      'Condução e Marcha de Urgência': 5, 'Abordagens': 4
    },
    summary: 'Perseguição controlada a veículo em fuga, concluída com detenção segura. Boa coordenação com a central.',
    strengths: 'Grande evolução na condução e no posicionamento. Liderou uma detenção com segurança.',
    improvements: 'Continuar a ganhar confiança na tomada de decisão sob pressão.',
    recommendation: 'Satisfatório'
  },
  {
    id: 'r-003', traineeId: 'o-034', traineeName: 'Rafael Gouveia',
    ftoId: 'o-001', ftoName: 'Sgt. Beatriz Lobato',
    date: '2026-08-04T09:20:00', patrol: 'Patrulha #21 · Turno Manhã',
    scores: {
      'Avaliação Global do Turno': 3, 'Comunicações via Rádio': 2,
      'Condução e Marcha de Urgência': 2, 'Abordagens': 3
    },
    summary: 'Patrulha de rotina no centro. Dificuldades nos códigos rádio e na marcha de urgência.',
    strengths: 'Boa atitude e vontade de aprender. Trabalha bem em equipa.',
    improvements: 'Rever procedimentos rádio (códigos) e condução em perseguição. Necessita mais horas de patrulha.',
    recommendation: 'Necessita Melhorar'
  }
];

export const CIVILIANS: Civilian[] = [
  { id: 'c-001', fullName: 'Carlos Mendes', nss: '10023456', password: 'civil123', status: 'Válido', reviewedBy: 'Coordenador Nuno Carrilho', createdAt: '2026-07-20T10:00:00' },
  { id: 'c-002', fullName: 'Inês Rocha', nss: '10088231', password: 'civil123', status: 'Válido', reviewedBy: 'Coordenador Nuno Carrilho', createdAt: '2026-07-25T14:30:00' },
  { id: 'c-003', fullName: 'Paulo Ferreira', nss: '10099887', password: 'civil123', status: 'Pendente', createdAt: '2026-08-05T18:45:00' }
];

export const COMPLAINTS: Complaint[] = [
  {
    id: 'q-001', reference: 'QX-00001', civilianId: 'c-001', civilianName: 'Carlos Mendes', nss: '10023456',
    subject: 'Assalto na zona portuária', category: 'Roubo / Furto',
    description: 'Fui abordado por dois indivíduos armados perto do cais 4 que levaram a minha carteira e telemóvel.',
    status: 'Aberta', registeredBy: 'Sargento Beatriz Lobato', createdAt: '2026-08-05T21:10:00'
  },
  {
    id: 'q-002', reference: 'QX-00002', civilianId: 'c-002', civilianName: 'Inês Rocha', nss: '10088231',
    subject: 'Veículo abandonado a bloquear garagem', category: 'Ruído / Ordem Pública',
    description: 'Há um carro parado há três dias em frente à minha garagem, impossível sair.',
    status: 'Em Análise', response: 'Uma patrulha foi destacada para verificar o veículo.', respondedBy: 'Agente Caio Moreira', registeredBy: 'Agente Caio Moreira', createdAt: '2026-08-06T09:05:00'
  }
];

export const IMPOUNDED_VEHICLES: ImpoundedVehicle[] = [
  { id: 'i-001', make: 'Vapid', model: 'Dominator', plate: 'VA-45-ZK', color: 'Preto', reason: 'Condução perigosa e fuga à autoridade', seats: 2, officer: 'Sgt. Beatriz Lobato', impoundedAt: '2026-08-04T23:15:00', releaseAt: '2026-08-07T23:15:00', ownerId: 'c-001', ownerName: 'Carlos Mendes', ownerNss: '10023456' },
  { id: 'i-002', make: 'Bravado', model: 'Banshee', plate: 'VA-12-TR', color: 'Vermelho', reason: 'Excesso de velocidade reincidente', seats: 2, officer: 'Agente Caio Moreira', impoundedAt: '2026-08-05T17:40:00', releaseAt: '2026-08-08T17:40:00', ownerId: 'c-002', ownerName: 'Inês Rocha', ownerNss: '10088231' },
  { id: 'i-003', make: 'Declasse', model: 'Sabre', plate: 'VA-88-QW', color: 'Azul', reason: 'Veículo usado em assalto (apreensão para perícia)', seats: 4, officer: 'Tenente Marta Seabra', impoundedAt: '2026-08-06T02:20:00', releaseAt: '2026-08-13T02:20:00' }
];

export const APPOINTMENTS: Appointment[] = [
  { id: 'a-001', impoundId: 'i-002', plate: 'VA-12-TR', nss: '10088231', civilianName: 'Inês Rocha', scheduledAt: '2026-08-09T10:30:00', status: 'Pendente', messages: [], createdAt: '2026-08-06T12:00:00' }
];

export const LEGAL_PROFESSIONALS: LegalProfessional[] = [
  { id: 'j-001', fullName: 'Dra. Helena Vaz', barNumber: 'ADV-2201', type: 'Advogado', password: 'juri123', status: 'Válido', reviewedBy: 'Coordenador Nuno Carrilho', createdAt: '2026-07-22T10:00:00' },
  { id: 'j-002', fullName: 'Dr. Miguel Antunes', barNumber: 'PROC-1180', type: 'Procurador', password: 'juri123', status: 'Válido', reviewedBy: 'Coordenador Nuno Carrilho', createdAt: '2026-07-28T09:30:00' },
  { id: 'j-003', fullName: 'Dra. Sofia Nunes', barNumber: 'ADV-2255', type: 'Advogado', password: 'juri123', status: 'Pendente', createdAt: '2026-08-06T16:10:00' }
];

export const LEGAL_REQUESTS: LegalRequest[] = [
  { id: 'lr-001', officerName: 'Agente Caio Moreira', typeNeeded: 'Advogado', subject: 'Assistência em interrogatório', details: 'Detido pede acompanhamento por advogado antes do interrogatório na esquadra central.', status: 'Pendente', articles: [], messages: [], createdAt: '2026-08-06T20:15:00' },
  { id: 'lr-002', officerName: 'Sgt. Beatriz Lobato', typeNeeded: 'Procurador', subject: 'Autorização de busca', details: 'Necessária validação de procurador para mandado de busca à zona portuária.', status: 'Aceite', handledBy: 'Dr. Miguel Antunes', articles: [], messages: [], createdAt: '2026-08-06T14:00:00' }
];

export const PATROL_REPORTS: PatrolReport[] = [
  {
    id: 'pp-001', officerName: 'Caio Moreira',
    entryAt: '2026-08-06T20:00:00', exitAt: '2026-08-06T23:30:00',
    patrolType: 'Normal', zone: 'Centro / Zona Portuária', zoneX: 44, zoneY: 58,
    vehicles: 'Vapid Stanier — Viatura de Patrulha',
    description: 'Turno tranquilo. Três paragens de trânsito e apoio a uma ocorrência de furto.',
    createdAt: '2026-08-06T23:35:00'
  },
  {
    id: 'pp-002', officerName: 'Beatriz Lobato',
    entryAt: '2026-08-05T14:00:00', exitAt: '2026-08-05T18:10:00',
    patrolType: 'Trânsito (Interceptor)', zone: 'Autoestrada Costeira', zoneX: 70, zoneY: 30,
    vehicles: 'Bravado Buffalo — Unidade Intercetora',
    description: 'Perseguição a veículo em fuga na autoestrada, concluída com detenção.',
    createdAt: '2026-08-05T18:15:00'
  }
];

export const DEFAULT_ALERT: AlertState = {
  level: 'AMARELO',
  message: 'Atividade criminosa moderada reportada na zona portuária. Reforço de patrulhas em curso.',
  updatedBy: 'Coordenador Nuno Carrilho',
  updatedAt: '2026-08-06T08:15:00'
};

// ---- Inventário de exemplo dos agentes ----
export const AGENT_ASSETS: AgentAsset[] = [
  { id: 'as-001', officerId: 'o-020', officerName: 'Agente I Caio Moreira', kind: 'Veículo', buyer: 'Departamento', purchaseDate: '2025-11-02', status: 'Ativo', model: 'Vapid Stanier', plate: 'VA-14-WS', unit: 'Unidade de Patrulha' },
  { id: 'as-002', officerId: 'o-020', officerName: 'Agente I Caio Moreira', kind: 'Arma', buyer: 'Departamento', purchaseDate: '2025-11-02', status: 'Ativo', weaponClass: 'I', model: 'Glock 19', serial: 'GLK-19-00841' },
  { id: 'as-003', officerId: 'o-020', officerName: 'Agente I Caio Moreira', kind: 'Equipamento', buyer: 'Departamento', purchaseDate: '2025-11-02', status: 'Ativo', gearType: 'Tazer', serial: 'TZR-2231' },
  { id: 'as-004', officerId: 'o-009', officerName: 'Agente Principal I Diego Navarro', kind: 'Arma', buyer: 'Agente', purchaseDate: '2026-01-15', status: 'Roubado', weaponClass: 'III', model: 'Colt M4A1', serial: 'M4A1-77120' }
];
