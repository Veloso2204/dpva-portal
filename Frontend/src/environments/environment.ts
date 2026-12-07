/**
 * Configuração de ambiente do frontend.
 *
 * useApi:
 *   false → a app usa dados mock em memória (DataService). Funciona offline.
 *   true  → liga à API Laravel em apiUrl (é preciso ter o Backend a correr).
 *
 * Para ligar à API: coloca useApi = true e injeta o ApiService onde precisares.
 */
export const environment = {
  production: false,
  useApi: true,
  // Obriga a ligar o Discord antes de usar o portal (igual a DISCORD_REQUIRED na API).
  requireDiscord: false,
  apiUrl: 'http://localhost:8000/api'
};
