import { Component, Input, computed, signal } from '@angular/core';
import { CoercionMeasure } from '../core/models/models';

/** Um dia desenhado na grelha. */
interface Dia {
  iso: string;
  numero: number;
  noMes: boolean;
  /** Dentro do período da medida. */
  noPeriodo: boolean;
  presente: boolean;
  /** Ainda por cumprir: hoje ou depois, dentro do período. */
  porCumprir: boolean;
  hoje: boolean;
  registadaPor?: string;
}

/**
 * Calendário de uma medida de coação.
 *
 * Serve o agente e o próprio cidadão: a verde os dias em que se apresentou, a
 * dourado os que faltam até ao fim da medida. Os dias já passados sem registo
 * ficam apenas esbatidos — com apresentações semanais ou quinzenais, um dia
 * sem presença não é falta, e não cabe ao calendário decidir isso.
 */
@Component({
  selector: 'app-coercion-calendar',
  standalone: true,
  template: `
    <div class="rounded-lg border border-white/10 bg-navy-950/60 p-4">
      <!-- Cabeçalho: mês e navegação dentro do período -->
      <div class="flex items-center justify-between gap-2 mb-3">
        <button (click)="mudarMes(-1)" [disabled]="!temAnterior()"
                class="w-7 h-7 rounded-lg border border-white/10 text-slate-300 disabled:opacity-25 disabled:cursor-not-allowed hover:border-gold-500/50 hover:text-gold-400 transition-colors"
                aria-label="Mês anterior">‹</button>
        <div class="font-display text-base text-white capitalize">{{ rotuloMes() }}</div>
        <button (click)="mudarMes(1)" [disabled]="!temSeguinte()"
                class="w-7 h-7 rounded-lg border border-white/10 text-slate-300 disabled:opacity-25 disabled:cursor-not-allowed hover:border-gold-500/50 hover:text-gold-400 transition-colors"
                aria-label="Mês seguinte">›</button>
      </div>

      <div class="grid grid-cols-7 gap-1 text-center text-[10px] uppercase tracking-wider text-slate-500 mb-1">
        @for (d of diasSemana; track d) { <div>{{ d }}</div> }
      </div>

      <div class="grid grid-cols-7 gap-1">
        @for (dia of dias(); track dia.iso) {
          <div class="aspect-square rounded-md grid place-items-center text-xs relative"
               [class]="cls(dia)"
               [title]="titulo(dia)">
            {{ dia.numero }}
            @if (dia.presente) {
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4"
                   class="absolute bottom-0.5 right-0.5 opacity-80"><path d="M20 6 9 17l-5-5" /></svg>
            }
          </div>
        }
      </div>

      <!-- Legenda + contagem -->
      <div class="flex items-center justify-between gap-3 mt-3 flex-wrap text-[11px]">
        <div class="flex items-center gap-3 flex-wrap">
          <span class="flex items-center gap-1.5 text-slate-400">
            <span class="w-3 h-3 rounded bg-emerald-500/30 border border-emerald-500/50"></span> Apresentou-se
          </span>
          <span class="flex items-center gap-1.5 text-slate-400">
            <span class="w-3 h-3 rounded bg-gold-500/25 border border-gold-500/50"></span> Por cumprir
          </span>
          <span class="flex items-center gap-1.5 text-slate-400">
            <span class="w-3 h-3 rounded bg-white/[0.06] border border-white/10"></span> Já passou
          </span>
        </div>
        <div class="text-slate-400">
          <span class="text-emerald-300 font-semibold">{{ presencas() }}</span> apresentações ·
          <span class="text-gold-400 font-semibold">{{ porCumprir() }}</span> dias por cumprir
        </div>
      </div>
    </div>
  `
})
export class CoercionCalendarComponent {
  @Input({ required: true }) set measure(m: CoercionMeasure) {
    this._m.set(m);
    this.mes.set(this.mesInicial(m));
  }
  private readonly _m = signal<CoercionMeasure | null>(null);

  readonly diasSemana = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

  /** Mês em vista. */
  readonly mes = signal(new Date());

  /**
   * O mês por onde abrir: o de hoje se a medida estiver a decorrer, senão o do
   * início — é onde está a informação que interessa.
   */
  private mesInicial(m: CoercionMeasure): Date {
    const hoje = new Date();
    const inicio = this.data(m.startDate);
    const fim = this.data(m.endDate);
    const alvo = hoje < inicio ? inicio : hoje > fim ? fim : hoje;
    return new Date(alvo.getFullYear(), alvo.getMonth(), 1);
  }

