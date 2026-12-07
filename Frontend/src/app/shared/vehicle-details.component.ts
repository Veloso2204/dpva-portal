import { Component, EventEmitter, Input, Output, inject, signal, computed } from '@angular/core';
import { AuthService } from '../core/services/auth.service';
import { DataService } from '../core/services/data.service';
import { ConfirmService } from '../core/services/ui.service';
import { CivilianVehicle, ImpoundedVehicle } from '../core/models/models';

/**
 * Detalhes de um veículo, em modal: dono, contador de apreensões, histórico e
 * observações.
 *
 * Usado tanto a partir dos detalhes do civil como da aba de Veículos. Quando
 * há um dono, emite `openOwner` para quem o usa decidir como mostrar o perfil
 * — assim este componente não precisa de conhecer o dos civis (evita um ciclo
 * de importações entre os dois).
 */
@Component({
  selector: 'app-vehicle-details',
  standalone: true,
  template: `
    <div class="fixed inset-0 z-[55] bg-black/75 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
         (click)="close.emit()">
      <div class="gov-card w-full max-w-2xl my-8" (click)="$event.stopPropagation()">

        <div class="p-6 border-b border-white/10 flex items-start justify-between gap-4">
          <div>
            <h3 class="font-display text-xl text-white">Detalhes do Veículo</h3>
            <div class="text-lg font-mono text-gold-400 mt-1">{{ vehicle.plate }}</div>
          </div>
          <button (click)="close.emit()" class="text-slate-400 hover:text-white text-2xl leading-none">×</button>
        </div>

        <div class="p-6 space-y-5">
          <div class="grid sm:grid-cols-3 gap-4 text-sm">
            <div><div class="gov-label">Marca</div><div class="text-white mt-1">{{ vehicle.make || '—' }}</div></div>
            <div><div class="gov-label">Modelo</div><div class="text-white mt-1">{{ vehicle.model || '—' }}</div></div>
            <div><div class="gov-label">Cor</div><div class="text-white mt-1">{{ vehicle.color || '—' }}</div></div>
          </div>

          <!-- Dono -->
          <div class="rounded-lg border border-white/10 bg-navy-950/60 p-4 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div class="gov-label">Dono</div>
              @if (ownerName()) {
                <div class="text-white mt-1">{{ ownerName() }}</div>
              } @else {
                <div class="text-slate-500 italic mt-1">Sem dono registado</div>
              }
            </div>
            @if (showOwnerLink && vehicle.ownerId) {
              <button (click)="openOwner.emit(vehicle.ownerId!)" class="btn-ghost text-sm">Ver perfil do dono →</button>
            }
          </div>

          <!-- Contador de apreensões -->
          <div class="rounded-lg border border-white/10 bg-navy-950/60 p-4 flex items-center gap-4 flex-wrap">
            <div class="font-display text-4xl" [class]="vezes() ? 'text-amber-300' : 'text-white'">{{ vezes() }}</div>
            <div class="text-sm flex-1 min-w-40">
              <div class="text-white font-semibold">{{ vezes() === 1 ? 'Vez apreendido' : 'Vezes apreendido' }}</div>
              <div class="text-slate-400">Histórico completo das apreensões deste veículo.</div>
            </div>
            @if (historico().length) {
              <button (click)="verHistorico.set(!verHistorico())" class="btn-ghost text-sm shrink-0">
                {{ verHistorico() ? 'Fechar histórico' : 'Ver histórico' }}
              </button>
            }
          </div>

          <!-- Histórico -->
          @if (verHistorico() && historico().length) {
            <div>
              <div class="gov-label mb-2">Histórico de apreensões</div>
              <div class="rounded-lg border border-white/10 divide-y divide-white/5 max-h-64 overflow-y-auto">
                @for (i of historico(); track i.id) {
                  <div class="px-4 py-2.5 text-sm flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <div class="text-white">
                        {{ fmt(i.impoundedAt) }}
                        <span class="text-slate-500">· {{ i.officer }}</span>
                        @if (emCurso(i)) {
                          <span class="chip !py-0.5 text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30 ml-1">Ainda apreendido</span>
                        }
                      </div>
                      <div class="text-slate-400 text-xs mt-0.5 truncate">{{ i.reason }}</div>
                    </div>
                    <button (click)="apreensao.set(i)" class="btn-ghost !py-1 !px-2 text-xs shrink-0">Detalhes</button>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Observações -->
          <div>
            <label class="gov-label">Observações</label>
            @if (canEdit()) {
              <textarea [value]="notes()" (input)="notes.set($any($event.target).value)" rows="4"
                        class="field mt-1" placeholder="Notas dos agentes sobre este veículo…"></textarea>
              <div class="flex items-center justify-between gap-2 mt-3 flex-wrap">
                @if (canDelete()) {
                  <button (click)="remove()" class="btn-ghost text-sm hover:!border-red-500/50 hover:!text-red-300">Apagar veículo</button>
                } @else {
                  <span></span>
                }
                <button (click)="saveNotes()" class="btn-gold text-sm">Guardar observações</button>
              </div>
            } @else {
              <p class="text-sm text-slate-300 mt-1 whitespace-pre-wrap">{{ vehicle.notes || '—' }}</p>
            }
          </div>
        </div>
      </div>
    </div>

    <!-- Detalhe de uma apreensão do histórico -->
    @if (apreensao(); as a) {
      <div class="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
           (click)="apreensao.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="p-6 border-b border-white/10 flex items-start justify-between gap-4">
            <div>
              <div class="gov-label">Apreensão</div>
              <h3 class="font-display text-xl text-white mt-1">{{ a.make }} {{ a.model }}</h3>
              <div class="font-mono text-gold-400 text-sm mt-0.5">{{ a.plate }}</div>
            </div>
            <button (click)="apreensao.set(null)" class="text-slate-400 hover:text-white text-2xl leading-none">×</button>
          </div>

          <div class="p-6 space-y-4 text-sm">
            <div class="rounded-lg border px-3 py-2.5"
                 [class]="emCurso(a) ? 'border-amber-500/30 bg-amber-500/5 text-amber-300' : 'border-emerald-500/25 bg-emerald-500/5 text-emerald-300'">
              {{ emCurso(a)
                ? 'Apreensão em curso — pode ser levantada a partir de ' + fmt(a.releaseAt) + '.'
                : 'Prazo cumprido a ' + fmt(a.releaseAt) + '.' }}
            </div>

            <div class="grid sm:grid-cols-2 gap-4">
              <div><div class="gov-label">Cor</div><div class="text-white mt-1">{{ a.color || '—' }}</div></div>
              <div><div class="gov-label">Lotação</div><div class="text-white mt-1">{{ a.seats || '—' }}</div></div>
              <div><div class="gov-label">Apreendido em</div><div class="text-white mt-1">{{ fmt(a.impoundedAt) }}</div></div>
              <div><div class="gov-label">Desapreende em</div><div class="text-white mt-1">{{ fmt(a.releaseAt) }}</div></div>
              <div><div class="gov-label">Agente responsável</div><div class="text-white mt-1">{{ a.officer || '—' }}</div></div>
              <div><div class="gov-label">Dono à data</div><div class="text-white mt-1">{{ a.ownerName || '—' }}{{ a.ownerNss ? ' · NSS ' + a.ownerNss : '' }}</div></div>
            </div>

            <div>
              <div class="gov-label mb-1">Motivo da apreensão</div>
              <p class="text-slate-200 leading-relaxed whitespace-pre-line">{{ a.reason }}</p>
            </div>
          </div>

          <div class="flex justify-end px-6 py-4 border-t border-white/10">
            <button (click)="apreensao.set(null)" class="btn-ghost">Fechar</button>
          </div>
        </div>
      </div>
    }
  `
})
export class VehicleDetailsComponent {
  private readonly data = inject(DataService);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);

  /**
   * O carro em ficha.
   *
   * Guardado num signal porque a ficha completa (com o histórico) chega depois
   * do resumo: sem isto, o histórico entrava sem que a vista o notasse.
   */
  @Input({ required: true }) set vehicle(v: CivilianVehicle) {
    this._vehicle.set(v);
    this.notes.set(v.notes ?? '');
  }
  get vehicle(): CivilianVehicle {
    return this._vehicle();
  }
  private readonly _vehicle = signal<CivilianVehicle>({ id: '', plate: '', impoundCount: 0 });
  /** Esconde-se quando já estamos dentro do perfil do próprio dono. */
  @Input() showOwnerLink = true;
  @Output() close = new EventEmitter<void>();
  @Output() openOwner = new EventEmitter<string>();

  readonly notes = signal('');
  /** Qualquer agente regista veículos e anota observações. */
  readonly canEdit = computed(() => this.auth.isLoggedIn());
  /** Apagar do registo automóvel é exclusivo da supervisão/chefia. */
  readonly canDelete = computed(() => this.auth.isSupervision());

  /** Nome do dono: o que vier no detalhe, ou procurado na lista de civis. */
  ownerName(): string {
    if (this.vehicle.ownerName) return this.vehicle.ownerName;
    const c = this.data.civilians().find((x) => x.id === this.vehicle.ownerId);
    return c?.fullName ?? '';
  }

  /** Histórico do carro, do mais recente para o mais antigo. */
  readonly historico = computed(() => {
    const l = [...(this._vehicle().impounds ?? [])];
    return l.sort((a, b) => (b.impoundedAt ?? '').localeCompare(a.impoundedAt ?? ''));
  });

  /**
   * Quantas vezes foi apreendido.
   *
   * Vale o histórico quando ele já chegou: o contador vem do resumo e pode
   * estar atrás do que a ficha completa mostra.
   */
  readonly vezes = computed(() => this.historico().length || this._vehicle().impoundCount);

  readonly verHistorico = signal(true);
  readonly apreensao = signal<ImpoundedVehicle | null>(null);

  /** A viatura ainda está no parque — o prazo não passou. */
  emCurso(i: ImpoundedVehicle): boolean {
    return !!i.releaseAt && new Date(i.releaseAt).getTime() > Date.now();
  }

  fmt(iso: string): string {
    const d = new Date(iso);
    return isNaN(+d) ? '—' : d.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
  }

  saveNotes(): void {
    this.data.updateCivilianVehicle(this.vehicle.id, { notes: this.notes() });
    this.vehicle = { ...this.vehicle, notes: this.notes() };
  }

  /**
   * Apaga o carro do registo automóvel. As apreensões mantêm-se no histórico
   * (a ligação é anulada, não removida), por isso avisa-se quantas são.
   */
  async remove(): Promise<void> {
    const v = this.vehicle;
    const historico = v.impoundCount
      ? `\n\nAs ${v.impoundCount} apreensão(ões) deste carro mantêm-se no histórico, mas deixam de estar ligadas a uma ficha de veículo.`
      : '';
    const ok = await this.confirm.ask({
      title: 'Apagar veículo',
      message: `Apagar o veículo ${v.plate} do registo automóvel?${historico}\n\nEsta ação é permanente.`,
      confirmText: 'Apagar',
      danger: true
    });
    if (!ok) return;
    this.data.deleteCivilianVehicle(v.id);
    this.close.emit();
  }
}
