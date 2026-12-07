import { Component, inject, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';
import { TrainingHistoryComponent } from '../../shared/training-history.component';
import { Officer, MAIN_DIVISIONS } from '../../core/models/models';

@Component({
  selector: 'app-officer-detail',
  standalone: true,
  imports: [RouterLink, AvatarComponent, StatusBadgeComponent, TrainingHistoryComponent],
  template: `
    <section class="max-w-5xl mx-auto px-4 py-12">
      <a routerLink="/efetivo" class="text-sm text-slate-400 hover:text-gold-400 inline-flex items-center gap-1 mb-6">
        <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>
        Voltar ao efetivo
      </a>

      @if (officer(); as o) {
        <div class="gov-card overflow-hidden">
          <div class="h-28 relative" style="background:linear-gradient(120deg,#0f1a30,#1c3160)">
            <div class="absolute inset-0 opacity-10" style="background-image:linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px);background-size:26px 26px"></div>
          </div>
          <div class="px-6 md:px-8 pb-8">
            <div class="relative z-10 flex flex-col md:flex-row md:items-end gap-5 -mt-16">
              <div class="ring-4 ring-navy-900 rounded-full w-fit bg-navy-900"><app-avatar [name]="o.name" [color]="o.photo" [photoUrl]="o.photoUrl" [size]="112" /></div>
              <div class="flex-1 min-w-0 md:pb-2">
                <div class="flex items-center gap-3 flex-wrap">
                  <h1 class="font-display text-3xl text-white">{{ o.name }}</h1>
                  <app-status-badge [status]="o.status" />
                </div>
                <div class="text-gold-400 font-medium mt-1">{{ o.rank }} · {{ careerLabel(o)}}</div>
              </div>
              <div class="text-left md:text-right shrink-0 whitespace-nowrap md:pb-2">
                <div class="font-display text-3xl text-gold-500 font-mono">#{{ o.badge }}</div>
              </div>
            </div>

            <div class="grid sm:grid-cols-3 gap-4 mt-8">
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-4">
                <div class="gov-label">Patente</div><div class="text-white mt-1 font-medium">{{ o.rank }}</div>
              </div>
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-4">
                <div class="gov-label">Unidade(s)</div><div class="text-white mt-1 font-medium">{{ visibleUnits(o) }}</div>
              </div>
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-4">
                <div class="gov-label">Data de Admissão</div><div class="text-white mt-1 font-medium">{{ joined(o.joined) }}</div>
              </div>
            </div>

            <div class="mt-8">
              <div class="gov-label mb-2">Biografia / Histórico</div>
              <p class="text-slate-300 leading-relaxed">{{ o.bio }}</p>
            </div>

            @if (auth.isLoggedIn()) {
              <div class="mt-8">
                <div class="gov-label mb-3">Certificados <span class="text-slate-500">(visível apenas a agentes)</span></div>
                @if (certs(o).length) {
                  <div class="grid sm:grid-cols-2 gap-3">
                    @for (c of certs(o); track c.id) {
                      <div class="rounded-lg border border-gold-500/25 bg-gold-500/5 p-4">
                        <div class="flex items-start gap-2">
                          <svg class="text-gold-400 shrink-0 mt-0.5" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-3 2 -1 5 4-2 4 2-1-5"/></svg>
                          <div>
                            <div class="text-white font-semibold text-sm">{{ c.title }}</div>
                            @if (c.description) { <p class="text-xs text-slate-400 mt-0.5">{{ c.description }}</p> }
                            <div class="text-[11px] text-slate-500 mt-1">Emitido por {{ c.issuedBy }} · {{ joined(c.issuedAt) }}</div>
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                } @else {
                  <p class="text-sm text-slate-500">Este agente ainda não tem certificados.</p>
                }
              </div>

              <div class="mt-8">
                <div class="gov-label mb-3">Formações <span class="text-slate-500">(visível apenas a agentes)</span></div>
                @if (trainings(o).length) {
                  <div class="grid sm:grid-cols-2 gap-3">
                    @for (c of trainings(o); track c.id) {
                      <div class="rounded-lg border border-sky-500/25 bg-sky-500/5 p-4">
                        <div class="flex items-start gap-2">
                          <svg class="text-sky-300 shrink-0 mt-0.5" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
                          <div>
                            <div class="text-white font-semibold text-sm">{{ c.title }}</div>
                            @if (c.description) { <p class="text-xs text-slate-400 mt-0.5">{{ c.description }}</p> }
                            <div class="text-[11px] text-slate-500 mt-1">Emitida por {{ c.issuedBy }} · {{ joined(c.issuedAt) }}</div>
                          </div>
                        </div>
                      </div>
                    }
                  </div>
                } @else {
                  <p class="text-sm text-slate-500">Este agente ainda não tem formações.</p>
                }
              </div>

              <!-- Relatórios de FTO: avaliações, por isso só FTO, supervisão e o próprio. -->
              @if (canSeeFto(o)) {
                <div class="mt-8">
                  <app-training-history [officerId]="o.id" />
                </div>
              }
            }

            <div class="mt-8 flex items-center gap-2 text-xs text-slate-500 border-t border-white/5 pt-4">
              <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>
              Registo verificado pelo Comando do DPVA · UID {{ o.uid || o.id }}
            </div>
          </div>
        </div>
      } @else {
        <div class="gov-card p-16 text-center text-slate-400">
          <p class="text-lg">Agente não encontrado.</p>
          <a routerLink="/efetivo" class="btn-gold mt-4">Ver todo o efetivo</a>
        </div>
      }
    </section>
  `
})
export class OfficerDetailComponent {
  private readonly data = inject(DataService);
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly id = toSignal(this.route.paramMap.pipe(map((p) => p.get('id') ?? '')), { initialValue: '' });

  readonly officer = computed(() => this.data.officers().find((o) => o.id === this.id()));

  canSeeFto(o: Officer): boolean {
    return this.auth.isFTO() || this.auth.isSupervision() || this.auth.currentUser()?.id === o.id;
  }

  certs(o: Officer) { return this.data.certificatesForOfficer(o.id).filter((c) => c.kind !== 'Formação'); }
  trainings(o: Officer) { return this.data.certificatesForOfficer(o.id).filter((c) => c.kind === 'Formação'); }

  // Só unidades de carreira (as divisões principais não são unidades).
  private units(o: Officer): string[] {
    const all = (o.units ?? []).filter((u) => !MAIN_DIVISIONS.includes(u));
    const hidden = this.data.hiddenUnitNames();
    return this.auth.isLoggedIn() ? all : all.filter((u) => !hidden.includes(u));
  }
  careerLabel(o: Officer): string {
    return this.units(o).join(' · ');
  }
  visibleUnits(o: Officer): string {
    const v = this.units(o);
    return v.length ? v.join(', ') : '—';
  }

  joined(d: string): string {
    return new Date(d).toLocaleDateString('pt-PT', { year: 'numeric', month: 'long', day: 'numeric' });
  }
}
