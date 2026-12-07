import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { AuditService } from '../core/services/audit.service';
import { AuditActorType, AuditLog } from '../core/models/models';
import { PageSizeService, PaginatorComponent } from './paginator.component';

/**
 * Registo de atividade (painel de comando).
 *
 * Tudo o que acontece no portal, com o detalhe de cada linha: o que mudou
 * campo a campo, quem fez, de que IP e navegador, e as outras linhas da mesma
 * ação. Paginado e filtrado no servidor.
 */
@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [PaginatorComponent],
  template: `
    <div class="flex items-start justify-between gap-3 mb-4 flex-wrap">
      <div>
        <h3 class="font-display text-lg text-white">Registo de Atividade</h3>
        <p class="text-sm text-slate-400">
          Tudo o que é feito no portal — quem, o quê, quando e de onde. Guardado durante {{ audit.retentionDays() }} dias.
        </p>
      </div>
      <button (click)="audit.load()" [disabled]="audit.loading()" class="btn-ghost text-xs !py-1.5 disabled:opacity-50">
        {{ audit.loading() ? 'A carregar…' : 'Atualizar' }}
      </button>
    </div>

    <!-- Filtros -->
    <div class="gov-card p-4 mb-4">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div class="lg:col-span-2">
          <label class="gov-label">Pesquisar</label>
          <input [value]="audit.filters().q ?? ''" (input)="pesquisar($any($event.target).value)"
                 class="field mt-1" placeholder="Nome, registo, detalhe ou IP…" />
        </div>
        <div>
          <label class="gov-label">Ação</label>
          <select (change)="audit.setFilters({ action: $any($event.target).value })" class="field mt-1">
            <option value="" [selected]="!audit.filters().action">Todas</option>
            @for (a of audit.actions(); track a) { <option [value]="a" [selected]="audit.filters().action === a">{{ a }}</option> }
          </select>
        </div>
        <div>
          <label class="gov-label">Registo</label>
          <select (change)="audit.setFilters({ entity: $any($event.target).value })" class="field mt-1">
            <option value="" [selected]="!audit.filters().entity">Todos</option>
            @for (e of audit.entities(); track e) { <option [value]="e" [selected]="audit.filters().entity === e">{{ e }}</option> }
          </select>
        </div>
        <div>
          <label class="gov-label">Quem</label>
          <select (change)="audit.setFilters({ actorType: $any($event.target).value, actorId: '' })" class="field mt-1">
            <option value="" [selected]="!audit.filters().actorType">Todos</option>
            @for (t of tiposAtor; track t.id) { <option [value]="t.id" [selected]="audit.filters().actorType === t.id">{{ t.label }}</option> }
          </select>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="gov-label">De</label>
            <input type="date" [value]="audit.filters().from ?? ''" (change)="audit.setFilters({ from: $any($event.target).value })" class="field mt-1 !px-2" />
          </div>
          <div>
            <label class="gov-label">Até</label>
            <input type="date" [value]="audit.filters().to ?? ''" (change)="audit.setFilters({ to: $any($event.target).value })" class="field mt-1 !px-2" />
          </div>
        </div>
      </div>

      @if (filtrosEspeciais().length || temFiltros()) {
        <div class="flex items-center gap-2 flex-wrap mt-3 pt-3 border-t border-white/5">
          @for (f of filtrosEspeciais(); track f.label) {
            <span class="chip bg-gold-500/10 text-gold-300 border border-gold-500/30 inline-flex items-center gap-1.5">
              {{ f.label }}
              <button (click)="audit.setFilters(f.limpar)" class="hover:text-white" aria-label="Tirar filtro">×</button>
            </span>
          }
          <button (click)="audit.clearFilters()" class="text-xs text-slate-400 hover:text-white ml-auto">Limpar filtros</button>
        </div>
      }
    </div>

    @if (audit.erro()) { <p class="text-sm text-red-300 mb-3">{{ audit.erro() }}</p> }

    <div class="gov-card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead class="bg-navy-800 text-slate-300 text-left">
            <tr>
              <th class="px-4 py-3 whitespace-nowrap">Data/Hora</th>
              <th class="px-4 py-3">Quem</th>
              <th class="px-4 py-3">Ação</th>
              <th class="px-4 py-3">Registo</th>
              <th class="px-4 py-3 hidden lg:table-cell">Resumo</th>
              <th class="px-2 py-3"></th>
            </tr>
          </thead>
          <tbody>
            @for (log of audit.logs(); track log.id) {
              <tr (click)="alternar(log.id)" class="border-t border-white/5 hover:bg-white/[0.03] cursor-pointer align-top"
                  [class.bg-navy-900]="aberto() === log.id">
                <td class="px-4 py-3 text-slate-400 whitespace-nowrap font-mono text-xs">{{ hora(log.createdAt) }}</td>
                <td class="px-4 py-3">
                  <div class="text-white">{{ log.actor }}</div>
                  @if (log.actorType) {
                    <span class="text-[10px] uppercase tracking-wide" [class]="atorCls(log.actorType)">{{ rotuloAtor(log.actorType) }}</span>
                  }
                </td>
                <td class="px-4 py-3 whitespace-nowrap"><span class="chip" [class]="acaoCls(log.action)">{{ log.action }}</span></td>
                <td class="px-4 py-3">
                  <div class="text-slate-200">{{ log.entity }}</div>
                  @if (log.entityLabel || log.entityId) {
                    <div class="text-xs text-slate-500">{{ log.entityLabel }}{{ log.entityId ? ' · #' + log.entityId : '' }}</div>
                  }
                </td>
                <td class="px-4 py-3 text-slate-400 hidden lg:table-cell max-w-md">
                  <span class="line-clamp-2">{{ log.detail || '—' }}</span>
                </td>
                <td class="px-2 py-3 text-slate-500">
                  <svg width="16" height="16" class="transition-transform" [class.rotate-180]="aberto() === log.id" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
                </td>
              </tr>

              @if (aberto() === log.id) {
                <tr class="bg-navy-950/60">
                  <td colspan="6" class="px-4 py-4">
                    <div class="grid lg:grid-cols-3 gap-5">
                      <!-- O que mudou -->
                      <div class="lg:col-span-2 min-w-0">
                        <div class="gov-label mb-2">{{ tituloAlteracoes(log) }}</div>
                        @if (alteracoes(log).length) {
                          <div class="rounded-lg border border-white/10 overflow-hidden">
                            <table class="w-full text-xs">
                              <thead class="bg-navy-800/70 text-slate-400 text-left">
                                <tr>
                                  <th class="px-3 py-2 w-1/4">Campo</th>
                                  @if (log.action !== 'Criou') { <th class="px-3 py-2">Antes</th> }
                                  @if (log.action !== 'Eliminou') { <th class="px-3 py-2">{{ log.action === 'Criou' ? 'Valor' : 'Depois' }}</th> }
                                </tr>
                              </thead>
                              <tbody>
                                @for (c of alteracoes(log); track c.campo) {
                                  <tr class="border-t border-white/5 align-top">
                                    <td class="px-3 py-2 text-slate-300">
                                      {{ c.nome }}
                                      @if (c.nome !== c.campo) { <div class="text-[10px] text-slate-600 font-mono">{{ c.campo }}</div> }
                                    </td>
                                    @if (log.action !== 'Criou') {
                                      <td class="px-3 py-2 text-red-200/80 break-all whitespace-pre-wrap">{{ texto(c.de) }}</td>
                                    }
                                    @if (log.action !== 'Eliminou') {
                                      <td class="px-3 py-2 text-emerald-200/90 break-all whitespace-pre-wrap">{{ texto(c.para) }}</td>
                                    }
                                  </tr>
                                }
                              </tbody>
                            </table>
                          </div>
                        } @else {
                          <p class="text-sm text-slate-300 whitespace-pre-line">{{ log.detail || 'Sem mais detalhe.' }}</p>
                        }
                      </div>

                      <!-- Contexto -->
                      <div class="space-y-2.5 text-xs">
                        <div class="gov-label">Contexto</div>
                        <div><span class="text-slate-500 mr-1">Data:</span> <span class="text-slate-200">{{ dataCompleta(log.createdAt) }}</span></div>
                        <div><span class="text-slate-500 mr-1">Quem:</span> <span class="text-slate-200">{{ log.actor }}</span>
                          @if (log.actorId) { <span class="text-slate-500"> (#{{ log.actorId }})</span> }</div>
                        @if (log.ip) { <div><span class="text-slate-500 mr-1">IP:</span> <span class="text-slate-200 font-mono">{{ log.ip }}</span></div> }
                        @if (log.userAgent) {
                          <div><span class="text-slate-500 mr-1">Navegador:</span> <span class="text-slate-200">{{ navegador(log.userAgent) }}</span>
                            <div class="text-[10px] text-slate-600 break-all mt-0.5">{{ log.userAgent }}</div></div>
                        }
                        @if (log.path) { <div><span class="text-slate-500 mr-1">Pedido:</span> <span class="text-slate-200 font-mono">{{ log.method }} {{ log.path }}</span></div> }
                        @if (log.requestId) { <div><span class="text-slate-500 mr-1">ID da ação:</span> <span class="text-slate-400 font-mono break-all">{{ log.requestId }}</span></div> }

                        <div class="flex flex-col gap-1.5 pt-2">
                          @if (log.requestId) {
                            <button (click)="audit.setFilters({ requestId: log.requestId }); $event.stopPropagation()" class="btn-ghost !py-1 text-xs text-left">Ver toda esta ação</button>
                          }
                          @if (log.entityId) {
                            <button (click)="audit.setFilters({ entity: log.entity, entityId: log.entityId }); $event.stopPropagation()" class="btn-ghost !py-1 text-xs text-left">Histórico deste registo</button>
                          }
                          @if (log.actorId && log.actorType) {
                            <button (click)="audit.setFilters({ actorType: log.actorType, actorId: log.actorId }); $event.stopPropagation()" class="btn-ghost !py-1 text-xs text-left">Tudo o que {{ log.actor }} fez</button>
                          }
                        </div>
                      </div>
                    </div>
                  </td>
                </tr>
              }
            } @empty {
              <tr><td colspan="6" class="px-4 py-10 text-center text-slate-500">
                {{ audit.loading() ? 'A carregar…' : (temFiltros() ? 'Nada encontrado com estes filtros.' : 'Sem atividade registada.') }}
              </td></tr>
            }
          </tbody>
        </table>
      </div>
      <app-paginator [total]="audit.total()" [page]="audit.page()" [pageSize]="sizes.size()" (pageChange)="audit.setPage($event)" />
    </div>
  `
})
export class AuditLogComponent implements OnInit, OnDestroy {
  readonly audit = inject(AuditService);
  readonly sizes = inject(PageSizeService);

