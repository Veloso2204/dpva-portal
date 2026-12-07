import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { AuthService } from '../core/services/auth.service';
import { MapPickerComponent } from './map-picker.component';
import { PatrolReport } from '../core/models/models';

/**
 * Relatório de patrulha em modo de leitura.
 *
 * Existe porque a única forma de rever um relatório era o botão de PDF, que
 * abria logo a caixa de impressão. Aqui vê-se no ecrã e imprime-se só se for
 * essa a intenção.
 *
 * Acessível a quem já vê a linha na tabela: o agente que o criou e o
 * acompanhante (a API só devolve relatórios desses dois, e da supervisão).
 */
@Component({
  selector: 'app-patrol-report-details',
  standalone: true,
  imports: [MapPickerComponent],
  template: `
    <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
         (click)="close.emit()">
      <div class="gov-card w-full max-w-3xl my-8" (click)="$event.stopPropagation()">

        <div class="p-6 border-b border-white/10 flex items-start justify-between gap-4">
          <div>
            <h3 class="font-display text-xl text-white">Relatório de Patrulha</h3>
            <div class="text-sm text-gold-400 mt-1">
              {{ report.officerName }}
              @if (!souOAutor()) { <span class="text-slate-500">· acompanhaste esta patrulha</span> }
            </div>
          </div>
          <button (click)="close.emit()" class="text-slate-400 hover:text-white text-2xl leading-none">&times;</button>
        </div>

        <div class="p-6 space-y-6">
          <div>
            <div class="gov-label mb-3">Identificação</div>
            <div class="grid sm:grid-cols-2 gap-4 text-sm">
              <div><div class="gov-label">Entrada</div><div class="text-white mt-1">{{ fmt(report.entryAt) }}</div></div>
              <div><div class="gov-label">Saída</div><div class="text-white mt-1">{{ fmt(report.exitAt) }}</div></div>
              <div><div class="gov-label">Duração</div><div class="text-white mt-1">{{ duracao() }}</div></div>
              <div>
                <div class="gov-label">Tipo</div>
                <span class="chip mt-1 inline-block"
                      [class]="report.patrolType === 'Normal' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'">{{ report.patrolType }}</span>
              </div>
              <div><div class="gov-label">Viaturas</div><div class="text-white mt-1">{{ report.vehicles || '—' }}</div></div>
              <div><div class="gov-label">Acompanhado por</div><div class="text-white mt-1">{{ report.accompaniedBy || 'Patrulha a solo' }}</div></div>
            </div>
          </div>

          <div>
            <div class="gov-label mb-2">Descrição da Patrulha</div>
            <p class="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap rounded-lg border border-white/10 bg-navy-950/40 p-4">{{ report.description || '—' }}</p>
          </div>

          <div>
            <div class="gov-label mb-2">Zona de Patrulha {{ report.zone ? '· ' + report.zone : '' }}</div>
            @if (temZona()) {
              <app-map-picker [x]="report.zoneX" [y]="report.zoneY" [readonly]="true" />
            } @else {
              <p class="text-sm text-slate-500 py-4 text-center rounded-lg border border-dashed border-white/10">Sem zona marcada no mapa.</p>
            }
          </div>
        </div>

        <div class="p-6 border-t border-white/10 flex justify-end gap-2">
          <button (click)="close.emit()" class="btn-ghost">Fechar</button>
          <button (click)="imprimir()" class="btn-gold text-sm">Imprimir / Guardar PDF</button>
        </div>
      </div>
    </div>
  `
})
export class PatrolReportDetailsComponent {
  private readonly auth = inject(AuthService);

  @Input({ required: true }) report!: PatrolReport;
  @Output() close = new EventEmitter<void>();

  souOAutor(): boolean {
    const u = this.auth.currentUser();
    if (!u) return false;
    if (this.report.officerId) return this.report.officerId === u.id;
    return this.report.officerName.trim().toLowerCase() === u.name.trim().toLowerCase();
  }

  temZona(): boolean {
    return this.report.zoneX != null && this.report.zoneY != null;
  }