  readonly rotuloMes = computed(() =>
    this.mes().toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }));

  readonly presencas = computed(() => this._m()?.checkins.length ?? 0);

  /** Dias que faltam até ao fim, contando a partir de hoje. */
  readonly porCumprir = computed(() => {
    const m = this._m();
    if (!m || m.status !== 'Ativa') return 0;
    return this.dias().filter((d) => d.porCumprir).length + this.foraDaVista(m);
  });

  readonly dias = computed<Dia[]>(() => {
    const m = this._m();
    if (!m) return [];

    const presentes = new Map(m.checkins.map((c) => [c.day.slice(0, 10), c.registeredBy]));
    const inicio = m.startDate.slice(0, 10);
    const fim = m.endDate.slice(0, 10);
    const hojeIso = this.iso(new Date());

    const primeiro = new Date(this.mes().getFullYear(), this.mes().getMonth(), 1);
    const recuo = (primeiro.getDay() + 6) % 7;   // a semana começa à segunda
    const cursor = new Date(primeiro);
    cursor.setDate(primeiro.getDate() - recuo);

    const l: Dia[] = [];
    for (let i = 0; i < 42; i++) {
      const iso = this.iso(cursor);
      const noPeriodo = iso >= inicio && iso <= fim;
      const presente = presentes.has(iso);
      l.push({
        iso,
        numero: cursor.getDate(),
        noMes: cursor.getMonth() === this.mes().getMonth(),
        noPeriodo,
        presente,
        porCumprir: noPeriodo && !presente && iso >= hojeIso && m.status === 'Ativa',
        hoje: iso === hojeIso,
        registadaPor: presentes.get(iso),
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    return l;
  });

  /** Dias por cumprir que caem fora do mês em vista. */
  private foraDaVista(m: CoercionMeasure): number {
    const naVista = new Set(this.dias().filter((d) => d.noPeriodo).map((d) => d.iso));
    const hojeIso = this.iso(new Date());
    const fim = this.data(m.endDate);
    const presentes = new Set(m.checkins.map((c) => c.day.slice(0, 10)));

    let n = 0;
    const cursor = new Date();
    while (this.iso(cursor) <= this.iso(fim)) {
      const iso = this.iso(cursor);
      if (iso >= hojeIso && !naVista.has(iso) && !presentes.has(iso)) n++;
      cursor.setDate(cursor.getDate() + 1);
    }
    return n;
  }

  cls(d: Dia): string {
    const anel = d.hoje ? ' ring-1 ring-gold-400/70' : '';
    if (!d.noPeriodo) return 'text-slate-700' + anel;
    if (d.presente) return 'bg-emerald-500/25 border border-emerald-500/50 text-emerald-200 font-semibold' + anel;
    if (d.porCumprir) return 'bg-gold-500/20 border border-gold-500/45 text-gold-200 font-semibold' + anel;
    return 'bg-white/[0.06] border border-white/10 text-slate-400' + anel;
  }

  titulo(d: Dia): string {
    if (!d.noPeriodo) return '';
    if (d.presente) return `Apresentou-se${d.registadaPor ? ' — registada por ' + d.registadaPor : ''}`;
    if (d.porCumprir) return 'Por cumprir';
    return 'Dia já passado';
  }

  mudarMes(passo: number): void {
    const m = this.mes();
    this.mes.set(new Date(m.getFullYear(), m.getMonth() + passo, 1));
  }

  temAnterior(): boolean {
    const m = this._m();
    if (!m) return false;
    const inicio = this.data(m.startDate);
    return this.mes() > new Date(inicio.getFullYear(), inicio.getMonth(), 1);
  }

  temSeguinte(): boolean {
    const m = this._m();
    if (!m) return false;
    const fim = this.data(m.endDate);
    return this.mes() < new Date(fim.getFullYear(), fim.getMonth(), 1);
  }

  /** yyyy-MM-dd sem passar pelo fuso — as datas da medida são dias, não instantes. */
  private iso(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  private data(dia: string): Date {
    const [a, m, d] = dia.slice(0, 10).split('-').map(Number);
    return new Date(a, m - 1, d);
  }
}
