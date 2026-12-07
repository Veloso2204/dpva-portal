import { Component, EventEmitter, Output, computed, inject, signal } from '@angular/core';
import { DataService } from '../core/services/data.service';
import { MapPickerComponent } from './map-picker.component';
import { PenalArticle, WARRANT_KINDS, Warrant, WarrantArticle, WarrantKind } from '../core/models/models';

/** Os passos do pedido, pela ordem em que se preenchem. */
const PASSOS = ['Visado', 'Pedido', 'Local', 'Crimes', 'Provas', 'Resumo'] as const;
type Passo = typeof PASSOS[number];

/**
 * Pedido de mandado, em passos.
 *
 * O último passo é sempre o resumo: o agente relê o que escreveu antes de
 * assinar o pedido, porque a partir daí o documento segue para a supervisão.
 */
@Component({
  selector: 'app-warrant-form',
  standalone: true,
  imports: [MapPickerComponent],
  template: `
    <!-- O fecho é no rato a descer, não no clique: assim, arrastar a
         selecionar texto de dentro para fora já não deita o pedido fora. -->
    <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto"
         (mousedown)="pedirParaFechar()">
      <div class="gov-card w-full max-w-2xl my-8" (mousedown)="$event.stopPropagation()">

        <div class="px-6 py-4 border-b border-white/10">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h3 class="font-display text-lg text-white">Pedido de Mandado</h3>
              <p class="text-xs text-slate-400 mt-0.5">Passo {{ indice() + 1 }} de {{ passos.length }} · {{ passo() }}</p>
            </div>
            <button (click)="fechar.emit()" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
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

          <!-- 1. Visado -->
          @if (passo() === 'Visado') {
            <div>
              <label class="gov-label">Nome do visado</label>
              <input [value]="f().subjectName" (input)="set('subjectName', $any($event.target).value)"
                     class="field mt-1" [class]="falha('subjectName') ? '!border-red-500' : ''" placeholder="Nome completo" />
              @if (falha('subjectName')) { <p class="text-xs text-red-300 mt-1">{{ falha('subjectName') }}</p> }
            </div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="gov-label">Data de nascimento</label>
                <input type="date" [value]="f().subjectBirthDate" (input)="set('subjectBirthDate', $any($event.target).value)" class="field mt-1" />
              </div>
              <div>
                <label class="gov-label">NSS</label>
                <input [value]="f().subjectNss" (input)="preencherPeloNss($any($event.target).value)"
                       class="field mt-1" placeholder="Ex: 10023456" />
                @if (civilEncontrado()) { <p class="text-xs text-emerald-300 mt-1">{{ civilEncontrado() }}</p> }
              </div>
            </div>
          }

          <!-- 2. Pedido -->
          @if (passo() === 'Pedido') {
            <div>
              <label class="gov-label">Tipo de mandado solicitado</label>
              <select [value]="f().kind" (change)="set('kind', $any($event.target).value)" class="field mt-1">
                @for (k of tipos; track k) { <option [value]="k">{{ k }}</option> }
              </select>
            </div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="gov-label">N.º de relatório / incidente</label>
                <input [value]="f().reportRef" (input)="set('reportRef', $any($event.target).value)"
                       class="field mt-1" placeholder="Ex: REL-2026-0142" />
              </div>
              <div>
                <label class="gov-label">Data / hora dos factos</label>
                <input type="datetime-local" [value]="f().occurredAt" (input)="set('occurredAt', $any($event.target).value)"
                       class="field mt-1" [class]="falha('occurredAt') ? '!border-red-500' : ''" />
                @if (falha('occurredAt')) { <p class="text-xs text-red-300 mt-1">{{ falha('occurredAt') }}</p> }
              </div>
            </div>
            <div>
              <label class="gov-label">Motivo do pedido</label>
              <textarea [value]="f().reason" (input)="set('reason', $any($event.target).value)" rows="6"
                        class="field mt-1" [class]="falha('reason') ? '!border-red-500' : ''"
                        placeholder="Descreve os factos e a razão pela qual se pede o mandado."></textarea>
              @if (falha('reason')) { <p class="text-xs text-red-300 mt-1">{{ falha('reason') }}</p> }
            </div>
          }

          <!-- 3. Local -->
          @if (passo() === 'Local') {
            <div>
              <label class="gov-label">Morada / localização</label>
              <div class="flex gap-2 mt-1">
                <input [value]="f().location" (input)="set('location', $any($event.target).value)"
                       class="field flex-1" placeholder="Ex: Grove Street, 12" />
                <button (click)="mapaAberto.set(!mapaAberto())" class="btn-ghost shrink-0 text-sm">
                  {{ mapaAberto() ? 'Fechar mapa' : 'Abrir mapa' }}
                </button>
              </div>
              <p class="text-[11px] text-slate-500 mt-1.5">O mapa só carrega quando o abres — marca o ponto exato se ajudar.</p>
            </div>

            <!-- O mapa só é criado quando pedido, para não pesar o modal. -->
            @if (mapaAberto()) {
              <app-map-picker [x]="f().lat" [y]="f().lng" (pick)="marcarNoMapa($event)" />
              @if (f().lat != null) {
                <p class="text-xs text-slate-400">Ponto marcado: {{ f().lat }}, {{ f().lng }}
                  <button (click)="limparPonto()" class="text-red-300 hover:text-red-200 ml-2">limpar</button>
                </p>
              }
            }
          }

          <!-- 4. Crimes -->
          @if (passo() === 'Crimes') {
            <div>
              <label class="gov-label">Crimes e artigos do Código Penal</label>
              <input [value]="procuraArtigo()" (input)="procuraArtigo.set($any($event.target).value)"
                     class="field mt-1" placeholder="Procurar artigo por número ou nome…" />
            </div>

            @if (f().articles.length) {
              <div class="flex flex-wrap gap-1.5">
                @for (a of f().articles; track a.code) {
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
                  <span class="text-[11px] text-slate-500 ml-2">{{ a.jail ? a.jail + ' m · ' : '' }}$ {{ a.fine }}</span>
                </button>
              } @empty {
                <p class="px-3 py-6 text-center text-sm text-slate-500">Nenhum artigo corresponde à procura.</p>
              }
            </div>
          }

          <!-- 5. Provas -->
          @if (passo() === 'Provas') {
            <div>
              <label class="gov-label">Provas (imagens)</label>
              <div class="flex items-center gap-2 mt-1">
                <label class="btn-ghost text-sm cursor-pointer">
                  Adicionar imagem
                  <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" multiple (change)="juntarProvas($event)" />
                </label>
                <span class="text-[11px] text-slate-500">{{ f().evidence.length }}/10 · máx. 8 MB cada</span>
              </div>
              @if (erroProva()) { <p class="text-xs text-red-300 mt-1.5">{{ erroProva() }}</p> }
            </div>

            @if (f().evidence.length) {
              <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
                @for (img of f().evidence; track $index) {
                  <div class="relative group">
                    <img [src]="img" alt="" class="w-full h-20 object-cover rounded-lg border border-white/10" />
                    <button (click)="tirarProva($index)"
                            class="absolute top-1 right-1 w-6 h-6 rounded bg-black/70 text-red-300 opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
                  </div>
                }
              </div>
            } @else {
              <p class="text-sm text-slate-500">Sem provas anexadas. Podes avançar sem elas.</p>
            }
          }

          <!-- 6. Resumo -->
          @if (passo() === 'Resumo') {
            @if (emFalta().length) {
              <div class="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2.5">
                <div class="text-red-300 text-xs font-semibold">Falta preencher antes de submeter:</div>
                <ul class="text-xs text-slate-300 mt-1 list-disc list-inside">
                  @for (x of emFalta(); track x.campo) {
                    <li>{{ x.texto }} <button (click)="irPara(x.passo)" class="text-gold-400 hover:underline">ir ao passo {{ x.passo }}</button></li>
                  }
                </ul>
              </div>
            } @else {
              <p class="text-xs text-slate-400">Relê o pedido antes de submeter. Depois de submetido, segue para assinatura da supervisão.</p>
            }

            <div class="rounded-lg border border-white/10 bg-navy-950/50 divide-y divide-white/5 text-sm">
              <div class="px-4 py-3 grid sm:grid-cols-2 gap-3">
                <div><div class="gov-label">Visado</div><div class="text-white mt-0.5">{{ f().subjectName || '—' }}</div></div>
                <div><div class="gov-label">Tipo de mandado</div><div class="text-gold-400 mt-0.5">{{ f().kind }}</div></div>
                <div><div class="gov-label">Data de nascimento</div><div class="text-slate-300 mt-0.5">{{ f().subjectBirthDate || '—' }}</div></div>
                <div><div class="gov-label">NSS</div><div class="text-slate-300 mt-0.5 font-mono">{{ f().subjectNss || '—' }}</div></div>
                <div><div class="gov-label">Relatório / incidente</div><div class="text-slate-300 mt-0.5">{{ f().reportRef || '—' }}</div></div>
                <div><div class="gov-label">Data / hora</div><div class="text-slate-300 mt-0.5">{{ f().occurredAt ? fmt(f().occurredAt) : '—' }}</div></div>
                <div class="sm:col-span-2"><div class="gov-label">Localização</div><div class="text-slate-300 mt-0.5">{{ f().location || '—' }}{{ f().lat != null ? ' · ponto marcado no mapa' : '' }}</div></div>
              </div>

              <div class="px-4 py-3">
                <div class="gov-label">Crimes e artigos</div>
                @if (f().articles.length) {
                  <div class="flex flex-wrap gap-1.5 mt-1.5">
                    @for (a of f().articles; track a.code) {
                      <span class="chip !py-0.5 text-[11px] bg-navy-700 text-slate-200 border border-white/10">{{ a.code }} · {{ a.title }}</span>
                    }
                  </div>
                } @else {
                  <p class="text-slate-500 mt-0.5">Nenhum artigo indicado.</p>
                }
              </div>

              <div class="px-4 py-3">
                <div class="gov-label">Motivo</div>
                <p class="text-slate-200 mt-1 whitespace-pre-line">{{ f().reason || '—' }}</p>
              </div>

              <div class="px-4 py-3">
                <div class="gov-label">Provas</div>
                @if (f().evidence.length) {
                  <div class="flex gap-1.5 mt-1.5 flex-wrap">
                    @for (img of f().evidence; track $index) {
                      <img [src]="img" alt="" class="w-14 h-14 object-cover rounded border border-white/10" />
                    }
                  </div>
                } @else {
                  <p class="text-slate-500 mt-0.5">Sem provas anexadas.</p>
                }
              </div>
            </div>
          }

          @if (erro()) { <p class="text-sm text-red-300">{{ erro() }}</p> }
        </div>

        <div class="flex items-center justify-between gap-2 px-6 py-4 border-t border-white/10">
          <button (click)="anterior()" [disabled]="indice() === 0"
                  class="btn-ghost disabled:opacity-30 disabled:cursor-not-allowed">← Anterior</button>
          <div class="flex gap-2">
            <button (click)="fechar.emit()" class="btn-ghost">Cancelar</button>
            @if (passo() === 'Resumo') {
              <button (click)="submeter()" [disabled]="aEnviar() || emFalta().length > 0"
                      class="btn-gold disabled:opacity-40 disabled:cursor-not-allowed">
                {{ aEnviar() ? 'A enviar…' : 'Confirmar e submeter' }}
              </button>
            } @else {
              <button (click)="seguinte()" class="btn-gold">Seguinte →</button>
            }
          </div>
        </div>
      </div>
    </div>
  `
})
export class WarrantFormComponent {
  private readonly data = inject(DataService);

