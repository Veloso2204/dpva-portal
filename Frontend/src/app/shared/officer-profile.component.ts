import { Component, EventEmitter, Input, Output, computed, inject } from '@angular/core';
import { DataService } from '../core/services/data.service';
import { AvatarComponent } from './avatar.component';
import { StatusBadgeComponent } from './status-badge.component';
import { Officer } from '../core/models/models';

/**
 * Ficha do agente, em modal.
 *
 * Aberta a partir do quadro do efetivo. A página pública `/efetivo/:id` mostra
 * o mesmo, mas obriga a sair do dashboard — aqui consulta-se sem perder o sítio.
 */
@Component({
  selector: 'app-officer-profile',
  standalone: true,
  imports: [AvatarComponent, StatusBadgeComponent],
  template: `
    <div class="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
         (click)="close.emit()">
      <div class="gov-card w-full max-w-2xl my-8 overflow-hidden" (click)="$event.stopPropagation()">

        <div class="h-24 relative" style="background:linear-gradient(120deg,#0f1a30,#1c3160)">
          <div class="absolute inset-0 opacity-10"
               style="background-image:linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px);background-size:26px 26px"></div>
          <button (click)="close.emit()" class="absolute top-3 right-4 text-white/70 hover:text-white text-2xl leading-none">&times;</button>
        </div>

        <div class="px-6 pb-6">
          <div class="relative z-10 flex items-end gap-4 -mt-12">
            <div class="ring-4 ring-navy-900 rounded-full w-fit bg-navy-900">
              <app-avatar [name]="officer.name" [color]="officer.photo" [photoUrl]="officer.photoUrl" [size]="88" />
            </div>
            <div class="flex-1 min-w-0 pb-1">
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="font-display text-2xl text-white truncate">{{ officer.name }}</h3>
                <app-status-badge [status]="officer.status" />
              </div>
              <div class="text-gold-400 text-sm mt-0.5">{{ officer.rank }}</div>
            </div>
            <div class="shrink-0 pb-1 font-display text-2xl text-gold-500 font-mono">#{{ officer.badge }}</div>
          </div>

          <div class="grid sm:grid-cols-2 gap-4 mt-6 text-sm">
            <div><div class="gov-label">Divisão</div><div class="text-white mt-1">{{ officer.division || '—' }}</div></div>
            <div>
              <div class="gov-label">Unidades</div>
              <div class="text-white mt-1">{{ unidades() }}</div>
              @if (cargos().length) {
                <div class="flex gap-1.5 mt-1.5 flex-wrap">
                  @for (c of cargos(); track c.texto) {
                    <span class="chip" [class]="c.cls">{{ c.texto }}</span>
                  }
                </div>
              }
            </div>
            <div><div class="gov-label">Data de entrada</div><div class="text-white mt-1">{{ officer.joined || '—' }}</div></div>
            <div>
              <div class="gov-label">Funções</div>
              <div class="flex gap-1.5 mt-1 flex-wrap">
                @if (officer.isFTO) { <span class="chip bg-sky-500/15 text-sky-300 border border-sky-500/30">Instrutor (FTO)</span> }
                @if (officer.isProvisional) { <span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30">Provisório</span> }
                @if (!officer.isFTO && !officer.isProvisional) { <span class="text-slate-500">—</span> }
              </div>
            </div>
          </div>

          @if (officer.bio) {
            <div class="mt-5">
              <div class="gov-label mb-1">Biografia</div>
              <p class="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{{ officer.bio }}</p>
            </div>
          }

          <div class="mt-5">
            <div class="gov-label mb-2">Certificados <span class="text-slate-500">({{ certificados().length }})</span></div>
            @if (certificados().length) {
              <div class="flex flex-wrap gap-1.5">
                @for (c of certificados(); track c.id) {
                  <span class="chip bg-gold-500/15 text-gold-300 border border-gold-500/30">{{ c.title }}</span>
                }
              </div>
            } @else {
              <p class="text-sm text-slate-500">Sem certificados atribuídos.</p>
            }
          </div>

          <div class="mt-5">
            <div class="gov-label mb-2">Formações <span class="text-slate-500">({{ formacoes().length }})</span></div>
            @if (formacoes().length) {
              <div class="flex flex-wrap gap-1.5">
                @for (f of formacoes(); track f.id) {
                  <span class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">{{ f.title }}</span>
                }
              </div>
            } @else {
              <p class="text-sm text-slate-500">Sem formações atribuídas.</p>
            }
          </div>
        </div>
      </div>
    </div>
  `
})
export class OfficerProfileComponent {
  private readonly data = inject(DataService);

  @Input({ required: true }) officer!: Officer;
  @Output() close = new EventEmitter<void>();

  unidades(): string {
    const u = this.officer.units ?? [];
    return u.length ? u.join(', ') : (this.officer.division || '—');
  }

  /**
   * Cargos de responsabilidade: coordenador ou supervisor de uma unidade,
   * formador de uma formação. Vem do quadro do efetivo e acompanha o agente aqui.
   */
  cargos(): { texto: string; cls: string }[] {
    const papeis = this.officer.unitRoles ?? {};
    return Object.entries(papeis)
      .filter(([, cargo]) => !!cargo)
      .map(([area, cargo]) => ({
        texto: `${cargo} · ${area}`,
        cls: cargo === 'Coordenador' ? 'bg-gold-500/15 text-gold-300 border border-gold-500/30'
          : cargo === 'Supervisor' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
      }));
  }

  /** Tudo o que foi atribuído a este agente, ordenado por título. */
  private readonly titulos = computed(() =>
    this.data.certificates()
      .filter((c) => c.officerId === this.officer.id)
      .slice()
      .sort((a, b) => a.title.localeCompare(b.title, 'pt')));

  readonly certificados = computed(() => this.titulos().filter((t) => t.kind === 'Certificado'));
  readonly formacoes = computed(() => this.titulos().filter((t) => t.kind !== 'Certificado'));
}
