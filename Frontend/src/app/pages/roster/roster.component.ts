import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';
import { Rank, Division, RANKS, Officer, byBadgeAsc, MAIN_DIVISIONS, CAREER_UNITS } from '../../core/models/models';

@Component({
  selector: 'app-roster',
  standalone: true,
  imports: [RouterLink, AvatarComponent, StatusBadgeComponent],
  template: `
    <section class="max-w-7xl mx-auto px-4 py-12">
      <header class="mb-8">
        <span class="gov-label">Recursos Humanos</span>
        <h1 class="font-display text-3xl md:text-4xl text-white mt-1">Corpo de Agentes</h1>
        <p class="text-slate-400 mt-2 max-w-2xl">Efetivo atual do Departamento de Polícia de Vila Aurora. Filtra por patente ou divisão.</p>
      </header>

      <div class="gov-card p-4 mb-8 flex flex-col md:flex-row gap-3 md:items-center">
        <input [value]="query()" (input)="query.set($any($event.target).value)" placeholder="Procurar por nome ou distintivo…" class="field md:max-w-xs" />
        <select [value]="rank()" (change)="rank.set($any($event.target).value)" class="field md:w-56">
          <option value="Todas">Todas as patentes</option>
          @for (r of ranks; track r) { <option [value]="r">{{ r }}</option> }
        </select>
        <select [value]="division()" (change)="division.set($any($event.target).value)" class="field md:w-52">
          <option value="Todas">Todas as divisões</option>
          @for (d of divisions(); track d) { <option [value]="d" [selected]="d === division()">{{ d }}</option> }
        </select>
        <select [value]="unit()" (change)="unit.set($any($event.target).value)" class="field md:w-52">
          <option value="Todas">Todas as unidades</option>
          @for (u of units(); track u) { <option [value]="u" [selected]="u === unit()">{{ u }}</option> }
        </select>
        <span class="md:ml-auto text-sm text-slate-400">{{ filtered().length }} agente(s)</span>
      </div>

      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        @for (o of filtered(); track o.id) {
          <a [routerLink]="['/efetivo', o.id]" class="gov-card p-5 flex gap-4 hover:border-gold-500/40 transition-colors">
            <app-avatar [name]="o.name" [color]="o.photo" [photoUrl]="o.photoUrl" [size]="60" />
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <h3 class="font-semibold text-white truncate">{{ o.name }}</h3>
                <span class="text-xs text-gold-500 font-mono shrink-0">#{{ o.badge }}</span>
              </div>
              <div class="text-sm text-gold-400">{{ o.rank }}</div>
              <div class="mt-2"><app-status-badge [status]="o.status" /></div>
            </div>
          </a>
        } @empty {
          <div class="col-span-full text-center text-slate-500 py-16">Nenhum agente corresponde aos filtros.</div>
        }
      </div>
    </section>
  `
})
export class RosterComponent {
  private readonly data = inject(DataService);
  private readonly auth = inject(AuthService);
  readonly ranks: Rank[] = RANKS;

  readonly query = signal('');
  readonly rank = signal<Rank | 'Todas'>('Todas');
  readonly division = signal<Division | 'Todas'>('Todas');
  readonly unit = signal<Division | 'Todas'>('Todas');

  // Agentes (com sessão) veem todas as unidades; civis/visitantes não veem as ocultas.
  readonly canSeeAll = computed(() => this.auth.isLoggedIn());
  private readonly hidden = computed(() => this.data.hiddenUnitNames());
  // Divisão principal: as 4 divisões estruturais.
  readonly divisions = computed<Division[]>(() => MAIN_DIVISIONS);
  // Unidades = progressão de carreira; esconde as ocultas a quem não tem sessão.
  readonly units = computed<Division[]>(() =>
    this.canSeeAll() ? CAREER_UNITS : CAREER_UNITS.filter((u) => !this.hidden().includes(u))
  );

  private unitsOf = (o: Officer): Division[] => (o.units && o.units.length ? o.units : [o.division]);
  private visibleUnitsOf = (o: Officer): Division[] =>
    this.unitsOf(o).filter((u) => this.canSeeAll() || !this.hidden().includes(u));

  unitsLabel(o: Officer): string {
    const vis = this.visibleUnitsOf(o);
    return vis.length ? vis.join(' · ') : 'Efetivo do DPVA';
  }

  private rankOrder = (r: Rank) => this.ranks.indexOf(r);

  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const r = this.rank();
    const d = this.division();
    const u = this.unit();
    return this.data.officers()
      .filter((o) => (r === 'Todas' || o.rank === r))
      .filter((o) => (d === 'Todas' || o.division === d))
      .filter((o) => (u === 'Todas' || (o.units ?? []).includes(u as Division)))
      .filter((o) => !q || o.name.toLowerCase().includes(q) || o.badge.includes(q))
      .slice()
      .sort(byBadgeAsc);
  });
}
