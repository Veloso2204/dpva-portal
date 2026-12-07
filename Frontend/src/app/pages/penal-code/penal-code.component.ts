import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmService, ToastService } from '../../core/services/ui.service';
import { PenalArticle, PENAL_CATEGORIES, PENAL_SEVERITIES } from '../../core/models/models';
import { PaginatorComponent, PageSizeService, pageSlice } from '../../shared/paginator.component';

@Component({
  selector: 'app-penal-code',
  standalone: true,
  imports: [FormsModule, PaginatorComponent],
  template: `
    <section class="max-w-7xl mx-auto px-4 py-12">
      <header class="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span class="gov-label">Legislação</span>
          <h1 class="font-display text-3xl md:text-4xl text-white mt-1">Código Penal — Artigos Comuns</h1>
          <p class="text-slate-400 mt-2 max-w-2xl">Referência rápida dos artigos mais aplicados em Vila Aurora, com coima e pena de prisão associadas.</p>
        </div>
        @if (canManage()) {
          <button (click)="openCreate()" class="btn-gold whitespace-nowrap">+ Novo artigo</button>
        }
      </header>

      <div class="mb-4">
        <div class="relative max-w-md">
          <svg class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input [value]="query()" (input)="query.set($any($event.target).value); page.set(1)" class="field !pl-9" placeholder="Pesquisar por artigo ou descrição…" />
        </div>
      </div>
      <div class="flex flex-wrap gap-2 mb-6">
        <button (click)="setCat('Todas')" class="chip" [class]="chip('Todas')">Todas</button>
        @for (c of categories; track c) { <button (click)="setCat(c)" class="chip" [class]="chip(c)">{{ c }}</button> }
      </div>

      <div class="gov-card overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-navy-800 text-slate-300 text-left">
              <tr>
                <th class="px-4 py-3 font-semibold">Artigo</th>
                <th class="px-4 py-3 font-semibold">Descrição</th>
                <th class="px-4 py-3 font-semibold hidden md:table-cell">Categoria</th>
                <th class="px-4 py-3 font-semibold">Gravidade</th>
                <th class="px-4 py-3 font-semibold text-right">Coima</th>
                <th class="px-4 py-3 font-semibold text-right">Prisão</th>
                @if (canManage()) { <th class="px-4 py-3 font-semibold text-right">Ações</th> }
              </tr>
            </thead>
            <tbody>
              @for (a of paged(); track a.code) {
                <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                  <td class="px-4 py-3 font-mono text-gold-400 whitespace-nowrap">{{ a.code }}</td>
                  <td class="px-4 py-3">
                    <button (click)="selected.set(a)" class="text-left text-slate-200 hover:text-gold-400 transition-colors">{{ a.title }}</button>
                  </td>
                  <td class="px-4 py-3 text-slate-400 hidden md:table-cell">{{ a.category }}</td>
                  <td class="px-4 py-3"><span class="chip" [class]="sev(a.severity)">{{ a.severity }}</span></td>
                  <td class="px-4 py-3 text-right text-slate-200 whitespace-nowrap">$ {{ a.fine.toLocaleString('pt-PT') }}</td>
                  <td class="px-4 py-3 text-right text-slate-200 whitespace-nowrap">{{ a.jail === 0 ? '—' : a.jail + ' m' }}</td>
                  @if (canManage()) {
                    <td class="px-4 py-3 text-right whitespace-nowrap">
                      <button (click)="openEdit(a)" class="btn-ghost !py-1 !px-2 text-xs">Editar</button>
                      <button (click)="remove(a)" class="btn-ghost !py-1 !px-2 text-xs ml-1 !text-red-300 hover:!border-red-500/40">Eliminar</button>
                    </td>
                  }
                </tr>
              }
              @empty {
                <tr><td [attr.colspan]="canManage() ? 7 : 6" class="px-4 py-8 text-center text-slate-500">Nenhum artigo nesta categoria.</td></tr>
              }
            </tbody>
          </table>
        </div>
        <app-paginator [total]="filtered().length" [page]="page()" [pageSize]="pageSize" (pageChange)="page.set($event)" />
      </div>
      <p class="text-xs text-slate-500 mt-4">Valores indicativos. O Código Penal completo encontra-se disponível no Departamento.</p>
    </section>

    <!-- Modal de detalhe do artigo -->
    @if (selected(); as a) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" (click)="selected.set(null)">
        <div class="gov-card w-full max-w-lg max-h-[85vh] overflow-y-auto" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div>
              <div class="font-mono text-gold-400">{{ a.code }}</div>
              <h3 class="font-display text-lg text-white">{{ a.title }}</h3>
            </div>
            <button (click)="selected.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          @if (a.body) {
            <div class="px-6 pt-5">
              <div class="gov-label mb-2">Descrição do artigo</div>
              <div class="space-y-2.5">
                @for (b of corpo(a.body); track $index) {
                  @switch (b.tipo) {
                    @case ('numero') {
                      <div class="flex gap-2.5 text-sm leading-relaxed">
                        <span class="font-mono text-gold-400 shrink-0 pt-px">{{ b.num }}</span>
                        <span class="text-slate-200">{{ b.texto }}</span>
                      </div>
                    }
                    @case ('alinea') {
                      <div class="flex gap-2.5 text-sm leading-relaxed ml-5">
                        <span class="font-mono text-slate-400 shrink-0 pt-px">{{ b.num }}</span>
                        <span class="text-slate-300">{{ b.texto }}</span>
                      </div>
                    }
                    @case ('pena') {
                      <div class="rounded-lg border border-gold-500/25 bg-gold-500/5 px-3 py-2.5">
                        <div class="gov-label text-gold-400/80 mb-0.5">Pena</div>
                        <p class="text-sm text-slate-200 leading-relaxed">{{ b.texto }}</p>
                      </div>
                    }
                    @default {
                      <p class="text-sm text-slate-200 leading-relaxed">{{ b.texto }}</p>
                    }
                  }
                }
              </div>
            </div>
          }
          <div class="p-6 grid grid-cols-2 gap-4 text-sm">
            <div><div class="gov-label">Categoria</div><div class="text-slate-200 mt-1">{{ a.category }}</div></div>
            <div><div class="gov-label">Gravidade</div><div class="mt-1"><span class="chip" [class]="sev(a.severity)">{{ a.severity }}</span></div></div>
            <div><div class="gov-label">Coima</div><div class="text-slate-200 mt-1">$ {{ a.fine.toLocaleString('pt-PT') }}</div></div>
            <div><div class="gov-label">Pena de Prisão</div><div class="text-slate-200 mt-1">{{ a.jail === 0 ? 'Sem pena de prisão' : a.jail + ' meses' }}</div></div>
          </div>
        </div>
      </div>
    }

    <!-- Modal de criar / editar artigo (procurador) -->
    @if (editing(); as f) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" (click)="editing.set(null)">
        <div class="gov-card w-full max-w-2xl max-h-[90vh] overflow-y-auto" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">{{ f.id ? 'Editar artigo' : 'Novo artigo' }}</h3>
            <button (click)="editing.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label class="gov-label">Artigo</label>
                <input class="field mt-1" [(ngModel)]="f.code" placeholder="Art. 21.º" />
              </div>
              <div class="md:col-span-2">
                <label class="gov-label">Título / Descrição</label>
                <input class="field mt-1" [(ngModel)]="f.title" placeholder="Condução perigosa" />
              </div>
            </div>

            <div>
              <label class="gov-label">Corpo do artigo</label>
              <textarea class="field mt-1 font-mono text-xs" rows="10" [(ngModel)]="f.body"
                placeholder="1. Quem conduzir de forma perigosa...&#10;   a) em zona urbana;&#10;   b) sob influência de álcool.&#10;&#10;Punição: coima até $5.000 e prisão até 6 meses."></textarea>
              <p class="text-xs text-slate-500 mt-1">Escreva os pontos numerados, alíneas e a linha de punição. As quebras de linha e a indentação são preservadas.</p>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="gov-label">Categoria</label>
                <select class="field mt-1" [(ngModel)]="f.category">
                  @for (c of categories; track c) { <option [value]="c">{{ c }}</option> }
                </select>
              </div>
              <div>
                <label class="gov-label">Gravidade</label>
                <select class="field mt-1" [(ngModel)]="f.severity">
                  @for (s of severities; track s) { <option [value]="s">{{ s }}</option> }
                </select>
              </div>
              <div>
                <label class="gov-label">Coima ($)</label>
                <input type="number" min="0" class="field mt-1" [(ngModel)]="f.fine" />
              </div>
              <div>
                <label class="gov-label">Prisão (meses, 0 = nenhuma)</label>
                <input type="number" min="0" class="field mt-1" [(ngModel)]="f.jail" />
              </div>
            </div>
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="editing.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="save()" class="btn-gold">{{ f.id ? 'Guardar' : 'Adicionar' }}</button>
          </div>
        </div>
      </div>
    }
  `
})
export class PenalCodeComponent {
  private readonly data = inject(DataService);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  readonly articles = this.data.penalCode;
  readonly categories = PENAL_CATEGORIES;
  readonly severities = PENAL_SEVERITIES;
  readonly cat = signal<string>('Todas');
  readonly selected = signal<PenalArticle | null>(null);
  readonly editing = signal<PenalArticle | null>(null);

