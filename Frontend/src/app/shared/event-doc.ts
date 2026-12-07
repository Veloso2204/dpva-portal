import { EventRequest } from '../core/models/models';

/**
 * Autorização de apoio policial a um evento.
 *
 * Abre numa janela de impressão — daí guarda-se em PDF. É o mesmo caminho dos
 * mandados e dos relatórios de patrulha, sem depender de bibliotecas. O que lhe
 * dá valor é a assinatura do Chefe da Polícia, aposta na aprovação.
 */
export function imprimirAutorizacaoEvento(e: EventRequest): void {
  const fotos = (e.photos ?? []).length
    ? `<div class="fotos">${e.photos.map((f) => `<img src="${f}" alt="" />`).join('')}</div>`
    : '<p class="vazio">Sem fotografias anexadas.</p>';

  const assinatura = e.signedBy
    ? `<div class="assinatura">
         <div class="linha"></div>
         <div class="nome">${esc(e.signedBy)}</div>
         <div class="cargo">Chefe da Polícia · Departamento de Polícia de Vila Aurora</div>
         <div class="data">Autorizado a ${fmt(e.reviewedAt)}</div>
       </div>`
    : '<div class="pendente">DOCUMENTO POR ASSINAR — sem valor até à autorização do Chefe da Polícia.</div>';

  const html = `<!doctype html>
<html lang="pt"><head><meta charset="utf-8" /><title>${esc(e.reference ?? 'Autorização de evento')}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #111; margin: 0; padding: 38px 46px; }
  header { display: flex; align-items: center; gap: 16px; border-bottom: 3px double #111; padding-bottom: 14px; }
  header .brasao { width: 54px; height: 54px; border: 2px solid #111; border-radius: 50%;
                   display: grid; place-items: center; font-weight: bold; font-size: 13px; letter-spacing: 1px; }
  header h1 { font-size: 17px; margin: 0; letter-spacing: 2px; }
  header p { margin: 2px 0 0; font-size: 11px; letter-spacing: 3px; text-transform: uppercase; }
  h2 { text-align: center; font-size: 20px; letter-spacing: 3px; margin: 26px 0 4px; }
  .ref { text-align: center; font-size: 12px; color: #444; margin-bottom: 22px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
  td { border: 1px solid #999; padding: 7px 9px; font-size: 12.5px; vertical-align: top; }
  td.rotulo { width: 175px; background: #f1f1f1; font-size: 10.5px; text-transform: uppercase; letter-spacing: .6px; }
  h3 { font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; border-bottom: 1px solid #999;
       padding-bottom: 4px; margin: 20px 0 8px; }
  p.corpo { font-size: 13px; line-height: 1.65; text-align: justify; white-space: pre-line; margin: 0; }
  .vazio { color: #666; font-style: italic; font-size: 12px; }
  .fotos { display: flex; flex-wrap: wrap; gap: 8px; }
  .fotos img { width: 150px; height: 110px; object-fit: cover; border: 1px solid #999; }
  .assinatura { margin-top: 46px; width: 320px; margin-left: auto; text-align: center; }
  .assinatura .linha { border-top: 1px solid #111; margin-bottom: 6px; }
  .assinatura .nome { font-weight: bold; font-size: 13px; }
  .assinatura .cargo { font-size: 10.5px; color: #444; }
  .assinatura .data { font-size: 10.5px; color: #444; margin-top: 3px; }
  .pendente { margin-top: 40px; border: 2px dashed #b00; color: #b00; padding: 12px;
              text-align: center; font-size: 12px; letter-spacing: 1px; }
  footer { margin-top: 30px; border-top: 1px solid #999; padding-top: 8px; font-size: 10px; color: #555;
           display: flex; justify-content: space-between; }
  @page { margin: 16mm; }
</style></head>
<body>
  <header>
    <div class="brasao">DPVA</div>
    <div>
      <h1>DEPARTAMENTO DE POLÍCIA DE VILA AURORA</h1>
      <p>Prevenir · Proteger · Servir</p>
    </div>
  </header>

  <h2>AUTORIZAÇÃO DE APOIO POLICIAL</h2>
  <div class="ref">Processo ${esc(e.reference ?? '—')}</div>

  <p class="corpo">O Departamento de Polícia de Vila Aurora autoriza o apoio policial ao evento
  abaixo identificado, nos termos do plano apresentado pelo requerente e aprovado pela Supervisão.</p>

  <table>
    <tr><td class="rotulo">Evento</td><td>${esc(e.title ?? '—')}</td></tr>
    <tr><td class="rotulo">Tipo</td><td>${esc(e.kind ?? '—')}</td></tr>
    <tr><td class="rotulo">Requerente</td><td>${esc(e.civilianName)} · NSS ${esc(e.nss)}</td></tr>
    <tr><td class="rotulo">Contacto</td><td>${esc(e.contact || '—')}</td></tr>
    <tr><td class="rotulo">Início</td><td>${fmt(e.startsAt)}</td></tr>
    <tr><td class="rotulo">Fim</td><td>${e.endsAt ? fmt(e.endsAt) : '—'}</td></tr>
    <tr><td class="rotulo">Local</td><td>${esc(e.location ?? '—')}</td></tr>
    <tr><td class="rotulo">Pessoas esperadas</td><td>${e.expectedPeople != null ? e.expectedPeople : '—'}</td></tr>
    <tr><td class="rotulo">Aprovado por</td><td>${esc(e.reviewedBy ?? '—')}</td></tr>
  </table>

  <h3>Plano do evento</h3>
  <p class="corpo">${esc(e.plan ?? '')}</p>

  <h3>Apoio solicitado</h3>
  <p class="corpo">${esc(e.needs || 'Não foi especificado apoio concreto.')}</p>

  <h3>Elementos anexados</h3>
  ${fotos}

  ${assinatura}

  <footer>
    <span>${esc(e.reference ?? '')}</span>
    <span>Documento emitido pelo Portal DPVA em ${new Date().toLocaleString('pt-PT')}</span>
  </footer>
</body></html>`;

  const janela = window.open('', '_blank');
  if (!janela) return;
  janela.document.write(html);
  janela.document.close();
  // Espera pelas imagens, senão o PDF sai sem as fotografias.
  janela.onload = () => setTimeout(() => janela.print(), 250);
}

/** O documento é montado como HTML: o que vem do formulário vai escapado. */
function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
}

function fmt(iso?: string): string {
  return iso ? new Date(iso).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '—';
}