  fmt(iso: string): string {
    const d = new Date(iso);
    return isNaN(+d) ? '—' : d.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
  }

  duracao(): string {
    const h = (+new Date(this.report.exitAt) - +new Date(this.report.entryAt)) / 3600000;
    return isFinite(h) && h > 0 ? h.toFixed(1) + 'h' : '—';
  }

  /** Abre a versão para papel/PDF. Só quando o agente carrega no botão. */
  imprimir(): void {
    const r = this.report;
    const esc = (s: string) => (s || '—').toString().replace(/</g, '&lt;');
    const html = `<!doctype html><html lang="pt"><head><meta charset="utf-8"><title>Relatório de Patrulha — ${esc(r.officerName)}</title>
      <style>
        *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;padding:44px}
        .head{display:flex;align-items:center;gap:14px;border-bottom:3px solid #0f1a30;padding-bottom:14px}
        .t1{font-size:12px;color:#666;letter-spacing:1px} h1{font-size:19px;margin:2px 0 0;color:#0f1a30;letter-spacing:1px}
        h2{font-size:13px;color:#0f1a30;background:#eef2f8;border-left:4px solid #c8952b;padding:6px 10px;margin:24px 0 6px}
        table{width:100%;border-collapse:collapse;font-size:13px} td{border:1px solid #cbd3df;padding:7px 10px;vertical-align:top}
        td.k{width:40%;background:#f6f8fb;font-weight:bold;color:#333}
        .foot{margin-top:30px;font-size:10px;color:#888;border-top:1px solid #ddd;padding-top:10px}
        /* Mapa numa página só dele. A propriedade break-before é a moderna;
           page-break-before fica para os motores mais antigos. */
        .page2{break-before:page;page-break-before:always}
        .page2 h2{margin-top:0}
        @media print{body{padding:24px}}
      </style></head><body>
      <div class="head">
        <img src="assets/logo.png" width="46" height="46" style="object-fit:contain" alt="" />
        <div><div class="t1">Departamento de Polícia de Vila Aurora</div><h1>RELATÓRIO DE PATRULHA</h1></div>
      </div>
      <h2>Identificação</h2>
      <table>
        <tr><td class="k">Nome do Agente</td><td>${esc(r.officerName)}</td></tr>
        <tr><td class="k">Data e Hora de Entrada</td><td>${new Date(r.entryAt).toLocaleString('pt-PT')}</td></tr>
        <tr><td class="k">Hora de Saída</td><td>${new Date(r.exitAt).toLocaleString('pt-PT')}</td></tr>
        <tr><td class="k">Tipo de Patrulha</td><td>${esc(r.patrolType)}</td></tr>
        <tr><td class="k">Viaturas</td><td>${esc(r.vehicles)}</td></tr>
        <tr><td class="k">Acompanhado por</td><td>${esc(r.accompaniedBy || '—')}</td></tr>
        <tr><td class="k">Zona</td><td>${esc(r.zone)}</td></tr>
      </table>
      <h2>Descrição da Patrulha</h2>
      <p style="font-size:13px;line-height:1.5">${esc(r.description)}</p>

      <!-- O mapa abre sempre em página nova, a seguir à descrição. -->
      <section class="page2">
        <h2>Zona de Patrulha (mapa)</h2>
        <div style="position:relative;display:inline-block;border:1px solid #ccc;max-width:100%">
          <img src="assets/gta-map.png" style="display:block;width:420px;max-width:100%" alt="Mapa" />
          ${(r.zoneX != null && r.zoneY != null) ? `<div style="position:absolute;left:${r.zoneX}%;top:${r.zoneY}%;transform:translate(-50%,-50%);width:14px;height:14px;border-radius:50%;background:#c8952b;border:2px solid #fff"></div>` : ''}
        </div>
      </section>
      <div class="foot">Documento gerado pelo portal do DPVA · ${new Date().toLocaleString('pt-PT')}.</div>
      <script>window.onload=function(){window.print();}</script></body></html>`;
    const w = window.open('', '_blank', 'width=820,height=1000');
    if (!w) { alert('Permite pop-ups para descarregar o PDF.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }
}
