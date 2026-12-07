import { Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { COMPLAINT_CATEGORIES, Complaint } from '../core/models/models';
import { RichTextComponent } from './rich-text.component';

/** Os passos da queixa, pela ordem em que se preenchem. */
const PASSOS = ['Assunto', 'Descrição', 'Resumo'] as const;
type Passo = typeof PASSOS[number];

/**
 * Queixa do cidadão, em passos.
 *
 * Só abre depois de o código do balcão ser aceite. O peso está na descrição:
 * é o relato dos factos, e é escrito numa caixa grande com formatação, para
 * quem lê do outro lado perceber o que aconteceu sem decifrar um bloco de
 * texto corrido.
 */
@Component({
  selector: 'app-complaint-form',
  standalone: true,
  imports: [RichTextComponent],
  template: `
    <!-- O fecho é no rato a descer: arrastar a selecionar texto de dentro
         para fora não deita a queixa fora. -->
    <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto"
         (mousedown)="fechar.emit()">
      <div class="gov-card w-full max-w-2xl my-8" (mousedown)="$event.stopPropagation()">

        <div class="px-6 py-4 border-b border-white/10">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h3 class="font-display text-lg text-white">{{ jaEscrita ? 'Corrigir queixa' : 'Apresentar queixa' }}</h3>
              <p class="text-xs text-slate-400 mt-0.5">Passo {{ indice() + 1 }} de {{ passos.length }} · {{ passo() }}</p>
            </div>
            <button (click)="fechar.emit()" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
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

        <div class="p-6 space-y-4 min-h-[340px]">

          <!-- 1. Do que se trata -->
          @if (passo() === 'Assunto') {
            <div>
              <label class="gov-label">Tipo de ocorrência</label>
              <div class="grid sm:grid-cols-2 gap-2 mt-2">
                @for (c of categorias; track c) {
                  <button (click)="categoria.set(c)"
                          class="rounded-lg border px-3 py-2.5 text-left text-sm transition-colors"
                          [class]="categoria() === c
                            ? 'border-gold-500/60 bg-gold-500/10 text-white'
                            : 'border-white/10 text-slate-300 hover:border-gold-500/40'">
                    {{ c }}
                  </button>
                }
              </div>
            </div>

            <div>
              <label class="gov-label">Assunto</label>
              <input [value]="assunto()" (input)="assunto.set($any($event.target).value)" maxlength="150"
                     class="field mt-1" [class]="erro() && !assunto().trim() ? '!border-red-500' : ''"
                     placeholder="Ex: Furto de viatura na Avenida Central" />
              <p class="text-[11px] text-slate-500 mt-1">Uma linha que diga logo do que se trata.</p>
            </div>
          }

          <!-- 2. O relato -->
          @if (passo() === 'Descrição') {
            <div>
              <label class="gov-label">O que aconteceu</label>
              <p class="text-[11px] text-slate-500 mt-0.5 mb-2">
                Conta pela ordem em que aconteceu: quando, onde, quem estava e o que viste.
                Destaca o que for importante e usa uma lista se tiveres vários pontos.
              </p>
              <app-rich-text [value]="descricao()" (valueChange)="descricao.set($event)"
                             [erro]="erro().length > 0 && semTexto()"
                             [minHeight]="240" [maxLength]="4000"
                             placeholder="Descreve aqui a ocorrência…"
                             ajuda="Negrito, itálico, sublinhado e listas." />
            </div>
          }

          <!-- 3. Reler antes de entregar -->
          @if (passo() === 'Resumo') {
            @if (emFalta().length) {
              <div class="rounded-lg border border-red-500/30 bg-red-500/5 px-3 py-2.5">
                <div class="text-red-300 text-xs font-semibold">Falta preencher antes de entregar:</div>
                <ul class="text-xs text-slate-300 mt-1 list-disc list-inside">
                  @for (x of emFalta(); track x.texto) {
                    <li>{{ x.texto }} <button (click)="indice.set(x.passo)" class="text-gold-400 hover:underline">ir ao passo {{ x.passo + 1 }}</button></li>
                  }
                </ul>
              </div>
            } @else {
              <p class="text-xs text-slate-400">
                Relê antes de entregar. A queixa fica registada em teu nome e os agentes falam contigo pela conversa dela.
              </p>
            }

            <div class="rounded-lg border border-white/10 divide-y divide-white/5 text-sm">
              <div class="px-4 py-2.5 flex justify-between gap-3">
                <span class="gov-label">Tipo</span><span class="text-slate-200 text-right">{{ categoria() || '—' }}</span>
              </div>
              <div class="px-4 py-2.5 flex justify-between gap-3">
                <span class="gov-label">Assunto</span><span class="text-slate-200 text-right">{{ assunto() || '—' }}</span>
              </div>
              <div class="px-4 py-2.5">
                <span class="gov-label">Descrição</span>
                @if (!semTexto()) {
                  <div class="texto-queixa text-slate-200 mt-1.5" [innerHTML]="descricaoSegura()"></div>
                } @else {
                  <div class="text-slate-500 text-xs mt-1">Por escrever.</div>
                }
              </div>
            </div>
          }

          @if (erro()) { <p class="text-sm text-red-300">{{ erro() }}</p> }
        </div>

        <div class="px-6 py-4 border-t border-white/10 flex items-center justify-between gap-2">
          <button (click)="anterior()" [disabled]="indice() === 0"
                  class="btn-ghost disabled:opacity-30 disabled:cursor-not-allowed">← Anterior</button>

          <div class="flex gap-2">
            <button (click)="fechar.emit()" class="btn-ghost">Cancelar</button>
            @if (indice() < passos.length - 1) {
              <button (click)="seguinte()" class="btn-gold">Seguinte →</button>
            } @else {
              <button (click)="submeter()" [disabled]="aEnviar || emFalta().length > 0"
                      class="btn-gold disabled:opacity-40 disabled:cursor-not-allowed">
                {{ aEnviar ? 'A entregar…' : (jaEscrita ? 'Guardar alterações' : 'Entregar queixa') }}
              </button>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ComplaintFormComponent {
  private readonly sanitizer = inject(DomSanitizer);

  /** Queixa já desbloqueada — vem preenchida quando é uma correção. */
  @Input() queixa!: Complaint;
  /** À espera da resposta do servidor. */
  @Input() aEnviar = false;
  @Input() set erroServidor(v: string) { if (v) this.erro.set(v); }
  @Output() fechar = new EventEmitter<void>();
  @Output() entregar = new EventEmitter<{ subject: string; category: string; description: string }>();

  readonly passos = PASSOS;
  readonly categorias = COMPLAINT_CATEGORIES;

  readonly indice = signal(0);
  readonly passo = computed<Passo>(() => PASSOS[this.indice()]);
  readonly erro = signal('');

  readonly categoria = signal<string>('');
  readonly assunto = signal('');
  readonly descricao = signal('');

  /** Já foi escrita antes: estamos a corrigi-la, não a criá-la. */
  jaEscrita = false;

  ngOnInit(): void {
    const q = this.queixa;
    this.jaEscrita = !!q?.subject;
    this.categoria.set(q?.category || '');
    this.assunto.set(q?.subject || '');
    this.descricao.set(q?.description || '');
  }

  /** O HTML da descrição é do próprio cidadão e já passou pela limpeza. */
  readonly descricaoSegura = computed<SafeHtml>(() =>
    this.sanitizer.bypassSecurityTrustHtml(this.descricao()));

  /** Sobra alguma coisa na descrição depois de tirar as etiquetas? */
  readonly semTexto = computed(() =>
    this.descricao().replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim().length === 0);

  readonly emFalta = computed(() => {
    const falta: { passo: number; texto: string }[] = [];
    if (!this.categoria()) falta.push({ passo: 0, texto: 'O tipo de ocorrência' });
    if (!this.assunto().trim()) falta.push({ passo: 0, texto: 'O assunto' });
    if (this.semTexto()) falta.push({ passo: 1, texto: 'A descrição do que aconteceu' });

    return falta;
  });

  seguinte(): void {
    if (this.indice() === 0 && !this.assunto().trim()) { this.erro.set('Escreve o assunto da queixa.'); return; }
    if (this.indice() === 1 && this.semTexto()) { this.erro.set('Descreve o que aconteceu.'); return; }
    this.erro.set('');
    this.indice.update((i) => Math.min(i + 1, PASSOS.length - 1));
  }

  anterior(): void {
    this.erro.set('');
    this.indice.update((i) => Math.max(i - 1, 0));
  }

  submeter(): void {
    if (this.emFalta().length) { this.erro.set('Falta preencher alguma coisa.'); return; }
    this.erro.set('');
    this.entregar.emit({
      subject: this.assunto().trim(),
      category: this.categoria(),
      description: this.descricao(),
    });
  }
}
