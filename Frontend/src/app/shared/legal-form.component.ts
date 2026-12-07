import { Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { DataService } from '../core/services/data.service';
import {
  LEGAL_NEEDS, LegalNeed, LegalRequest, PenalArticle, WarrantArticle
} from '../core/models/models';

/** Os passos do pedido, pela ordem em que se preenchem. */
const PASSOS = ['Apoio', 'Detido', 'Processo', 'Crimes', 'Resumo'] as const;
type Passo = typeof PASSOS[number];

/**
 * Pedido de apoio jurídico, em passos.
 *
 * Serve para criar e para corrigir: dá-se-lhe um pedido existente e o
 * formulário abre preenchido, mantendo o mesmo caminho. O último passo é o
 * resumo — o que segue para o foro relê-se antes de sair daqui.
 */
@Component({
  selector: 'app-legal-form',
  standalone: true,
  template: `
    <!-- O fecho é no rato a descer: arrastar a selecionar texto de dentro
         para fora não deita o pedido fora. -->
    <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto"
         (mousedown)="pedirParaFechar()">
      <div class="gov-card w-full max-w-2xl my-8" (mousedown)="$event.stopPropagation()">

        <div class="px-6 py-4 border-b border-white/10">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h3 class="font-display text-lg text-white">{{ pedido ? 'Corrigir pedido' : 'Pedido de Apoio Jurídico' }}</h3>
              <p class="text-xs text-slate-400 mt-0.5">Passo {{ indice() + 1 }} de {{ passos.length }} · {{ passo() }}</p>
            </div>
            <button (click)="pedirParaFechar()" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
          </div>

          <!-- Barra de progresso -->
          <div class="flex items-center gap-1 mt-3">
            @for (p of passos; track p; let i = $index) {
              <div class="flex-1 h-1.5 rounded-full transition-colors"
                   [class]="i < indice() ? 'bg-gold-500' : i === indice() ? 'bg-gold-500/60' : 'bg-white/10'"></div>
            }
          </div>
          <div class="hidden sm:flex justify-between mt-1.5">
            @for (p of passos; track p; let i = $index) {
              <span class="text-[10px]" [class]="i <= indice() ? 'text-gold-400' : 'text-slate-600'">{{ p }}</span>
            }
          </div>
        </div>

        <div class="p-6 space-y-4 min-h-[320px]">

          <!-- 1. Que apoio -->
          @if (passo() === 'Apoio') {
            <div>
              <label class="gov-label">De que precisas</label>
              <div class="grid gap-2 mt-2">
                @for (t of tipos; track t.id) {
                  <button (click)="escolherTipo(t.id)"
                          class="rounded-lg border px-4 py-3 text-left transition-colors"
                          [class]="f().typeNeeded === t.id
                            ? 'border-gold-500/60 bg-gold-500/10'
                            : 'border-white/10 hover:border-gold-500/40'">
                    <div class="font-semibold text-white text-sm">{{ t.label }}</div>
                    <div class="text-[11px] text-slate-400 mt-0.5">{{ t.desc }}</div>
                  </button>
                }
              </div>
            </div>

            <!-- Advogado privado: escolhe-se entre os do registo do foro -->
            @if (comAdvogadoPrivado()) {
              <div>
                <label class="gov-label">Advogado privado do detido</label>
                <select [value]="f().privateLawyerId ?? ''" (change)="escolherAdvogado($any($event.target).value)"
                        class="field mt-1" [class]="falha('privateLawyerId') ? '!border-red-500' : ''">
                  <option value="">— Escolhe o advogado —</option>
                  @for (a of advogados(); track a.id) {
                    <option [value]="a.id">{{ a.fullName }} · Cédula {{ a.barNumber }}</option>
                  }
                </select>
                @if (falha('privateLawyerId')) { <p class="text-xs text-red-300 mt-1">{{ falha('privateLawyerId') }}</p> }
                @if (!advogados().length) {
                  <p class="text-xs text-amber-300 mt-1">Ainda não há advogados registados no sistema.</p>
                } @else {
                  <p class="text-[11px] text-slate-500 mt-1">
                    É ele que leva a chamada no Discord — a tag vai para o advogado, não para o cargo.
                  </p>
                }
              </div>
            }

            <div>
              <label class="gov-label">Assunto</label>
              <input [value]="f().subject" (input)="set('subject', $any($event.target).value)"
                     class="field mt-1" [class]="falha('subject') ? '!border-red-500' : ''"
                     placeholder="Ex: Assistência em interrogatório" />
              @if (falha('subject')) { <p class="text-xs text-red-300 mt-1">{{ falha('subject') }}</p> }
            </div>
          }

          <!-- 2. Detido -->
          @if (passo() === 'Detido') {
            <p class="text-xs text-slate-400">
              Se o detido ainda não constar do registo de civis, fica registado com o nome e o NSS que escreveres aqui.
            </p>
            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="gov-label">Nome do detido</label>
                <input [value]="f().detaineeName ?? ''" (input)="set('detaineeName', $any($event.target).value)"
                       class="field mt-1" placeholder="Nome completo" [attr.list]="'civNomes'" />
                <datalist id="civNomes">
                  @for (c of data.civilians(); track c.id) { <option [value]="c.fullName"></option> }
                </datalist>
              </div>
              <div>
                <label class="gov-label">NSS</label>
                <input [value]="f().detaineeNss ?? ''" (input)="set('detaineeNss', $any($event.target).value)"
                       class="field mt-1" placeholder="Ex: 10023456" [attr.list]="'civNssJur'" />
                <datalist id="civNssJur">
                  @for (c of data.civilians(); track c.id) { <option [value]="c.nss">{{ c.fullName }}</option> }
                </datalist>
              </div>
            </div>

            @if (civilConhecido(); as c) {
              <div class="rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-300">
                Já registado: {{ c.fullName }} · NSS {{ c.nss }}
              </div>
            } @else if ((f().detaineeNss ?? '').trim()) {
              <div class="rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs text-amber-300">
                NSS por registar — o cidadão fica registado com este pedido.
              </div>
            }
          }

          <!-- 3. Processo -->
          @if (passo() === 'Processo') {
            <div>
              <label class="gov-label">Origem do pedido</label>
              <div class="flex gap-2 mt-1">
                @for (k of origens; track k) {
                  <button (click)="set('recordKind', k)" class="chip cursor-pointer"
                          [class]="f().recordKind === k
                            ? 'bg-gold-500 text-navy-950 border border-gold-500'
                            : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">{{ k }}</button>
                }
              </div>
            </div>

            <div>
              <label class="gov-label">Número do {{ (f().recordKind ?? 'relatório').toLowerCase() }}</label>
              <input [value]="f().recordRef ?? ''" (input)="set('recordRef', $any($event.target).value)"
                     class="field mt-1" placeholder="Ex: RP-00123" />
            </div>

            <div>
              <label class="gov-label">Detalhes</label>
              <textarea [value]="f().details ?? ''" (input)="set('details', $any($event.target).value)" rows="5"
                        class="field mt-1" placeholder="O que se passou e o que é preciso do foro."></textarea>
            </div>
          }

          <!-- 4. Crimes -->
          @if (passo() === 'Crimes') {
            <div>
              <label class="gov-label">Crimes imputados</label>
              <input [value]="procuraArtigo()" (input)="procuraArtigo.set($any($event.target).value)"
                     class="field mt-1" placeholder="Procurar artigo por número ou nome…" />
            </div>

            @if (artigos().length) {
              <div class="flex flex-wrap gap-1.5">
                @for (a of artigos(); track a.code) {
                  <button (click)="tirarArtigo(a)" class="chip bg-gold-500/15 text-gold-300 border border-gold-500/40 hover:!border-red-500/50">
                    {{ a.code }} · {{ a.title }} ✕
                  </button>
                }
              </div>
            }

            <div class="rounded-lg border border-white/10 bg-navy-950/50 max-h-56 overflow-y-auto divide-y divide-white/5">
              @for (a of artigosFiltrados(); track a.code) {
                <button (click)="juntarArtigo(a)" class="w-full text-left px-3 py-2 hover:bg-white/[0.04] transition-colors"
                        [disabled]="temArtigo(a.code)" [class.opacity-40]="temArtigo(a.code)">
                  <span class="font-mono text-gold-400 text-xs">{{ a.code }}</span>
                  <span class="text-sm text-slate-200 ml-2">{{ a.title }}</span>
                </button>
              } @empty {
                <p class="px-3 py-6 text-center text-sm text-slate-500">Nenhum artigo corresponde à procura.</p>
              }
            </div>
          }

          <!-- 5. Resumo -->
          @if (passo() === 'Resumo') {
            @if (emFalta().length) {
              <div class="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2.5">
                <div class="text-red-300 text-xs font-semibold">Falta preencher antes de enviar:</div>
                <ul class="text-xs text-slate-300 mt-1 list-disc list-inside">
                  @for (x of emFalta(); track x.campo) {
                    <li>{{ x.texto }} <button (click)="indice.set(x.passo - 1)" class="text-gold-400 hover:underline">ir ao passo {{ x.passo }}</button></li>
                  }
                </ul>
              </div>
            } @else {
              <p class="text-xs text-slate-400">Relê o pedido antes de enviar. O foro é avisado no Discord assim que sair daqui.</p>
            }

            <div class="rounded-lg border border-white/10 divide-y divide-white/5 text-sm">
              <div class="px-4 py-2.5 flex justify-between gap-3">
                <span class="gov-label">Apoio</span><span class="text-slate-200 text-right">{{ f().typeNeeded }}</span>
              </div>
              @if (comAdvogadoPrivado()) {
                <div class="px-4 py-2.5 flex justify-between gap-3">
                  <span class="gov-label">Advogado privado</span><span class="text-slate-200 text-right">{{ f().privateLawyerName || '—' }}</span>
                </div>
              }
              <div class="px-4 py-2.5 flex justify-between gap-3">
                <span class="gov-label">Assunto</span><span class="text-slate-200 text-right">{{ f().subject }}</span>
              </div>
              <div class="px-4 py-2.5 flex justify-between gap-3">
                <span class="gov-label">Detido</span>
                <span class="text-slate-200 text-right">
                  {{ f().detaineeName || '—' }}{{ f().detaineeNss ? ' · NSS ' + f().detaineeNss : '' }}
                </span>
              </div>
              <div class="px-4 py-2.5 flex justify-between gap-3">
                <span class="gov-label">{{ f().recordKind || 'Processo' }}</span>
                <span class="text-slate-200 text-right">{{ f().recordRef || '—' }}</span>
              </div>
              <div class="px-4 py-2.5">
                <span class="gov-label">Crimes</span>
                @if (artigos().length) {
                  <div class="flex flex-wrap gap-1 mt-1.5">
                    @for (a of artigos(); track a.code) {
                      <span class="chip !py-0.5 text-[10px] bg-navy-800 text-slate-300 border border-white/10">{{ a.code }}</span>
                    }
                  </div>
                } @else {
                  <div class="text-slate-500 text-xs mt-1">Nenhum artigo indicado.</div>
                }
              </div>
              @if (f().details) {
                <div class="px-4 py-2.5">
                  <span class="gov-label">Detalhes</span>
                  <p class="text-slate-200 mt-1 whitespace-pre-line">{{ f().details }}</p>
                </div>
              }
            </div>
          }

          @if (erro()) { <p class="text-sm text-red-300">{{ erro() }}</p> }
        </div>

        <div class="px-6 py-4 border-t border-white/10 flex items-center justify-between gap-2">
          <button (click)="anterior()" [disabled]="indice() === 0"
                  class="btn-ghost disabled:opacity-30 disabled:cursor-not-allowed">← Anterior</button>

          <div class="flex gap-2">
            <button (click)="pedirParaFechar()" class="btn-ghost">Cancelar</button>
            @if (indice() < passos.length - 1) {
              <button (click)="seguinte()" class="btn-gold">Seguinte →</button>
            } @else {
              <button (click)="submeter()" [disabled]="aEnviar() || emFalta().length > 0"
                      class="btn-gold disabled:opacity-40 disabled:cursor-not-allowed">
                {{ aEnviar() ? 'A enviar…' : (pedido ? 'Guardar alterações' : 'Enviar pedido') }}
              </button>
            }
          </div>
        </div>
      </div>
    </div>
  `
})
export class LegalFormComponent {
  readonly data = inject(DataService);

  /** Pedido a corrigir; vazio quando é um pedido novo. */
  @Input() pedido: LegalRequest | null = null;
  @Output() fechar = new EventEmitter<void>();
  @Output() guardado = new EventEmitter<LegalRequest>();

  readonly passos = PASSOS;
  readonly tipos = LEGAL_NEEDS;
  readonly origens: ('Relatório' | 'Incidente')[] = ['Relatório', 'Incidente'];

  readonly indice = signal(0);
  readonly passo = computed<Passo>(() => PASSOS[this.indice()]);
  readonly erro = signal('');
  readonly aEnviar = signal(false);
  readonly procuraArtigo = signal('');

  readonly f = signal<Partial<LegalRequest>>({
    typeNeeded: 'Advogado' as LegalNeed,
    subject: '',
    details: '',
    detaineeName: '',
    detaineeNss: '',
    recordKind: 'Relatório',
    recordRef: '',
    articles: [],
  });

  /** Campos em que já se mexeu — o aviso só aparece depois disso. */
  private readonly tocados = signal<Set<string>>(new Set());

  ngOnInit(): void {
    if (this.pedido) {
      const p = this.pedido;
      this.f.set({
        typeNeeded: p.typeNeeded,
        subject: p.subject,
        details: p.details,
        detaineeName: p.detaineeName ?? '',
        detaineeNss: p.detaineeNss ?? '',
        recordKind: p.recordKind ?? 'Relatório',
        recordRef: p.recordRef ?? '',
        articles: [...(p.articles ?? [])],
        privateLawyerId: p.privateLawyerId,
        privateLawyerName: p.privateLawyerName,
      });
    }
  }

  set<K extends keyof LegalRequest>(campo: K, valor: any): void {
    this.f.update((x) => ({ ...x, [campo]: valor }));
    this.tocados.update((t) => new Set(t).add(String(campo)));
  }

  /** Os artigos escolhidos — nunca indefinidos, para o template os ler direto. */
  readonly artigos = computed<WarrantArticle[]>(() => this.f().articles ?? []);

  /** Os advogados registados no foro — é entre eles que se escolhe o privado. */
  readonly advogados = computed(() =>
    this.data.legals().filter((l) => l.type === 'Advogado' && l.status === 'Válido'));

  readonly comAdvogadoPrivado = computed(() =>
    String(this.f().typeNeeded ?? '').startsWith('Advogado privado'));

  /** O detido já consta do registo de civis? */
  readonly civilConhecido = computed(() => {
    const nss = (this.f().detaineeNss ?? '').trim();
    return nss ? this.data.civilians().find((c) => c.nss === nss) ?? null : null;
  });

  escolherTipo(t: LegalNeed): void {
    this.set('typeNeeded', t);
    if (!String(t).startsWith('Advogado privado')) {
      this.f.update((x) => ({ ...x, privateLawyerId: undefined, privateLawyerName: undefined }));
    }
  }

  escolherAdvogado(id: string): void {
    const a = this.advogados().find((x) => x.id === id);
    this.f.update((x) => ({ ...x, privateLawyerId: id || undefined, privateLawyerName: a?.fullName }));
    this.tocados.update((t) => new Set(t).add('privateLawyerId'));
  }

  // ---- artigos ----
  readonly artigosFiltrados = computed(() => {
    const q = this.procuraArtigo().trim().toLowerCase();
    const todos = this.data.penalCode();
    if (!q) return todos.slice(0, 40);
    return todos.filter((a) => a.code.toLowerCase().includes(q) || a.title.toLowerCase().includes(q)).slice(0, 40);
  });

  temArtigo(code: string): boolean {
    return (this.f().articles ?? []).some((a) => a.code === code);
  }

  juntarArtigo(a: PenalArticle): void {
    if (this.temArtigo(a.code)) return;
    this.f.update((x) => ({ ...x, articles: [...(x.articles ?? []), { code: a.code, title: a.title }] }));
  }

  tirarArtigo(a: WarrantArticle): void {
    this.f.update((x) => ({ ...x, articles: (x.articles ?? []).filter((y) => y.code !== a.code) }));
  }

  // ---- validação ----
  readonly emFalta = computed(() => {
    const v = this.f();
    const faltas: { campo: string; texto: string; passo: number }[] = [];
    if (!(v.subject ?? '').trim()) faltas.push({ campo: 'subject', texto: 'Assunto do pedido.', passo: 1 });
    if (this.comAdvogadoPrivado() && !v.privateLawyerId) {
      faltas.push({ campo: 'privateLawyerId', texto: 'Advogado privado do detido.', passo: 1 });
    }
    return faltas;
  });

  falha(campo: string): string {
    if (!this.tocados().has(campo)) return '';
    return this.emFalta().find((x) => x.campo === campo)?.texto ?? '';
  }

  seguinte(): void {
    if (this.passo() === 'Apoio') {
      this.tocados.update((t) => new Set(t).add('subject').add('privateLawyerId'));
      const problema = this.emFalta().find((x) => x.passo === 1);
      if (problema) { this.erro.set(problema.texto); return; }
    }
    this.erro.set('');
    this.indice.update((i) => Math.min(i + 1, PASSOS.length - 1));
  }

  anterior(): void {
    this.erro.set('');
    this.indice.update((i) => Math.max(i - 1, 0));
  }

  submeter(): void {
    if (this.emFalta().length) { this.indice.set(PASSOS.length - 1); return; }

    this.aEnviar.set(true);
    this.erro.set('');

    const pedir = this.pedido
      ? this.data.editLegalRequest(this.pedido.id, this.f())
      : this.data.addLegalRequest(this.f());

    pedir.subscribe({
      next: (novo) => { this.aEnviar.set(false); this.guardado.emit(novo); this.fechar.emit(); },
      error: (e) => {
        this.aEnviar.set(false);
        this.erro.set(e?.error?.message ?? 'Não foi possível enviar o pedido.');
      }
    });
  }

  /** Fechar com coisas escritas pede confirmação. */
  pedirParaFechar(): void {
    const v = this.f();
    const escreveu = !!((v.subject ?? '').trim() || (v.details ?? '').trim()
      || (v.detaineeName ?? '').trim() || (v.articles ?? []).length);
    if (!escreveu || this.pedido || confirm('Fechar o pedido? O que escreveste perde-se.')) {
      this.fechar.emit();
    }
  }
}