  readonly aberto = signal<string | null>(null);
  private pesquisa?: ReturnType<typeof setTimeout>;

  readonly tiposAtor: { id: AuditActorType; label: string }[] = [
    { id: 'agente', label: 'Agentes' },
    { id: 'civil', label: 'Civis' },
    { id: 'foro', label: 'Foro' },
    { id: 'visitante', label: 'Visitantes' },
    { id: 'sistema', label: 'Sistema' },
  ];

  ngOnInit(): void { this.audit.load(); }
  ngOnDestroy(): void { clearTimeout(this.pesquisa); }

  /** Espera que se pare de escrever antes de pesquisar. */
  pesquisar(q: string): void {
    clearTimeout(this.pesquisa);
    this.pesquisa = setTimeout(() => this.audit.setFilters({ q: q.trim() }), 350);
  }

  alternar(id: string): void { this.aberto.set(this.aberto() === id ? null : id); }

  temFiltros(): boolean { return Object.keys(this.audit.filters()).length > 0; }

  /** Filtros que não têm campo no formulário (vêm dos botões do detalhe). */
  filtrosEspeciais(): { label: string; limpar: object }[] {
    const f = this.audit.filters();
    const out: { label: string; limpar: object }[] = [];
    if (f.requestId) out.push({ label: `Uma ação: ${f.requestId.slice(0, 8)}…`, limpar: { requestId: '' } });
    if (f.entityId) out.push({ label: `${f.entity ?? 'Registo'} #${f.entityId}`, limpar: { entityId: '' } });
    if (f.actorId) out.push({ label: `Conta #${f.actorId} (${this.rotuloAtor(f.actorType as AuditActorType)})`, limpar: { actorId: '' } });
    return out;
  }

