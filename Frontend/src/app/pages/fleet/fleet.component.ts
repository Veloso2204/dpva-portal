import { Component, inject, signal, computed } from '@angular/core';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { VehicleArtComponent } from '../../shared/vehicle-art.component';
import { PROVISIONAL_RANK, RANKS, Rank, Vehicle, VehicleCategory, rankAtLeast } from '../../core/models/models';

@Component({
  selector: 'app-fleet',
  standalone: true,
  imports: [VehicleArtComponent],
  template: `
    <section class="max-w-7xl mx-auto px-4 py-12">
      <div class="flex items-center justify-between gap-3 mb-8 flex-wrap">
        <div class="flex flex-wrap gap-2">
          <button (click)="filter.set('Todas')" class="chip transition-colors" [class]="chipCls('Todas')">Todas</button>
          @for (c of categorias(); track c) {
            <button (click)="filter.set(c)" class="chip transition-colors" [class]="chipCls(c)">{{ c }}</button>
          }
        </div>
        @if (auth.isSupervision()) {
          <button (click)="abrirEtiquetas()" class="btn-ghost !py-1.5 text-xs shrink-0">Gerir etiquetas</button>
        }
      </div>

      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        @for (v of filtered(); track v.id) {
          <article class="gov-card overflow-hidden hover:border-gold-500/40 transition-colors">
            @if (v.photoUrl) {
              <img [src]="v.photoUrl" [alt]="v.name" class="w-full h-44 object-cover border-b border-white/10" />
            } @else {
              <div class="p-4 pb-0"><app-vehicle-art [category]="v.category" [accent]="v.accent" /></div>
            }
            <div class="p-5">
              <div class="flex items-start justify-between gap-2">
                <h3 class="font-display text-lg text-white leading-tight">{{ v.name }}</h3>
              </div>
              <div class="chip mt-2 bg-navy-700 text-gold-400 border border-white/10">{{ v.category }}</div>
              <p class="text-sm text-slate-400 mt-3 leading-relaxed">{{ v.description }}</p>
              <dl class="mt-4 grid grid-cols-2 gap-3 text-sm border-t border-white/5 pt-4">
                <div><dt class="gov-label">Unidade Afeta</dt><dd class="text-slate-200 mt-0.5">{{ v.unit }}</dd></div>
                <div><dt class="gov-label">Operação</dt><dd class="text-slate-200 mt-0.5">{{ v.operation }}</dd></div>
                <div><dt class="gov-label">Vel. Máx.</dt><dd class="text-slate-200 mt-0.5">{{ v.topSpeed }} km/h</dd></div>
                <div><dt class="gov-label">Tripulação</dt><dd class="text-slate-200 mt-0.5">{{ v.crew }} agentes</dd></div>
              </dl>

              <!-- Quem a pode conduzir: informação de serviço, só para agentes. -->
              @if (auth.currentUser()) {
                <div class="mt-4 border-t border-white/5 pt-4">
                  <dt class="gov-label">Quem pode conduzir</dt>
                  @if (v.minRank) {
                    <dd class="text-slate-200 mt-1 text-sm">
                      A partir de <span class="text-gold-400">{{ v.minRank }}</span>
                    </dd>
                    <div class="flex flex-wrap gap-1 mt-1.5">
                      @for (r of patentesQueConduzem(v); track r) {
                        <span class="chip !py-0.5 text-[10px]"
                              [class]="r === auth.currentUser()?.rank
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-navy-700 text-slate-400 border border-white/10'">{{ r }}</span>
                      }
                    </div>
                  } @else {
                    <dd class="text-slate-400 mt-1 text-sm">Qualquer patente, exceto Agente Provisório.</dd>
                  }
                  <p class="text-[11px] mt-2" [class]="podeConduzir(v) ? 'text-emerald-300' : 'text-amber-300'">
                    {{ podeConduzir(v)
                      ? 'Podes conduzir esta viatura.'
                      : (ehProvisorio()
                        ? 'Os agentes provisórios não conduzem viaturas do departamento.'
                        : 'Precisas de ' + v.minRank + ' para conduzir esta viatura.') }}
                  </p>
                </div>
              }
            </div>
          </article>
        }
      </div>
    </section>

    <!-- ETIQUETAS DA FROTA (só supervisão) -->
    @if (etiquetas(); as lista) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto"
           (mousedown)="etiquetas.set(null)">
        <div class="gov-card w-full max-w-md my-8" (mousedown)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div>
              <h3 class="font-display text-lg text-white">Etiquetas da frota</h3>
              <p class="text-[11px] text-slate-500">Servem para filtrar e classificar as viaturas.</p>
            </div>
            <button (click)="etiquetas.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
          </div>

          <div class="p-6 space-y-3">
            @for (e of lista; track $index) {
              <div class="flex items-center gap-2">
                <input [value]="e.nome" (input)="renomear($index, $any($event.target).value)" class="field !py-1.5 text-sm flex-1" />
                <span class="text-[11px] text-slate-500 w-16 text-right shrink-0">{{ quantas(e.original) }} viat.</span>
                <button (click)="remover($index)" class="acao-icone hover:!border-red-500/50 hover:!text-red-300" title="Remover" aria-label="Remover">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
                  </svg>
                </button>
              </div>
            }

            <button (click)="acrescentar()" class="btn-ghost !py-1.5 text-xs w-full justify-center">+ Nova etiqueta</button>

            @if (erroEtiquetas()) { <p class="text-sm text-red-300">{{ erroEtiquetas() }}</p> }
            <p class="text-[11px] text-slate-500">
              Mudar o nome de uma etiqueta muda-a também nas viaturas que a usam. Uma etiqueta com viaturas não pode ser
              apagada — muda-lhes primeiro a etiqueta.
            </p>
          </div>

          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="etiquetas.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="guardarEtiquetas()" [disabled]="aGuardar()" class="btn-gold">
              {{ aGuardar() ? 'A guardar…' : 'Guardar' }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class FleetComponent {
  readonly data = inject(DataService);
  readonly auth = inject(AuthService);

  /**
   * A patente de quem está a ver chega para esta viatura?
   *
   * O acesso é cumulativo: quem sobe mantém as viaturas das patentes abaixo.
   * O provisório não conduz nenhuma.
   */
  podeConduzir(v: Vehicle): boolean {
    return rankAtLeast(this.auth.currentUser()?.rank, v.minRank);
  }

  ehProvisorio(): boolean {
    return this.auth.currentUser()?.rank === PROVISIONAL_RANK;
  }

  /** Da patente mínima para cima — é isto que a viatura abrange. */
  patentesQueConduzem(v: Vehicle): Rank[] {
    if (!v.minRank) return [];
    return RANKS.slice(0, RANKS.indexOf(v.minRank) + 1);
  }
  /** As etiquetas geridas no portal. */
  readonly categorias = this.data.fleetCategories;
  readonly filter = signal<VehicleCategory | 'Todas'>('Todas');

  // ---- Gestão de etiquetas (supervisão) ---------------------------------
  /**
   * A lista em edição.
   *
   * Cada linha guarda o nome original: é o que permite dizer ao servidor que
   * uma etiqueta foi renomeada, para as viaturas irem atrás em vez de ficarem
   * presas ao nome antigo.
   */
  readonly etiquetas = signal<{ nome: string; original: string }[] | null>(null);
  readonly erroEtiquetas = signal('');
  readonly aGuardar = signal(false);

  abrirEtiquetas(): void {
    this.erroEtiquetas.set('');
    this.etiquetas.set(this.categorias().map((c) => ({ nome: c, original: c })));
  }

  /** Quantas viaturas usam esta etiqueta — o aviso antes de a apagar. */
  quantas(original: string): number {
    return this.data.vehicles().filter((v) => v.category === original).length;
  }

  renomear(i: number, nome: string): void {
    const l = [...(this.etiquetas() ?? [])];
    l[i] = { ...l[i], nome };
    this.etiquetas.set(l);
  }

  acrescentar(): void {
    this.etiquetas.set([...(this.etiquetas() ?? []), { nome: '', original: '' }]);
  }

  remover(i: number): void {
    const l = [...(this.etiquetas() ?? [])];
    const alvo = l[i];
    if (alvo.original && this.quantas(alvo.original) > 0) {
      this.erroEtiquetas.set(`"${alvo.original}" ainda está em ${this.quantas(alvo.original)} viatura(s). Muda-lhes a etiqueta primeiro.`);
      return;
    }
    l.splice(i, 1);
    this.etiquetas.set(l);
    this.erroEtiquetas.set('');
  }

  guardarEtiquetas(): void {
    const l = (this.etiquetas() ?? []).map((e) => ({ ...e, nome: e.nome.trim() })).filter((e) => e.nome);
    if (!l.length) { this.erroEtiquetas.set('Tem de haver pelo menos uma etiqueta.'); return; }

    const nomes = l.map((e) => e.nome);
    if (new Set(nomes).size !== nomes.length) { this.erroEtiquetas.set('Há etiquetas repetidas.'); return; }

    const renames: Record<string, string> = {};
    for (const e of l) {
      if (e.original && e.original !== e.nome) renames[e.original] = e.nome;
    }

    this.aGuardar.set(true);
    this.erroEtiquetas.set('');
    this.data.guardarEtiquetasFrota(nomes, renames).subscribe({
      next: () => { this.aGuardar.set(false); this.etiquetas.set(null); },
      error: (e) => {
        this.aGuardar.set(false);
        const msg = e?.error?.errors?.categories?.[0] ?? e?.error?.message;
        this.erroEtiquetas.set(msg ?? 'Não foi possível guardar as etiquetas.');
      }
    });
  }

  readonly filtered = computed(() => {
    const f = this.filter();
    return f === 'Todas' ? this.data.vehicles() : this.data.vehicles().filter((v) => v.category === f);
  });

  chipCls(c: string): string {
    return this.filter() === c
      ? 'bg-gold-500 text-navy-950 border border-gold-500'
      : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40';
  }
}
