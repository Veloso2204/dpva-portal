import { Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../core/services/auth.service';
import { DataService } from '../core/services/data.service';
import { CertificateKind, Officer, UnitRole, byBadgeAsc } from '../core/models/models';
import { OfficerProfileComponent } from './officer-profile.component';

/**
 * Uma coluna da matriz: rótulo curto, nome por extenso, como se decide se está
 * marcada e o que se grava quando a supervisão a liga ou desliga.
 */
interface Coluna {
  sigla: string;
  nome: string;
  tipo: 'unidade' | 'fto' | CertificateKind;
  tem: (o: Officer, titulos: Set<string>) => boolean;
  /** Nome canónico da unidade a gravar (só para colunas de unidade). */
  unidade?: string;
}

/**
 * Quadro do efetivo: um agente por linha, ordenado por indicativo, com as
 * unidades, certificados e formações marcados numa matriz.
 *
 * Substitui a ligação para a página pública do efetivo dentro do dashboard —
 * ali via-se quem existe, aqui vê-se o que cada um tem.
 */
@Component({
  selector: 'app-roster-matrix',
  standalone: true,
  imports: [OfficerProfileComponent],
  template: `
    <div class="flex items-end justify-between gap-3 mb-4 flex-wrap">
      <div>
        <h2 class="font-display text-2xl text-white">Efetivo</h2>
        <p class="text-sm text-slate-400">
          Unidades, certificados e formações de cada agente. Ordenado por indicativo.
          @if (podeEditar()) { <span class="text-gold-400/90">Clica numa marca para a atribuir ou retirar — guarda logo.</span> }
        </p>
      </div>
      <input [value]="procura()" (input)="procura.set($any($event.target).value)"
             placeholder="Procurar por nome, indicativo ou patente…" class="field !py-1.5 text-sm w-full sm:w-72" />
    </div>

    <div class="gov-card overflow-hidden">
      <!-- O corpo rola aqui dentro, para o cabeçalho poder ficar colado ao topo. -->
      <div class="overflow-auto max-h-[calc(100vh-15rem)]">
        <table class="w-full text-sm border-collapse">
          <thead>
            <tr class="text-slate-300">
              <th rowspan="2" class="px-3 h-[34px] text-left sticky left-0 top-0 bg-navy-800 z-30 min-w-[190px]">Agente</th>
              <th rowspan="2" class="px-2 h-[34px] text-center sticky top-0 bg-navy-800 z-20">Ind.</th>
              <th rowspan="2" class="px-2 h-[34px] text-left whitespace-nowrap sticky top-0 bg-navy-800 z-20">Patente</th>
              <th rowspan="2" class="px-2 h-[34px] text-center sticky top-0 bg-navy-800 z-20">Estado</th>
              <th [attr.colspan]="unidades.length" class="px-2 h-[34px] text-center border-l border-white/10 text-[11px] tracking-wider sticky top-0 bg-navy-800 z-20">UNIDADES</th>
              <th [attr.colspan]="certificados.length" class="px-2 h-[34px] text-center border-l border-white/10 text-[11px] tracking-wider sticky top-0 bg-navy-800 z-20">CERTIFICADOS</th>
              <th [attr.colspan]="formacoes.length" class="px-2 h-[34px] text-center border-l border-white/10 text-[11px] tracking-wider sticky top-0 bg-navy-800 z-20">FORMAÇÕES</th>
            </tr>
            <tr class="text-slate-400 text-[11px]">
              @for (c of unidades; track c.sigla) {
                <th class="px-2 h-[30px] font-medium sticky top-[34px] bg-navy-800 z-20" [class]="$first ? 'border-l border-white/10' : ''" [title]="c.nome">{{ c.sigla }}</th>
              }
              @for (c of certificados; track c.sigla) {
                <th class="px-2 h-[30px] font-medium sticky top-[34px] bg-navy-800 z-20" [class]="$first ? 'border-l border-white/10' : ''" [title]="c.nome">{{ c.sigla }}</th>
              }
              @for (c of formacoes; track c.sigla) {
                <th class="px-2 h-[30px] font-medium sticky top-[34px] bg-navy-800 z-20" [class]="$first ? 'border-l border-white/10' : ''" [title]="c.nome">{{ c.sigla }}</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (g of grupos(); track g.nome) {
              <!-- Separador do escalão -->
              <tr class="bg-navy-800/60">
                <td [attr.colspan]="totalColunas()" class="px-3 py-1.5 sticky left-0 z-10 bg-navy-800/60">
                  <span class="text-[11px] tracking-[0.15em] font-semibold uppercase" [class]="g.cor">{{ g.nome }}</span>
                  <span class="text-[11px] text-slate-500 ml-2">{{ g.linhas.length }}</span>
                </td>
              </tr>
              @for (l of g.linhas; track l.officer.id) {
                <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                  <td class="px-3 py-2 whitespace-nowrap sticky left-0 bg-navy-900 z-10">
                    <button (click)="perfil.set(l.officer)"
                            class="text-white hover:text-gold-400 transition-colors text-left"
                            title="Ver ficha do agente">{{ l.officer.name }}</button>
                  </td>
                  <td class="px-2 py-2 text-center font-mono text-gold-400">{{ l.officer.badge }}</td>
                  <td class="px-2 py-2 text-slate-400 whitespace-nowrap">{{ l.officer.rank }}</td>
                  <td class="px-2 py-2 text-center">
                    <span class="chip !py-0.5 text-[10px] whitespace-nowrap" [class]="estadoCls(l.officer.status)">{{ l.officer.status }}</span>
                  </td>
                  @for (m of l.marcas; track $index) {
                    <td class="px-2 py-2 text-center" [class]="m.primeira ? 'border-l border-white/10' : ''">
                      @if (podeEditar()) {
                        <button (click)="alternar(l.officer, m.coluna, m.tem)"
                                class="w-7 h-7 rounded grid place-items-center mx-auto hover:bg-white/10 transition-colors"
                                [title]="proximoPasso(l.officer, m.coluna, m.tem)">
                          @if (m.papel) {
                            <span class="w-5 h-5 rounded grid place-items-center text-[11px] font-bold border" [class]="papelCls(m.papel)">{{ m.papel.charAt(0) }}</span>
                          } @else if (m.tem) {
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
                                 class="text-emerald-400"><path d="M20 6 9 17l-5-5"/></svg>
                          } @else {
                            <span class="text-slate-700">·</span>
                          }
                        </button>
                      } @else if (m.papel) {
                        <span class="w-5 h-5 rounded inline-grid place-items-center text-[11px] font-bold border" [class]="papelCls(m.papel)"
                              [title]="m.papel + ' — ' + m.coluna.nome">{{ m.papel.charAt(0) }}</span>
                      } @else if (m.tem) {
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"
                             class="inline text-emerald-400"><path d="M20 6 9 17l-5-5"/></svg>
                      } @else {
                        <span class="text-slate-700">·</span>
                      }
                    </td>
                  }
                </tr>
              }
            } @empty {
              <tr><td [attr.colspan]="totalColunas()"
                      class="px-4 py-10 text-center text-slate-500">Nenhum agente corresponde à pesquisa.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Legenda: o que significam as marcas e quem são os responsáveis -->
    <div class="gov-card p-5 mt-4">
      <div class="gov-label mb-3">Legenda</div>
      <div class="flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-300">
        <span class="flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" class="text-emerald-400"><path d="M20 6 9 17l-5-5"/></svg>
          Pertence / tem
        </span>
        <span class="flex items-center gap-2">
          <span class="w-5 h-5 rounded grid place-items-center text-[11px] font-bold border bg-gold-500/15 text-gold-300 border-gold-500/40">C</span>
          Coordenador da unidade
        </span>
        <span class="flex items-center gap-2">
          <span class="w-5 h-5 rounded grid place-items-center text-[11px] font-bold border bg-sky-500/15 text-sky-300 border-sky-500/40">S</span>
          Supervisor da unidade
        </span>
        <span class="flex items-center gap-2">
          <span class="w-5 h-5 rounded grid place-items-center text-[11px] font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/40">F</span>
          Formador — dá esta formação
        </span>
      </div>

      <div class="gov-label mt-5 mb-2">Responsáveis das unidades</div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        @for (r of responsaveis(); track r.nome) {
          <div class="rounded-lg border border-white/10 bg-navy-950/50 px-3 py-2.5">
            <div class="text-[11px] text-slate-400">{{ r.nome }}</div>
            @for (p of r.cargos; track p.cargo) {
              <div class="text-sm text-white mt-1">
                <span class="text-slate-400 text-xs">{{ p.cargo }}:</span> {{ p.nomes }}
              </div>
            } @empty {
              <div class="text-sm text-slate-500 mt-1">Sem responsável designado.</div>
            }
          </div>
        }
      </div>

      <div class="gov-label mt-5 mb-2">Formadores</div>
      @if (formadores().length) {
        <div class="flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
          @for (f of formadores(); track f.formacao) {
            <span><span class="text-slate-400 text-xs">{{ f.formacao }}:</span> <span class="text-white">{{ f.nomes }}</span></span>
          }
        </div>
      } @else {
        <p class="text-sm text-slate-500">Nenhuma formação tem formador designado.</p>
      }

      <p class="text-[11px] text-slate-500 mt-4">
        Clica no nome para abrir a ficha do agente. Passa o rato pelas siglas para veres o nome completo.
        @if (podeEditar()) { Cada marca é um botão: cada clique avança para o estado seguinte e guarda logo. }
      </p>
    </div>

    @if (perfil(); as o) {
      <app-officer-profile [officer]="o" (close)="perfil.set(null)" />
    }
  `
})
export class RosterMatrixComponent {
  private readonly data = inject(DataService);
  private readonly auth = inject(AuthService);

  readonly procura = signal('');
  /** Agente cuja ficha está aberta. */
  readonly perfil = signal<Officer | null>(null);

  /** Unidades: vêm do próprio agente (units/division) e da marca de instrutor. */
  readonly unidades: Coluna[] = [
    { sigla: 'UT', nome: 'Unidade de Trânsito', tipo: 'unidade', unidade: 'Unidade de Trânsito', tem: (o) => this.naUnidade(o, 'Unidade de Trânsito') },
    { sigla: 'UEP', nome: 'Unidade Tática da Polícia', tipo: 'unidade', unidade: 'Unidade Tática da Polícia', tem: (o) => this.naUnidade(o, 'Tático') || this.naUnidade(o, 'Unidade Tática da Polícia') },
    { sigla: 'NIC', nome: 'Investigação', tipo: 'unidade', unidade: 'Investigação', tem: (o) => this.naUnidade(o, 'Investigação') },
    { sigla: 'FTO', nome: 'Instrutor (Field Training Officer)', tipo: 'fto', tem: (o) => !!o.isFTO },
  ];

  readonly certificados: Coluna[] = [
    { sigla: 'Mike', nome: 'Mike', tipo: 'Certificado', tem: (_, t) => t.has('mike') },
    { sigla: 'Tango', nome: 'Tango', tipo: 'Certificado', tem: (_, t) => t.has('tango') },
    { sigla: 'Alpha', nome: 'Alpha', tipo: 'Certificado', tem: (_, t) => t.has('alpha') },
  ];

  readonly formacoes: Coluna[] = [
    { sigla: 'RAD', nome: 'Radar', tipo: 'Formação', tem: (_, t) => t.has('radar') },
    { sigla: 'CQB', nome: 'Close-Quarters Battle', tipo: 'Formação', tem: (_, t) => t.has('close-quarters battle') },
    { sigla: 'SBV', nome: 'Suporte Básico de Vida', tipo: 'Formação', tem: (_, t) => t.has('suporte básico de vida') },
    { sigla: '5', nome: 'Abordagem de Alto Risco', tipo: 'Formação', tem: (_, t) => t.has('abordagem de alto risco') },
    { sigla: '70', nome: 'Perseguição Apeada', tipo: 'Formação', tem: (_, t) => t.has('perseguição apeada') },
    { sigla: '80', nome: 'Perseguição de Veículo', tipo: 'Formação', tem: (_, t) => t.has('perseguição de veículo') },
    { sigla: 'CT', nome: 'Carreira de Tiro', tipo: 'Formação', tem: (_, t) => t.has('carreira de tiro') },
    { sigla: 'MDT', nome: 'MDT', tipo: 'Formação', tem: (_, t) => t.has('mdt') },
    { sigla: 'Neg', nome: 'Negociação', tipo: 'Formação', tem: (_, t) => t.has('negociação') },
  ];

  /** Só a supervisão mexe no quadro; os restantes agentes consultam. */
  podeEditar(): boolean {
    return this.auth.isSupervision();
  }

  papelCls(papel: UnitRole): string {
    return papel === 'Coordenador' ? 'bg-gold-500/15 text-gold-300 border-gold-500/40'
      : papel === 'Supervisor' ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
  }

  /**
   * Cargo do agente nesta coluna, se tiver algum: coordenador ou supervisor de
   * uma unidade, formador de uma formação.
   */
  private papelNaColuna(o: Officer, c: Coluna): UnitRole | undefined {
    if (c.tipo === 'unidade') return o.unitRoles?.[c.unidade!];
    if (c.tipo === 'Formação') return o.unitRoles?.[c.nome];
    return undefined;
  }

  /** Diz ao rato o que vai acontecer se carregar — o ciclo não se adivinha. */
  proximoPasso(o: Officer, c: Coluna, tem: boolean): string {
    const alvo = c.nome + ' — ' + o.name;
    if (c.tipo === 'unidade') {
      const papel = o.unitRoles?.[c.unidade!];
      if (!(o.units ?? []).includes(c.unidade!)) return 'Colocar em ' + alvo;
      if (!papel) return 'Marcar como Supervisor da unidade · ' + alvo;
      if (papel === 'Supervisor') return 'Marcar como Coordenador da unidade · ' + alvo;
      return 'Retirar de ' + alvo;
    }
    if (c.tipo === 'Formação') {
      if (!tem) return 'Atribuir ' + alvo;
      if (!o.unitRoles?.[c.nome]) return 'Marcar como Formador de ' + alvo;
      return 'Retirar ' + alvo;
    }
    return (tem ? 'Retirar ' : 'Atribuir ') + alvo;
  }

  /**
   * Quem responde por cada unidade e pelo FTO — a legenda que acompanha o quadro.
   */
  private nomesCom(chave: string, cargo: UnitRole): string {
    return this.data.officers()
      .filter((o) => o.unitRoles?.[chave] === cargo)
      .map((o) => o.name)
      .join(', ');
  }

  readonly responsaveis = computed(() =>
    this.unidades
      .filter((c) => c.tipo === 'unidade')
      .map((c) => ({
        nome: c.nome,
        cargos: (['Coordenador', 'Supervisor'] as UnitRole[])
          .map((cargo) => ({ cargo, nomes: this.nomesCom(c.unidade!, cargo) }))
          .filter((p) => p.nomes !== ''),
      })));

  /** Quem dá cada formação. Só aparecem as que já têm formador designado. */
  readonly formadores = computed(() =>
    this.formacoes
      .map((c) => ({ formacao: c.nome, nomes: this.nomesCom(c.nome, 'Formador') }))
      .filter((f) => f.nomes !== ''));

  /**
   * Liga ou desliga uma marca do agente e guarda no momento.
   *
   * Certificados e formações são registos próprios (atribuídos/retirados);
   * unidades e a marca de instrutor vivem na ficha do agente.
   */
  alternar(officer: Officer, coluna: Coluna, tem: boolean): void {
    const eu = this.auth.currentUser();
    if (!eu) return;

    if (coluna.tipo === 'fto') {
      this.data.updateOfficer(officer.id, { isFTO: !tem });
      return;
    }

    if (coluna.tipo === 'unidade') {
      const nome = coluna.unidade!;
      const atuais = officer.units ?? [];
      const papeis = { ...(officer.unitRoles ?? {}) };

      if (!atuais.includes(nome)) {
        delete papeis[nome];
        this.data.updateOfficer(officer.id, { units: [...atuais, nome], unitRoles: papeis });
      } else if (!papeis[nome]) {
        papeis[nome] = 'Supervisor';
        this.data.updateOfficer(officer.id, { units: atuais, unitRoles: papeis });
      } else if (papeis[nome] === 'Supervisor') {
        papeis[nome] = 'Coordenador';
        this.data.updateOfficer(officer.id, { units: atuais, unitRoles: papeis });
      } else {
        delete papeis[nome];
        this.data.updateOfficer(officer.id, { units: atuais.filter((u) => u !== nome), unitRoles: papeis });
      }
      return;
    }

    // Formações: tem → formador (quem a dá) → fora.
    if (coluna.tipo === 'Formação' && tem) {
      const papeis = { ...(officer.unitRoles ?? {}) };
      if (!papeis[coluna.nome]) {
        papeis[coluna.nome] = 'Formador';
        this.data.updateOfficer(officer.id, { unitRoles: papeis });
        return;
      }
      delete papeis[coluna.nome];
      this.data.updateOfficer(officer.id, { unitRoles: papeis });
    }

    this.data.toggleCertificate(
      { id: officer.id, name: officer.name },
      coluna.nome, coluna.tipo as CertificateKind, eu.name);
  }

  /** Títulos atribuídos a cada agente, em minúsculas, indexados por id. */
  private readonly titulosPorAgente = computed(() => {
    const m = new Map<string, Set<string>>();
    for (const c of this.data.certificates()) {
      const set = m.get(c.officerId) ?? new Set<string>();
      set.add(c.title.trim().toLowerCase());
      m.set(c.officerId, set);
    }
    return m;
  });

  /**
   * Escalões, do topo para a base — a mesma ordem da hierarquia de patentes.
   * Serve para separar visualmente a tabela, como no quadro do departamento.
   */
  private readonly escaloes: { nome: string; cor: string; patentes: string[] }[] = [
    { nome: 'Chefia', cor: 'text-gold-400', patentes: ['Chefe', 'Comandante'] },
    { nome: 'Supervisão', cor: 'text-sky-300', patentes: ['Tenente', 'Sargento'] },
    { nome: 'Coordenação', cor: 'text-indigo-300', patentes: ['Coordenador'] },
    { nome: 'Principais', cor: 'text-emerald-300', patentes: ['Agente Principal III', 'Agente Principal II', 'Agente Principal I'] },
    { nome: 'Agentes', cor: 'text-slate-300', patentes: ['Agente III', 'Agente II', 'Agente I'] },
    { nome: 'Provisórios', cor: 'text-amber-300', patentes: ['Agente Provisório'] },
  ];

  totalColunas(): number {
    return 4 + this.unidades.length + this.certificados.length + this.formacoes.length;
  }

  /** Linhas repartidas pelos escalões; só aparecem os que têm gente. */
  readonly grupos = computed(() => {
    const todas = this.linhas();
    return this.escaloes
      .map((e) => ({
        nome: e.nome,
        cor: e.cor,
        linhas: todas.filter((l) => e.patentes.includes(l.officer.rank ?? '')),
      }))
      .filter((g) => g.linhas.length > 0);
  });

  readonly linhas = computed(() => {
    const q = this.procura().trim().toLowerCase();
    const titulos = this.titulosPorAgente();
    const todas = [...this.unidades, ...this.certificados, ...this.formacoes];
    const inicioCert = this.unidades.length;
    const inicioForm = inicioCert + this.certificados.length;

    return this.data.officers()
      .filter((o) => !q || o.name.toLowerCase().includes(q) || o.badge.toLowerCase().includes(q) || (o.rank ?? '').toLowerCase().includes(q))
      .slice()
      .sort(byBadgeAsc)
      .map((officer) => {
        const t = titulos.get(officer.id) ?? new Set<string>();
        return {
          officer,
          marcas: todas.map((c, i) => ({
            coluna: c,
            tem: c.tem(officer, t),
            papel: this.papelNaColuna(officer, c),
            // separador visual no início de cada grupo
            primeira: i === 0 || i === inicioCert || i === inicioForm,
          })),
        };
      });
  });

  private naUnidade(o: Officer, nome: string): boolean {
    const units = o.units && o.units.length ? o.units : (o.division ? [o.division] : []);
    return units.includes(nome);
  }

  estadoCls(status: string): string {
    return status === 'EM SERVIÇO' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : status === 'FORA DE SERVIÇO' ? 'bg-slate-500/15 text-slate-300 border border-white/10'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }
}
