import { Component, inject, signal, computed } from '@angular/core';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmService } from '../../core/services/ui.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';
import {
  REPORT_CATEGORIES, ReportCategory, Recommendation, TrainingReport
} from '../../core/models/models';

@Component({
  selector: 'app-fto',
  standalone: true,
  imports: [AvatarComponent, StatusBadgeComponent],
  template: `
    <section class="max-w-7xl mx-auto px-4 py-10">
      <header class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <span class="chip bg-sky-500/15 text-sky-300 border border-sky-500/30 mb-2">Field Training Officer</span>
          <h1 class="font-display text-3xl md:text-4xl text-white">Portal FTO — Formação de Campo</h1>
          <p class="text-slate-400 mt-1">Instrutor: {{ auth.currentUser()?.name }} · {{ auth.currentUser()?.rank }}</p>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div class="gov-card px-4 py-3 text-center"><div class="font-display text-2xl text-white">{{ data.provisionalOfficers().length }}</div><div class="gov-label">Provisórios</div></div>
          <div class="gov-card px-4 py-3 text-center"><div class="font-display text-2xl text-sky-300">{{ data.reports().length }}</div><div class="gov-label">Relatórios</div></div>
          <div class="gov-card px-4 py-3 text-center"><div class="font-display text-2xl text-emerald-400">{{ satisfatorios() }}</div><div class="gov-label">Satisfatórios</div></div>
        </div>
      </header>

      <div class="flex flex-wrap gap-1 border-b border-white/10 mb-6">
        <button (click)="tab.set('reports')" class="px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors"
                [class]="tab() === 'reports' ? 'border-gold-500 text-gold-400' : 'border-transparent text-slate-400 hover:text-white'">Relatórios de Avaliação</button>
        <button (click)="startNew()" class="px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors"
                [class]="tab() === 'new' ? 'border-gold-500 text-gold-400' : 'border-transparent text-slate-400 hover:text-white'">+ Novo Relatório</button>
      </div>

      <!-- LIST -->
      @if (tab() === 'reports') {
        <div class="flex flex-wrap items-center gap-3 mb-5">
          <label class="gov-label">Filtrar por provisório:</label>
          <select [value]="filterTrainee()" (change)="filterTrainee.set($any($event.target).value)" class="field md:w-64">
            <option value="Todos">Todos os provisórios</option>
            @for (o of data.provisionalOfficers(); track o.id) { <option [value]="o.id">{{ o.name }} (#{{ o.badge }})</option> }
          </select>
          <span class="text-sm text-slate-400">{{ filtered().length }} relatório(s)</span>
        </div>

        <div class="space-y-4">
          @for (r of filtered(); track r.id) {
            <article class="gov-card overflow-hidden">
              <button (click)="toggle(r.id)" class="w-full text-left px-5 py-4 flex items-center gap-4 hover:bg-white/[0.03]">
                <app-avatar [name]="r.traineeName" [color]="traineeColor(r.traineeId)" [photoUrl]="traineePhoto(r.traineeId)" [size]="44" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-semibold text-white">{{ r.traineeName }}</span>
                    <span class="chip" [class]="recCls(r.recommendation)">{{ r.recommendation }}</span>
                  </div>
                  <div class="text-xs text-slate-400 mt-0.5">{{ r.patrol }} · por {{ r.ftoName }} · {{ fmt(r.date) }}</div>
                </div>
                <div class="text-right shrink-0">
                  <div class="font-display text-xl" [class]="avgCls(avg(r))">{{ avg(r) }}<span class="text-xs text-slate-500">/5</span></div>
                  <div class="gov-label">Média</div>
                </div>
                <svg width="18" height="18" class="text-slate-500 transition-transform shrink-0" [class.rotate-180]="open().has(r.id)" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
              </button>

              @if (open().has(r.id)) {
                <div class="px-5 pb-5 border-t border-white/5 pt-4 grid md:grid-cols-2 gap-6">
                  <div>
                    <div class="gov-label mb-3">Avaliação por Competência</div>
                    @for (c of categories; track c) {
                      <div class="mb-2.5">
                        <div class="flex justify-between text-sm mb-1"><span class="text-slate-300">{{ c }}</span><span class="text-slate-400">{{ r.scores[c] }}/5</span></div>
                        <div class="h-1.5 rounded-full bg-navy-800 overflow-hidden"><div class="h-full" [class]="barCls(r.scores[c])" [style.width.%]="r.scores[c] * 20"></div></div>
                      </div>
                    }
                  </div>
                  <div class="space-y-4">
                    <div><div class="gov-label mb-1">Pontos Fortes</div><p class="text-sm text-slate-300 leading-relaxed">{{ r.strengths || '—' }}</p></div>
                    <div><div class="gov-label mb-1">A Melhorar</div><p class="text-sm text-slate-300 leading-relaxed">{{ r.improvements || '—' }}</p></div>
                    <div class="flex gap-2">
                      <button (click)="downloadPdf(r)" class="btn-gold !py-1.5 text-xs">
                        <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
                        Descarregar PDF
                      </button>
                      @if (canDelete(r)) {
                        <button (click)="remove(r)" class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300">Eliminar relatório</button>
                      }
                    </div>
                  </div>
                </div>
              }
            </article>
          } @empty {
            <div class="gov-card p-12 text-center text-slate-400">Ainda não há relatórios para este filtro.</div>
          }
        </div>
      }

      <!-- NEW REPORT -->
      @if (tab() === 'new') {
        @if (data.provisionalOfficers().length === 0) {
          <div class="gov-card p-12 text-center text-slate-400">Não existem agentes provisórios registados. Marca um agente como "Provisório" no Painel de Comando.</div>
        } @else {
          <form (submit)="save($event)" class="gov-card p-6 max-w-3xl">
            <div class="grid sm:grid-cols-2 gap-4">
              <div>
                <label class="gov-label">Agente Provisório</label>
                <select [value]="form.traineeId" (change)="form.traineeId = $any($event.target).value" class="field mt-1" required>
                  <option value="" disabled>Selecionar…</option>
                  @for (o of data.provisionalOfficers(); track o.id) { <option [value]="o.id">{{ o.name }} (#{{ o.badge }})</option> }
                </select>
              </div>
              <div>
                <label class="gov-label">Patrulha / Turno</label>
                <input [value]="form.patrol" (input)="form.patrol = $any($event.target).value" class="field mt-1" placeholder="Ex: Patrulha #17 · Turno Noite" required />
              </div>
            </div>

            <div class="mt-6">
              <div class="gov-label mb-3">Avaliação por Competência (1 a 5)</div>
              <div class="grid sm:grid-cols-2 gap-x-8 gap-y-4">
                @for (c of categories; track c) {
                  <div>
                    <div class="flex justify-between text-sm mb-1.5"><span class="text-slate-200">{{ c }}</span><span class="text-gold-400 font-semibold">{{ form.scores[c] }}/5</span></div>
                    <div class="flex gap-1.5">
                      @for (n of [1,2,3,4,5]; track n) {
                        <button type="button" (click)="form.scores[c] = n"
                                class="flex-1 h-8 rounded-md text-sm font-semibold transition-colors"
                                [class]="n <= form.scores[c] ? starCls(form.scores[c]) : 'bg-navy-800 text-slate-500 hover:bg-navy-700'">{{ n }}</button>
                      }
                    </div>
                  </div>
                }
              </div>
            </div>

            <div class="mt-6">
              <label class="gov-label">Resumo das Ocorrências (Narrativa de Patrulha)</label>
              <textarea [value]="form.summary" (input)="form.summary = $any($event.target).value" rows="3" class="field mt-1" placeholder="Descreve o que aconteceu durante o turno…"></textarea>
            </div>
            <div class="grid sm:grid-cols-2 gap-4 mt-4">
              <div><label class="gov-label">Pontos Fortes Demonstrados</label><textarea [value]="form.strengths" (input)="form.strengths = $any($event.target).value" rows="3" class="field mt-1" placeholder="O que correu bem…"></textarea></div>
              <div><label class="gov-label">Focos de Melhoria</label><textarea [value]="form.improvements" (input)="form.improvements = $any($event.target).value" rows="3" class="field mt-1" placeholder="Aspetos a trabalhar…"></textarea></div>
            </div>

            <div class="mt-6">
              <label class="gov-label">Recomendação Final</label>
              <div class="grid grid-cols-3 gap-3 mt-2">
                @for (rec of recommendations; track rec) {
                  <button type="button" (click)="form.recommendation = rec"
                          class="rounded-lg border-2 py-2.5 text-sm font-semibold transition-all"
                          [class]="form.recommendation === rec ? recActive(rec) : 'border-white/10 text-slate-400 hover:border-white/20'">{{ rec }}</button>
                }
              </div>
            </div>

            @if (formError()) { <p class="text-sm text-red-300 mt-4">{{ formError() }}</p> }
            <div class="flex items-center gap-3 mt-6">
              <button type="submit" class="btn-gold">Submeter Relatório</button>
              <button type="button" (click)="tab.set('reports')" class="btn-ghost">Cancelar</button>
              @if (saved()) { <span class="text-sm text-emerald-400">✓ Relatório submetido.</span> }
            </div>
          </form>
        }
      }
    </section>
  `
})
export class FtoComponent {
  readonly data = inject(DataService);
  readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);

  readonly categories = REPORT_CATEGORIES;
  readonly recommendations: Recommendation[] = ['Satisfatório', 'Necessita Melhorar', 'Não Recomendado'];

  readonly tab = signal<'reports' | 'new'>('reports');
  readonly filterTrainee = signal<string>('Todos');
  readonly open = signal<Set<string>>(new Set());
  readonly saved = signal(false);
  readonly formError = signal('');

  form = this.blankForm();

  readonly filtered = computed(() => {
    const f = this.filterTrainee();
    const list = f === 'Todos' ? this.data.reports() : this.data.reports().filter((r) => r.traineeId === f);
    return list.slice().sort((a, b) => +new Date(b.date) - +new Date(a.date));
  });

  readonly satisfatorios = computed(() => this.data.reports().filter((r) => r.recommendation === 'Satisfatório').length);

  private blankForm() {
    const scores = {} as Record<ReportCategory, number>;
    for (const c of REPORT_CATEGORIES) scores[c] = 3;
    return {
      traineeId: '', patrol: '', scores,
      summary: '', strengths: '', improvements: '', recommendation: 'Satisfatório' as Recommendation
    };
  }

  startNew(): void {
    this.form = this.blankForm();
    this.formError.set('');
    this.saved.set(false);
    this.tab.set('new');
  }

  save(e: Event): void {
    e.preventDefault();
    if (!this.form.traineeId) { this.formError.set('Seleciona o agente provisório.'); return; }
    if (!this.form.patrol.trim()) { this.formError.set('Indica a patrulha / turno.'); return; }
    const trainee = this.data.getOfficer(this.form.traineeId);
    const me = this.auth.currentUser();
    if (!trainee || !me) { this.formError.set('Erro ao identificar o agente.'); return; }
    this.data.addReport({
      traineeId: trainee.id, traineeName: trainee.name,
      ftoId: me.id, ftoName: me.rank + ' ' + me.name,
      date: new Date().toISOString(), patrol: this.form.patrol.trim(),
      scores: { ...this.form.scores },
      summary: this.form.summary.trim(),
      strengths: this.form.strengths.trim(), improvements: this.form.improvements.trim(),
      recommendation: this.form.recommendation
    });
    this.formError.set('');
    this.saved.set(true);
    this.form = this.blankForm();
    setTimeout(() => { this.saved.set(false); this.tab.set('reports'); }, 900);
  }

  async remove(r: TrainingReport): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar relatório', message: `Eliminar o relatório de formação de ${r.traineeName}? Esta ação é permanente.`, confirmText: 'Eliminar' });
    if (ok) this.data.deleteReport(r.id);
  }

  /** Gera o Relatório de Avaliação FTO no layout do template oficial (Guardar como PDF). */
  downloadPdf(r: TrainingReport): void {
    const esc = (s: string) => (s || '—').replace(/</g, '&lt;');
    const scoreRow = (label: string, key: ReportCategory, suffix = '') =>
      `<tr><td>${label}</td><td class="c">${r.scores[key] ?? '—'}${suffix}</td></tr>`;
    const html = `<!doctype html><html lang="pt"><head><meta charset="utf-8">
      <title>Relatório FTO — ${esc(r.traineeName)}</title>
      <style>
        *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;padding:44px}
        .head{display:flex;align-items:center;gap:14px;border-bottom:3px solid #0f1a30;padding-bottom:14px}
        .shield{width:46px;height:46px;flex:none;object-fit:contain}
        .t1{font-size:12px;color:#666;letter-spacing:1px} h1{font-size:19px;margin:2px 0 0;color:#0f1a30;letter-spacing:1px}
        h2{font-size:13px;color:#0f1a30;background:#eef2f8;border-left:4px solid #c8952b;padding:6px 10px;margin:24px 0 6px}
        table{width:100%;border-collapse:collapse;font-size:13px} td,th{border:1px solid #cbd3df;padding:7px 10px;vertical-align:top}
        th{background:#0f1a30;color:#fff;text-align:left} td.k{width:42%;background:#f6f8fb;font-weight:bold;color:#333}
        td.c{width:120px;text-align:center;font-weight:bold}
        .rec{display:inline-block;padding:4px 12px;border-radius:4px;font-weight:bold;font-size:12px;border:1px solid #99c;background:#eef}
        .narr b{display:block;color:#0f1a30;margin-top:12px;font-size:12px} .narr p{font-size:13px;line-height:1.5;margin:3px 0}
        .sign{margin-top:34px;font-size:13px} .sign .line{margin-top:26px;border-top:1px solid #333;width:280px;padding-top:4px;color:#555;font-size:12px}
        .foot{margin-top:30px;font-size:10px;color:#888;border-top:1px solid #ddd;padding-top:10px}
        @media print{body{padding:24px}}
      </style></head><body>
      <div class="head">
        <img class="shield" src="assets/logo.png" alt="DPVA" />
        <div><div class="t1">Departamento de Polícia de Vila Aurora</div><h1>RELATÓRIO DE AVALIAÇÃO FTO</h1></div>
      </div>

      <h2>Informação Operacional</h2>
      <table>
        <tr><td class="k">Data e Hora de Submissão</td><td>${new Date(r.date).toLocaleString('pt-PT')}</td></tr>
        <tr><td class="k">Agente FTO (Avaliador)</td><td>${esc(r.ftoName)}</td></tr>
        <tr><td class="k">Agente Provisório</td><td>${esc(r.traineeName)}</td></tr>
        <tr><td class="k">Patrulha / Turno</td><td>${esc(r.patrol)}</td></tr>
      </table>

      <h2>Avaliação de Competências</h2>
      <table>
        <tr><th>Competência</th><th style="width:120px">Classificação</th></tr>
        ${scoreRow('Avaliação Global do Turno:', 'Avaliação Global do Turno', ' / 5')}
        ${scoreRow('Comunicações via Rádio:', 'Comunicações via Rádio', ' / 5')}
        ${scoreRow('Condução e Marcha de Urgência:', 'Condução e Marcha de Urgência', ' / 5')}
        ${scoreRow('Abordagens:', 'Abordagens', ' / 5')}
        <tr><td class="k">Recomendação Final</td><td><span class="rec">${esc(r.recommendation)}</span></td></tr>
      </table>

      <h2>Narrativa de Patrulha</h2>
      <div class="narr">
        <b>Resumo das Ocorrências:</b><p>${esc(r.summary)}</p>
        <b>Pontos Fortes Demonstrados:</b><p>${esc(r.strengths)}</p>
        <b>Focos de Melhoria (Atenção Próximo FTO):</b><p>${esc(r.improvements)}</p>
      </div>

      <div class="sign"><div class="line">Assinatura Digital do FTO: ${esc(r.ftoName)}</div></div>
      <div class="foot">Documento gerado pelo portal do DPVA · ${new Date().toLocaleString('pt-PT')}.</div>
      <script>window.onload=function(){window.print();}</script>
      </body></html>`;
    const w = window.open('', '_blank', 'width=820,height=1000');
    if (!w) { alert('Permite pop-ups para descarregar o PDF.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }
  canDelete(r: TrainingReport): boolean {
    return this.auth.isAdmin() || this.auth.currentUser()?.id === r.ftoId;
  }

  toggle(id: string): void {
    const s = new Set(this.open());
    s.has(id) ? s.delete(id) : s.add(id);
    this.open.set(s);
  }

  avg(r: TrainingReport): number {
    const vals = Object.values(r.scores);
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  }
  fmt(d: string): string { return new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }); }
  traineeColor(id: string): string { return this.data.getOfficer(id)?.photo ?? '#1c3160'; }
  traineePhoto(id: string): string | undefined { return this.data.getOfficer(id)?.photoUrl; }

  recCls(r: Recommendation): string {
    return r === 'Satisfatório' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : r === 'Necessita Melhorar' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-red-500/15 text-red-300 border border-red-500/30';
  }
  recActive(r: Recommendation): string {
    return r === 'Satisfatório' ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300'
      : r === 'Necessita Melhorar' ? 'border-amber-500 bg-amber-500/10 text-amber-300'
      : 'border-red-500 bg-red-500/10 text-red-300';
  }
  barCls(n: number): string { return n >= 4 ? 'bg-emerald-400' : n === 3 ? 'bg-amber-400' : 'bg-red-400'; }
  starCls(n: number): string { return n >= 4 ? 'bg-emerald-500 text-navy-950' : n === 3 ? 'bg-amber-500 text-navy-950' : 'bg-red-500 text-navy-950'; }
  avgCls(n: number): string { return n >= 4 ? 'text-emerald-400' : n >= 3 ? 'text-amber-400' : 'text-red-400'; }
}