  // Só o procurador (jurídico com sessão do tipo Procurador) pode gerir o código penal.
  readonly canManage = computed(() =>
    this.auth.isLegalLoggedIn() && this.auth.legalUser()?.type === 'Procurador'
  );

  /**
   * Parte a descrição do artigo em blocos legíveis.
   *
   * Os artigos vêm num bloco só: números de parágrafo, alíneas
   * e a frase da pena no fim. Ler isso corrido é penoso, por isso separa-se
   * cada parte e a pena fica destacada, que é o que se procura na prática.
   */
  corpo(body: string): { tipo: 'paragrafo' | 'numero' | 'alinea' | 'pena'; num?: string; texto: string }[] {
    return body
      .split(/\r?\n/)
      .map((l) => l.trim().replace(/\s+\./g, '.'))   // tolera espaço antes do ponto final
      .filter(Boolean)
      .map((linha) => {
        if (/^(punível|punido|pena)\b/i.test(linha)) return { tipo: 'pena' as const, texto: linha };

        const numero = linha.match(/^(\d+)\s*[.)-]\s*(.+)$/);
        if (numero) return { tipo: 'numero' as const, num: numero[1] + '.', texto: numero[2] };

        const alinea = linha.match(/^([a-z])\s*\)\s*(.+)$/i);
        if (alinea) return { tipo: 'alinea' as const, num: alinea[1] + ')', texto: alinea[2] };

        return { tipo: 'paragrafo' as const, texto: linha };
      });
  }

  readonly query = signal('');
  readonly filtered = computed(() => {
    const q = this.query().trim().toLowerCase();
    const cat = this.cat();
    return this.articles().filter((a) => {
      if (cat !== 'Todas' && a.category !== cat) return false;
      if (q && !(a.code.toLowerCase().includes(q) || a.title.toLowerCase().includes(q) || (a.body ?? '').toLowerCase().includes(q))) return false;
      return true;
    });
  });
  // Registos por página: preferência do utilizador, escolhida no paginador.
  private readonly pageSizes = inject(PageSizeService);
  get pageSize(): number { return this.pageSizes.size(); }
  readonly page = signal(1);
  readonly paged = computed(() => pageSlice(this.filtered(), this.page(), this.pageSize));
  setCat(c: string): void { this.cat.set(c); this.page.set(1); }

  openCreate(): void {
    this.editing.set({ code: '', title: '', body: '', category: 'Contra Pessoas', severity: 'Crime', fine: 0, jail: 0 });
  }
  openEdit(a: PenalArticle): void {
    this.editing.set({ ...a });
  }
  save(): void {
    const f = this.editing();
    if (!f) return;
    if (!f.code.trim() || !f.title.trim()) { this.toast.error('Preencha o artigo e o título.'); return; }
    const payload: PenalArticle = {
      ...f,
      code: f.code.trim(), title: f.title.trim(), body: (f.body ?? '').trim() || undefined,
      fine: Number(f.fine) || 0, jail: Number(f.jail) || 0
    };
    if (f.id) this.data.updatePenalArticle(f.id, payload);
    else this.data.addPenalArticle(payload);
    this.editing.set(null);
  }
  async remove(a: PenalArticle): Promise<void> {
    if (!a.id) { this.toast.error('Este artigo não pode ser eliminado.'); return; }
    const ok = await this.confirm.ask({
      title: 'Eliminar artigo',
      message: `Eliminar o ${a.code} — ${a.title}? Esta ação é permanente.`,
      confirmText: 'Eliminar', danger: true
    });
    if (ok) this.data.deletePenalArticle(a.id);
  }

  chip(c: string): string {
    return this.cat() === c ? 'bg-gold-500 text-navy-950 border border-gold-500'
      : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40';
  }
  sev(s: PenalArticle['severity']): string {
    return s === 'Contraordenação' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : s === 'Crime' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-red-500/15 text-red-300 border border-red-500/30';
  }
}
