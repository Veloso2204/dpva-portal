import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { AuthService } from '../core/services/auth.service';
import { ChatThreadComponent } from './chat-thread.component';
import { Warrant } from '../core/models/models';

/**
 * Documento do mandado.
 *
 * Mostra-o em modal e imprime-o (ou guarda-o em PDF, pela caixa de impressão
 * do browser) com o cabeçalho do departamento e a assinatura de quem o
 * aprovou — é a assinatura que lhe dá valor.
 */
@Component({
  selector: 'app-warrant-details',
  standalone: true,
  imports: [ChatThreadComponent],
  template: `
    <!-- Fecha ao carregar fora, mas não quando o rato só acaba fora depois
         de arrastar (selecionar texto dentro do modal). -->
    <div class="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
         (mousedown)="fechar.emit()">
      <div class="gov-card w-full max-w-3xl my-8" (mousedown)="$event.stopPropagation()">
        <div class="flex items-start justify-between gap-3 px-6 py-4 border-b border-white/10">
          <div>
            <h3 class="font-display text-lg text-white">{{ w.reference }}</h3>
            <div class="text-xs text-slate-400 mt-0.5">Mandado de {{ w.kind }} · {{ w.subjectName }}</div>
          </div>
          <div class="flex items-center gap-2">
            @if (podeDescarregar()) {
              <button (click)="imprimir()" class="btn-gold !py-1.5 text-xs">Descarregar / Imprimir</button>
            }
            <button (click)="fechar.emit()" class="text-slate-400 hover:text-white text-2xl leading-none">×</button>
          </div>
        </div>

        <div class="p-6 space-y-4 text-sm">
          @if (w.status === 'Pendente' || w.status === 'Em Análise') {
            <div class="rounded-lg border border-amber-500/30 bg-amber-500/5 px-3 py-2.5 text-amber-300 text-xs">
              {{ w.status === 'Em Análise'
                ? 'A supervisão está a apreciar o pedido. O documento fica disponível depois de assinado.'
                : 'A aguardar assinatura da supervisão. O documento só fica disponível depois de assinado.' }}
            </div>
          }
          @if (w.status === 'Recusado') {
            <div class="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2.5">
              <div class="text-red-300 font-semibold text-xs">Recusado por {{ w.reviewedBy }}</div>
              @if (w.reviewNote) { <p class="text-slate-300 text-xs mt-1">{{ w.reviewNote }}</p> }
            </div>
          }
          @if (w.reviewedBy && w.status !== 'Recusado') {
            <div class="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2.5">
              <div class="text-emerald-300 font-semibold text-xs">Assinado por {{ w.reviewedBy }}</div>
              <div class="text-slate-400 text-[11px] mt-0.5">{{ w.reviewedAt ? fmt(w.reviewedAt) : '' }}</div>
            </div>
          }

          <div class="grid sm:grid-cols-2 gap-3">
            <div><div class="gov-label">Visado</div><div class="text-white mt-0.5">{{ w.subjectName }}</div></div>
            <div><div class="gov-label">Tipo</div><div class="text-gold-400 mt-0.5">{{ w.kind }}</div></div>
            <div><div class="gov-label">Data de nascimento</div><div class="text-slate-300 mt-0.5">{{ w.subjectBirthDate || '—' }}</div></div>
            <div><div class="gov-label">NSS</div><div class="text-slate-300 mt-0.5 font-mono">{{ w.subjectNss || '—' }}</div></div>
            <div><div class="gov-label">Relatório / incidente</div><div class="text-slate-300 mt-0.5">{{ w.reportRef || '—' }}</div></div>
            <div><div class="gov-label">Data / hora dos factos</div><div class="text-slate-300 mt-0.5">{{ fmt(w.occurredAt) }}</div></div>
            <div class="sm:col-span-2"><div class="gov-label">Localização</div><div class="text-slate-300 mt-0.5">{{ w.location || '—' }}</div></div>
            <div><div class="gov-label">Requerido por</div><div class="text-slate-300 mt-0.5">{{ w.officerName }}</div></div>
            <div><div class="gov-label">Estado</div><div class="mt-0.5"><span class="chip" [class]="cls(w.status)">{{ w.status }}</span></div></div>
          </div>

          <div>
            <div class="gov-label">Crimes e artigos</div>
            @if (w.articles.length) {
              <div class="flex flex-wrap gap-1.5 mt-1.5">
                @for (a of w.articles; track a.code) {
                  <span class="chip !py-0.5 text-[11px] bg-navy-700 text-slate-200 border border-white/10">{{ a.code }} · {{ a.title }}</span>
                }
              </div>
            } @else { <p class="text-slate-500 mt-0.5">Nenhum artigo indicado.</p> }
          </div>

          <div>
            <div class="gov-label">Motivo</div>
            <p class="text-slate-200 mt-1 whitespace-pre-line leading-relaxed">{{ w.reason }}</p>
          </div>

          <!-- Conversa entre quem pediu e quem aprecia -->
          <div class="border-t border-white/10 pt-4">
            <div class="gov-label mb-2">Conversa com {{ souSupervisao() ? 'o agente' : 'a supervisão' }}</div>
            <app-chat-thread [messages]="w.messages" [side]="meuLado()" [altura]="300"
                             (send)="enviar.emit($event)"
                             [placeholder]="souSupervisao() ? 'Escreve ao agente…' : 'Escreve à supervisão…'"
                             vazio="Ainda não falaram sobre este pedido." />
          </div>

          @if (w.evidence.length) {
            <div>
              <div class="gov-label">Provas ({{ w.evidence.length }})</div>
              <div class="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-1.5">
                @for (img of w.evidence; track $index) {
                  <button (click)="ampliada = img"><img [src]="img" alt="" class="w-full h-20 object-cover rounded-lg border border-white/10 hover:opacity-90" /></button>
                }
              </div>
            </div>
          }
        </div>
      </div>
    </div>

    @if (ampliada) {
      <div class="fixed inset-0 z-[70] bg-black/85 grid place-items-center p-4" (click)="ampliada = null">
        <img [src]="ampliada" alt="" class="max-h-[90vh] max-w-full rounded-lg border border-white/10" />
      </div>
    }
  `
})
export class WarrantDetailsComponent {
  private readonly auth = inject(AuthService);

