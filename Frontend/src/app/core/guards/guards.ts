import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { environment } from '../../../environments/environment';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn() ? true : router.createUrlTree(['/login']);
};

/**
 * Página inicial: depois do login, a "casa" do agente passa a ser a sua dashboard.
 * Agentes com sessão são reencaminhados; visitantes/cidadãos/jurídico veem o início.
 */
export const homeGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isLoggedIn()) {
    if (auth.needsPasswordChange()) return router.createUrlTree(['/mudar-password']);
    if (auth.canAccessPortal()) return router.createUrlTree(['/agente']);
    if (auth.canAccessPanel()) return router.createUrlTree(['/admin']);
  }
  return true;
};

/**
 * Página de login: quem já tem sessão iniciada é reencaminhado para a sua área,
 * para não voltar ao login pelo botão "voltar" do browser.
 */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isLoggedIn()) {
    if (auth.needsPasswordChange()) return router.createUrlTree(['/mudar-password']);
    return router.createUrlTree([auth.canAccessPanel() ? '/admin' : '/agente']);
  }
  if (auth.isCivilianLoggedIn()) return router.createUrlTree(['/cidadao']);
  if (auth.isLegalLoggedIn()) return router.createUrlTree(['/juridico']);
  return true;
};

/**
 * Sessão de cidadão: o portal é o fim da linha.
 *
 * A conta do cidadão existe para tratar dos assuntos dele com o departamento,
 * e não para andar pelo resto do site. Enquanto tiver sessão aberta, qualquer
 * rota que não seja a sua devolve-o ao portal — inclusive pelo endereço
 * escrito à mão ou pelo botão "voltar" do browser.
 */
export const civilianOnlyGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isCivilianLoggedIn() ? router.createUrlTree(['/cidadao']) : true;
};

/**
 * Sem Discord ligado, as áreas de trabalho ficam fechadas.
 *
 * O aviso em cima da página era só um painel: apagando-o pelo inspetor,
 * navegava-se à vontade. A API já recusa, mas a rota também tem de recusar —
 * senão via-se o portal vazio e cheio de erros.
 */
export const discordGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!environment.requireDiscord) return true;
  if (auth.isLoggedIn() && !auth.needsPasswordChange() && !auth.currentUser()?.discordId) {
    return router.createUrlTree(['/sem-acesso'], { queryParams: { motivo: 'discord' } });
  }
  if (auth.isLegalLoggedIn() && !auth.legalNeedsPasswordChange() && !auth.legalUser()?.discordId) {
    return router.createUrlTree(['/sem-acesso'], { queryParams: { motivo: 'discord' } });
  }

  return true;
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isLoggedIn() && auth.needsPasswordChange()) return router.createUrlTree(['/mudar-password']);
  if (auth.canAccessPanel()) return true;
  return router.createUrlTree([auth.isLoggedIn() ? '/agente' : '/login']);
};

export const ftoGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.isFTO()) return true;
  return router.createUrlTree([auth.isLoggedIn() ? '/agente' : '/login']);
};

/**
 * Portal de Agentes: bloqueia quem não está "Em Serviço".
 * Administradores (Comando) mantêm sempre acesso.
 */
export const onDutyGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isLoggedIn()) return router.createUrlTree(['/login']);
  if (auth.needsPasswordChange()) return router.createUrlTree(['/mudar-password']);
  if (auth.canAccessPortal()) return true;
  return router.createUrlTree(['/sem-acesso']);
};