  alteracoes(log: AuditLog): { campo: string; nome: string; de: unknown; para: unknown }[] {
    const nomes = this.audit.fields();
    return Object.entries(log.changes ?? {}).map(([campo, v]) => ({
      campo, nome: nomes[campo] ?? campo, de: v?.de ?? null, para: v?.para ?? null,
    }));
  }

  tituloAlteracoes(log: AuditLog): string {
    if (!log.changes) return 'Detalhe';
    return log.action === 'Criou' ? 'Dados do registo criado'
      : log.action === 'Eliminou' ? 'Dados do registo eliminado'
      : 'O que mudou';
  }

  texto(v: unknown): string {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v !== 'string') return JSON.stringify(v);
    // JSON guardado como texto (listas, avaliações…): mostra-se arrumado.
    if ((v.startsWith('{') || v.startsWith('[')) && v.length < 2000) {
      try { return JSON.stringify(JSON.parse(v), null, 1).replace(/\n\s*/g, ' '); } catch { /* texto normal */ }
    }
    return v;
  }

  hora(d: string): string {
    return new Date(d).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  dataCompleta(d: string): string {
    return new Date(d).toLocaleString('pt-PT', { dateStyle: 'full', timeStyle: 'medium' });
  }

  /** "Chrome · Windows" a partir do user agent. */
  navegador(ua: string): string {
    const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
      : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Outro';
    const s = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS'
      : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
    return s ? `${b} · ${s}` : b;
  }

  rotuloAtor(t?: AuditActorType): string {
    return { agente: 'Agente', civil: 'Civil', foro: 'Foro', visitante: 'Visitante', sistema: 'Sistema' }[t ?? 'sistema'] ?? '';
  }
  atorCls(t: AuditActorType): string {
    return t === 'agente' ? 'text-gold-400' : t === 'civil' ? 'text-sky-300' : t === 'foro' ? 'text-purple-300'
      : t === 'visitante' ? 'text-slate-400' : 'text-slate-500';
  }

  acaoCls(a: string): string {
    return a === 'Criou' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : a === 'Eliminou' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : a === 'Atualizou' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : a === 'Entrou' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : a === 'Saiu' ? 'bg-navy-700 text-slate-300 border border-white/15'
      : a === 'Consultou' ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
      : ['Falhou a entrada', 'Acesso negado', 'Bloqueado'].includes(a) ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
      : 'bg-gold-500/15 text-gold-300 border border-gold-500/30';
  }
}