  @Input({ required: true }) w!: Warrant;
  @Output() fechar = new EventEmitter<void>();
  @Output() enviar = new EventEmitter<{ body?: string; imageUrl?: string }>();

  ampliada: string | null = null;

  /** O documento abre-se depois de assinado; a supervisão vê-o sempre. */
  podeDescarregar(): boolean {
    return this.auth.isSupervision() || this.w.status === 'Aprovado' || this.w.status === 'Concluído';
  }

  souSupervisao(): boolean {
    return this.auth.isSupervision();
  }

  /** O lado de quem está a ver — decide onde ficam as suas mensagens. */
  meuLado(): string {
    return this.souSupervisao() ? 'Supervisão' : 'Agente';
  }

  cls(s: string): string {
    return s === 'Em Análise' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : s === 'Aprovado' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : s === 'Concluído' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  fmt(d?: string): string {
    return d ? new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  }

  /**
   * Abre o documento numa janela de impressão — daí guarda-se em PDF.
   * É a mesma via dos relatórios de patrulha, sem depender de bibliotecas.
   */
  imprimir(): void {
    const w = this.w;
    const artigos = w.articles.length
      ? w.articles.map((a) => `<li><strong>${this.esc(a.code)}</strong> — ${this.esc(a.title)}</li>`).join('')
      : '<li class="vazio">Nenhum artigo indicado.</li>';

    const provas = w.evidence.length
      ? `<div class="provas">${w.evidence.map((img) => `<img src="${img}" alt="" />`).join('')}</div>`
      : '<p class="vazio">Sem provas anexadas.</p>';

    const assinatura = w.reviewedBy
      ? `<div class="assinatura">
           <div class="linha"></div>
           <div class="nome">${this.esc(w.reviewedBy)}</div>
           <div class="cargo">Supervisão · Departamento de Polícia de Vila Aurora</div>
           <div class="data">Assinado a ${this.fmt(w.reviewedAt)}</div>
         </div>`
      : '<div class="pendente">DOCUMENTO POR ASSINAR — sem valor até à assinatura da supervisão.</div>';

    const html = `<!doctype html>
<html lang="pt"><head><meta charset="utf-8" /><title>${this.esc(w.reference)}</title>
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
  td.rotulo { width: 165px; background: #f1f1f1; font-size: 10.5px; text-transform: uppercase; letter-spacing: .6px; }
  h3 { font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; border-bottom: 1px solid #999;
       padding-bottom: 4px; margin: 20px 0 8px; }
  ul { margin: 0; padding-left: 20px; font-size: 12.5px; }
  p.corpo { font-size: 13px; line-height: 1.65; text-align: justify; white-space: pre-line; margin: 0; }
  .vazio { color: #666; font-style: italic; font-size: 12px; }
  .provas { display: flex; flex-wrap: wrap; gap: 8px; }
  .provas img { width: 150px; height: 110px; object-fit: cover; border: 1px solid #999; }
  .assinatura { margin-top: 46px; width: 300px; margin-left: auto; text-align: center; }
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

  <h2>MANDADO DE ${this.esc(w.kind.toUpperCase())}</h2>
  <div class="ref">Processo ${this.esc(w.reference)}</div>

  <table>
    <tr><td class="rotulo">Visado</td><td>${this.esc(w.subjectName)}</td></tr>
    <tr><td class="rotulo">Data de nascimento</td><td>${this.esc(w.subjectBirthDate || '—')}</td></tr>
    <tr><td class="rotulo">NSS</td><td>${this.esc(w.subjectNss || '—')}</td></tr>
    <tr><td class="rotulo">Relatório / incidente</td><td>${this.esc(w.reportRef || '—')}</td></tr>
    <tr><td class="rotulo">Data e hora dos factos</td><td>${this.fmt(w.occurredAt)}</td></tr>
    <tr><td class="rotulo">Localização</td><td>${this.esc(w.location || '—')}${w.lat != null ? ` (ponto ${w.lat}, ${w.lng})` : ''}</td></tr>
    <tr><td class="rotulo">Requerido por</td><td>${this.esc(w.officerName)}</td></tr>
  </table>

  <h3>Crimes imputados</h3>
  <ul>${artigos}</ul>

  <h3>Fundamentação</h3>
  <p class="corpo">${this.esc(w.reason)}</p>

  <h3>Provas</h3>
  ${provas}

  ${assinatura}

  <footer>
    <span>${this.esc(w.reference)}</span>
    <span>Documento emitido pelo Portal DPVA em ${new Date().toLocaleString('pt-PT')}</span>
  </footer>
</body></html>`;

    const janela = window.open('', '_blank');
    if (!janela) return;
    janela.document.write(html);
    janela.document.close();
    // Espera pelas imagens, senão o PDF sai sem as provas.
    janela.onload = () => setTimeout(() => janela.print(), 250);
  }

  /** O documento é montado como HTML: o que vem do formulário tem de ir escapado. */
  private esc(s: string): string {
    return String(s ?? '').replace(/[&<>"]/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
  }
}
