import { Routes } from '@angular/router';
import { authGuard, adminGuard, ftoGuard, onDutyGuard, guestGuard, homeGuard, civilianOnlyGuard, discordGuard } from './core/guards/guards';

const paginas: Routes = [
  { path: '', canActivate: [homeGuard], loadComponent: () => import('./pages/home/home.component').then((m) => m.HomeComponent), title: 'Início — DPVA' },
  { path: 'frota', loadComponent: () => import('./pages/fleet/fleet.component').then((m) => m.FleetComponent), title: 'Frota — DPVA' },
  { path: 'efetivo', loadComponent: () => import('./pages/roster/roster.component').then((m) => m.RosterComponent), title: 'Corpo de Agentes — DPVA' },
  { path: 'efetivo/:id', loadComponent: () => import('./pages/officer-detail/officer-detail.component').then((m) => m.OfficerDetailComponent), title: 'Perfil de Agente — DPVA' },
  { path: 'recrutamento', loadComponent: () => import('./pages/recruitment/recruitment.component').then((m) => m.RecruitmentComponent), title: 'Recrutamento — DPVA' },
  { path: 'cidadao', loadComponent: () => import('./pages/civilian/civilian.component').then((m) => m.CivilianComponent), title: 'Portal do Cidadão — DPVA' },
  { path: 'juridico', canActivate: [discordGuard], loadComponent: () => import('./pages/legal/legal.component').then((m) => m.LegalComponent), title: 'Portal Jurídico — DPVA' },
  { path: 'codigo-penal', loadComponent: () => import('./pages/penal-code/penal-code.component').then((m) => m.PenalCodeComponent), title: 'Código Penal — DPVA' },
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/login/login.component').then((m) => m.LoginComponent), title: 'Acesso de Agentes — DPVA' },
  { path: 'agente', canActivate: [discordGuard, onDutyGuard], loadComponent: () => import('./pages/agent-dashboard/agent-dashboard.component').then((m) => m.AgentDashboardComponent), title: 'Dashboard do Agente — DPVA' },
  { path: 'fto', canActivate: [discordGuard, onDutyGuard, ftoGuard], loadComponent: () => import('./pages/fto/fto.component').then((m) => m.FtoComponent), title: 'Portal FTO — DPVA' },
  { path: 'sem-acesso', loadComponent: () => import('./pages/access-denied/access-denied.component').then((m) => m.AccessDeniedComponent), title: 'Acesso Restrito — DPVA' },
  { path: 'mudar-password', canActivate: [authGuard], loadComponent: () => import('./pages/change-password/change-password.component').then((m) => m.ChangePasswordComponent), title: 'Mudar Password — DPVA' },
  { path: 'admin', canActivate: [discordGuard, adminGuard], loadComponent: () => import('./pages/admin/admin.component').then((m) => m.AdminComponent), title: 'Painel de Comando — DPVA' },
  { path: '404', loadComponent: () => import('./pages/not-found/not-found.component').then((m) => m.NotFoundComponent), title: 'Página não encontrada — DPVA' },
  { path: '**', loadComponent: () => import('./pages/not-found/not-found.component').then((m) => m.NotFoundComponent), title: 'Página não encontrada — DPVA' }
];

/**
 * O cidadão com sessão iniciada fica fechado no seu portal.
 *
 * A guarda entra em todas as rotas menos a dele, para não haver uma página que
 * escape por esquecimento quando se acrescentar a próxima.
 */
export const routes: Routes = paginas.map((rota) =>
  rota.path === 'cidadao'
    ? rota
    : { ...rota, canActivate: [civilianOnlyGuard, ...(rota.canActivate ?? [])] }
);
