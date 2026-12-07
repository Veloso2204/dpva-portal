import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DataService } from '../core/services/data.service';
import { REPORT_CATEGORIES, Recommendation, TrainingReport } from '../core/models/models';

/**
 * Percurso de formação (FTO) de um agente.
 *
 * Mostra todos os relatórios do tempo de provisório, incluindo os que foram
 * arquivados quando passou a agente. Pede-os à API ao abrir — os arquivados
 * não vêm no arranque, porque o Portal FTO só trata da formação em curso.
 */
@Component({
  selector: 'app-training-history',
  standalone: true,
  template: `
    <div class="flex items-center gap-2 flex-wrap mb-3">
      <div class="gov-label">Percurso de Formação (FTO)</div>
      @if (reports().length) {
        <span class="chip !py-0.5 text-[10px]"
              [class]="concluida() ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'">
          {{ concluida() ? 'Formação concluída' : 'Em formação' }}
        </span>
      }
    </div>

    @if (loading()) {
      <p class="text-sm text-slate-500">A carregar o histórico…</p>
    } @else if (erro()) {
      <p class="text-sm text-red-300">{{ erro() }}</p>
    } @else if (reports().length === 0) {
      <p class="text-sm text-slate-500">Sem relatórios de formação de campo registados.</p>
    } @else {
      <!-- Resumo -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3">
          <div class="gov-label">Relatórios</div>
          <div class="font-display text-xl text-white mt-0.5">{{ reports().length }}</div>
        </div>
        <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3">
          <div class="gov-label">Média geral</div>
          <div class="font-display text-xl mt-0.5" [class]="avgCls(mediaGeral())">{{ mediaGeral() }}<span class="text-xs text-slate-500">/5</span></div>
        </div>
        <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3">
          <div class="gov-label">Período</div>
          <div class="text-sm text-white mt-1">{{ periodo() }}</div>
        </div>
        <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3">
          <div class="gov-label">Última avaliação</div>
          <span class="chip !py-0.5 text-[10px] mt-1.5" [class]="recCls(reports()[0].recommendation)">{{ reports()[0].recommendation }}</span>
        </div>
      </div>

      <!-- Linha temporal (mais recente primeiro) -->
      <ol class="relative border-l border-white/10 ml-2 space-y-3">
        @for (r of reports(); track r.id) {
          <li class="pl-5 relative">
            <span class="absolute -left-[5px] top-4 w-2.5 h-2.5 rounded-full ring-4 ring-navy-900" [class]="dotCls(r.recommendation)"></span>
            <div class="rounded-lg border border-white/10 bg-navy-950/60 overflow-hidden">
              <button (click)="toggle(r.id)" class="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/[0.03]">
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-white text-sm font-medium">{{ r.patrol }}</span>
                    <span class="chip !py-0.5 text-[10px]" [class]="recCls(r.recommendation)">{{ r.recommendation }}</span>
                  </div>
                  <div class="text-[11px] text-slate-400 mt-0.5">{{ fmt(r.date) }} · por {{ r.ftoName }}</div>
                </div>
                <div class="font-display text-lg shrink-0" [class]="avgCls(avg(r))">{{ avg(r) }}<span class="text-[10px] text-slate-500">/5</span></div>
                <svg width="16" height="16" class="text-slate-500 transition-transform shrink-0" [class.rotate-180]="open() === r.id" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
              </button>

              @if (open() === r.id) {
                <div class="px-4 pb-4 pt-3 border-t border-white/5 grid md:grid-cols-2 gap-5">
                  <div>
                    @for (c of categories; track c) {
                      <div class="mb-2">
                        <div class="flex justify-between text-xs mb-1"><span class="text-slate-300">{{ c }}</span><span class="text-slate-400">{{ r.scores[c] }}/5</span></div>
                        <div class="h-1.5 rounded-full bg-navy-800 overflow-hidden"><div class="h-full" [class]="barCls(r.scores[c])" [style.width.%]="r.scores[c] * 20"></div></div>
                      </div>
                    }
                  </div>
                  <div class="space-y-3 text-sm">
                    @if (r.summary) { <div><div class="gov-label mb-0.5">Resumo</div><p class="text-slate-300 whitespace-pre-line">{{ r.summary }}</p></div> }
                    <div><div class="gov-label mb-0.5">Pontos Fortes</div><p class="text-slate-300 whitespace-pre-line">{{ r.strengths || '—' }}</p></div>
                    <div><div class="gov-label mb-0.5">A Melhorar</div><p class="text-slate-300 whitespace-pre-line">{{ r.improvements || '—' }}</p></div>
                  </div>
                </div>
              }
            </div>
          </li>
        }
      </ol>
    }
  `
})
export class TrainingHistoryComponent {
  private readonly data = inject(DataService);

  readonly officerId = input.required<string>();

  readonly categories = REPORT_CATEGORIES;
  readonly reports = signal<TrainingReport[]>([]);
  readonly loading = signal(false);
  readonly erro = signal('');
  readonly open = signal<string | null>(null);

  constructor() {
    // Volta a pedir sempre que se muda de agente (a página reutiliza o componente).
    effect((onCleanup) => {
      const id = this.officerId();
      untracked(() => { this.loading.set(true); this.erro.set(''); this.open.set(null); });
      const sub = this.data.trainingHistory(id).subscribe({
        next: (l) => {
          this.reports.set(l.slice().sort((a, b) => +new Date(b.date) - +new Date(a.date)));
          this.loading.set(false);
        },
        error: () => { this.erro.set('Não foi possível carregar o histórico de formação.'); this.loading.set(false); }
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  /** Concluída quando todos os relatórios já foram arquivados. */
  readonly concluida = computed(() => this.reports().length > 0 && this.reports().every((r) => !!r.archivedAt));

  readonly mediaGeral = computed(() => {
    const l = this.reports();
    if (!l.length) return 0;
    return Math.round((l.reduce((s, r) => s + this.avg(r), 0) / l.length) * 10) / 10;
  });

  readonly periodo = computed(() => {
    const l = this.reports();
    if (!l.length) return '—';
    const d = (s: string) => new Date(s).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
    const [recente, antigo] = [l[0].date, l[l.length - 1].date];
    return recente === antigo ? d(recente) : `${d(antigo)} – ${d(recente)}`;
  });

  toggle(id: string): void { this.open.set(this.open() === id ? null : id); }

  avg(r: TrainingReport): number {
    const vals = Object.values(r.scores);
    return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : 0;
  }
  fmt(d: string): string { return new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }); }

  recCls(r: Recommendation): string {
    return r === 'Satisfatório' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : r === 'Necessita Melhorar' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-red-500/15 text-red-300 border border-red-500/30';
  }
  dotCls(r: Recommendation): string {
    return r === 'Satisfatório' ? 'bg-emerald-400' : r === 'Necessita Melhorar' ? 'bg-amber-400' : 'bg-red-400';
  }
  barCls(n: number): string { return n >= 4 ? 'bg-emerald-400' : n === 3 ? 'bg-amber-400' : 'bg-red-400'; }
  avgCls(n: number): string { return n >= 4 ? 'text-emerald-400' : n >= 3 ? 'text-amber-400' : 'text-red-400'; }
}