  @Output() fechar = new EventEmitter<void>();
  @Output() submetido = new EventEmitter<Warrant>();

  readonly passos = PASSOS;
  readonly tipos = WARRANT_KINDS;
  readonly indice = signal(0);
  readonly passo = computed<Passo>(() => this.passos[this.indice()]);

  readonly mapaAberto = signal(false);
  readonly procuraArtigo = signal('');
  readonly erro = signal('');
  readonly erroProva = signal('');
  readonly aEnviar = signal(false);
  readonly civilEncontrado = signal('');

  /** Campos em que já se mexeu — o aviso só aparece depois disso. */
  private readonly tocados = signal<Set<string>>(new Set());

  readonly f = signal({
    subjectName: '', subjectBirthDate: '', subjectNss: '',
    kind: 'Captura' as WarrantKind, reportRef: '',
    occurredAt: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16),
    location: '', lat: undefined as number | undefined, lng: undefined as number | undefined,
    articles: [] as WarrantArticle[], reason: '', evidence: [] as string[],
  });

  set<K extends keyof ReturnType<typeof this.f>>(campo: K, valor: any): void {
    this.f.update((x) => ({ ...x, [campo]: valor }));
    this.tocados.update((t) => new Set(t).add(String(campo)));
  }

  /**
   * O que falta preencher, campo a campo.
   *
   * Serve os avisos por baixo de cada campo e a lista do resumo — assim o
   * agente vê o problema onde ele está, e não só ao carregar em Seguinte.
   */
  readonly emFalta = computed(() => {
    const v = this.f();
    const faltas: { campo: string; texto: string; passo: number }[] = [];
    if (!v.subjectName.trim()) faltas.push({ campo: 'subjectName', texto: 'Nome do visado.', passo: 1 });
    if (!v.occurredAt) faltas.push({ campo: 'occurredAt', texto: 'Data e hora dos factos.', passo: 2 });
    if (!v.reason.trim()) faltas.push({ campo: 'reason', texto: 'Motivo do pedido.', passo: 2 });
    return faltas;
  });

  /** O aviso de um campo — só depois de lhe terem mexido, para não gritar já. */
  falha(campo: string): string {
    if (!this.tocados().has(campo)) return '';
    return this.emFalta().find((x) => x.campo === campo)?.texto ?? '';
  }

  irPara(passo: number): void {
    this.indice.set(passo - 1);
  }

  /**
   * Fechar com coisas escritas pede confirmação: o pedido leva tempo a
   * preencher e um clique fora não o deve deitar fora.
   */
  pedirParaFechar(): void {
    const v = this.f();
    const escreveu = !!(v.subjectName.trim() || v.reason.trim() || v.articles.length || v.evidence.length
      || v.location.trim() || v.reportRef.trim() || v.subjectNss.trim());
    if (!escreveu || confirm('Fechar o pedido? O que escreveste perde-se.')) {
      this.fechar.emit();
    }
  }

  /** Escrever o NSS de um civil já registado poupa o resto da identificação. */
  preencherPeloNss(nss: string): void {
    this.set('subjectNss', nss);
    const civil = this.data.findCivilianByNss(nss);
    if (!civil) { this.civilEncontrado.set(''); return; }

    this.civilEncontrado.set(`Cidadão registado: ${civil.fullName}`);
    this.f.update((x) => ({
      ...x,
      subjectName: x.subjectName || civil.fullName,
      subjectBirthDate: x.subjectBirthDate || (civil.birthDate ?? ''),
    }));
  }

  // ---- Mapa ----
  /** O mapa do portal devolve coordenadas do próprio mapa (x, y). */
  marcarNoMapa(p: { x: number; y: number }): void {
    this.f.update((v) => ({ ...v, lat: p.x, lng: p.y }));
  }

  limparPonto(): void {
    this.f.update((x) => ({ ...x, lat: undefined, lng: undefined }));
  }

  // ---- Artigos do Código Penal ----
  readonly artigosFiltrados = computed(() => {
    const q = this.procuraArtigo().trim().toLowerCase();
    const todos = this.data.penalCode();
    if (!q) return todos.slice(0, 40);
    return todos.filter((a) =>
      a.code.toLowerCase().includes(q) || a.title.toLowerCase().includes(q)).slice(0, 40);
  });

  temArtigo(code: string): boolean {
    return this.f().articles.some((a) => a.code === code);
  }

  juntarArtigo(a: PenalArticle): void {
    if (this.temArtigo(a.code)) return;
    this.f.update((x) => ({ ...x, articles: [...x.articles, { code: a.code, title: a.title }] }));
  }

  tirarArtigo(a: WarrantArticle): void {
    this.f.update((x) => ({ ...x, articles: x.articles.filter((y) => y.code !== a.code) }));
  }

  // ---- Provas ----
  juntarProvas(e: Event): void {
    const input = e.target as HTMLInputElement;
    const ficheiros = Array.from(input.files ?? []);
    input.value = '';
    this.erroProva.set('');

    for (const file of ficheiros) {
      if (this.f().evidence.length >= 10) { this.erroProva.set('Máximo de 10 imagens.'); return; }
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { this.erroProva.set('Imagem inválida (.png/.jpg/.webp).'); continue; }
      if (file.size > 8 * 1024 * 1024) { this.erroProva.set('Imagem demasiado grande (máx. 8 MB).'); continue; }

      const leitor = new FileReader();
      leitor.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 1280;
          const escala = Math.min(1, max / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * escala);
          canvas.height = Math.round(img.height * escala);
          canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
          this.f.update((x) => ({ ...x, evidence: [...x.evidence, canvas.toDataURL('image/jpeg', 0.82)] }));
        };
        img.src = String(leitor.result);
      };
      leitor.readAsDataURL(file);
    }
  }

  tirarProva(i: number): void {
    this.f.update((x) => ({ ...x, evidence: x.evidence.filter((_, j) => j !== i) }));
  }

  // ---- Navegação ----
  /** Cada passo só avança com o que lhe compete preenchido. */
  private valida(): string {
    const v = this.f();
    if (this.passo() === 'Visado' && !v.subjectName.trim()) return 'Indica o nome do visado.';
    if (this.passo() === 'Pedido') {
      if (!v.occurredAt) return 'Indica a data e a hora dos factos.';
      if (!v.reason.trim()) return 'Escreve o motivo do pedido.';
    }
    return '';
  }

  seguinte(): void {
    // Carregar em Seguinte conta como ter mexido: os avisos do passo aparecem.
    const doPasso = this.passo() === 'Visado' ? ['subjectName']
      : this.passo() === 'Pedido' ? ['occurredAt', 'reason'] : [];
    this.tocados.update((t) => { const n = new Set(t); doPasso.forEach((c) => n.add(c)); return n; });

    const problema = this.valida();
    if (problema) { this.erro.set(problema); return; }
    this.erro.set('');
    this.indice.update((i) => Math.min(i + 1, this.passos.length - 1));
  }

  anterior(): void {
    this.erro.set('');
    this.indice.update((i) => Math.max(i - 1, 0));
  }

  submeter(): void {
    const v = this.f();
    if (!v.subjectName.trim() || !v.reason.trim() || !v.occurredAt) {
      this.erro.set('Faltam dados obrigatórios — volta atrás e confirma o visado, a data e o motivo.');
      return;
    }

    this.aEnviar.set(true);
    this.data.addWarrant({
      subjectName: v.subjectName.trim(),
      subjectBirthDate: v.subjectBirthDate || undefined,
      subjectNss: v.subjectNss.trim() || undefined,
      kind: v.kind,
      reportRef: v.reportRef.trim() || undefined,
      occurredAt: v.occurredAt,
      location: v.location.trim() || undefined,
      lat: v.lat, lng: v.lng,
      articles: v.articles, reason: v.reason.trim(), evidence: v.evidence,
    }).subscribe({
      next: (w) => { this.aEnviar.set(false); this.submetido.emit(w); },
      error: () => { this.aEnviar.set(false); this.erro.set('Falha ao submeter o pedido.'); }
    });
  }

  fmt(d: string): string {
    return d ? new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  }
}
