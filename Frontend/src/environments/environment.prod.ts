/**
 * Configuração de PRODUÇÃO (usada no build `ng build --configuration production`).
 *
 * Deploy único no Railway: o Laravel serve o Angular e a API no mesmo domínio,
 * por isso o apiUrl é relativo ('/api') — funciona seja qual for o domínio.
 */
export const environment = {
  production: true,
  useApi: true,
  // Obriga a ligar o Discord antes de usar o portal (igual a DISCORD_REQUIRED na API).
  requireDiscord: true,
  apiUrl: '/api'
};
