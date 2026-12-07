import { AfterViewInit, Component, ElementRef, EventEmitter, Input, Output, ViewChild, signal } from '@angular/core';

/**
 * Caixa de texto com formatação.
 *
 * Serve os textos que alguém vai mesmo ler — a descrição de uma queixa, por
 * exemplo — onde um parágrafo corrido esconde o essencial. Dá negrito, itálico,
 * sublinhado e listas, e nada mais: o que sai daqui é HTML simples, limpo
 * outra vez no servidor antes de ser guardado.
 *
 * O conteúdo inicial entra uma vez; a partir daí quem manda é o utilizador,
 * porque reescrever o HTML a cada tecla punha o cursor no princípio.
 */
@Component({
  selector: 'app-rich-text',
  standalone: true,
  template: `
    <div class="rounded-xl border overflow-hidden transition-colors"
         [class]="erro ? 'border-red-500/60' : focado() ? 'border-gold-500/60' : 'border-white/10'">

      <!-- Barra de formatação -->
      <div class="flex flex-wrap items-center gap-0.5 px-2 py-1.5 bg-navy-800/80 border-b border-white/10">
        @for (b of botoes; track b.cmd) {
          <button type="button" (mousedown)="$event.preventDefault()" (click)="aplicar(b.cmd)"
                  class="w-8 h-8 grid place-items-center rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                  [title]="b.titulo">
            @switch (b.cmd) {
              @case ('bold') { <span class="font-bold text-sm">N</span> }
              @case ('italic') { <span class="italic font-serif text-sm">I</span> }
              @case ('underline') { <span class="underline text-sm">S</span> }
              @case ('insertUnorderedList') {
                <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>
              }
              @case ('insertOrderedList') {
                <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M6 16a1.5 1.5 0 1 0-2-1.4M4 18h2.5"/></svg>
              }
            }
          </button>
        }
        <div class="w-px h-5 bg-white/10 mx-1"></div>
        <button type="button" (mousedown)="$event.preventDefault()" (click)="aplicar('removeFormat')"
                class="h-8 px-2 rounded text-[11px] text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
                title="Tirar a formatação">Limpar</button>
      </div>

      <!-- A caixa em si: alta de propósito, é aqui que se conta o que aconteceu. -->
      <div #caixa contenteditable="true" role="textbox" aria-multiline="true"
           (input)="mudou()" (blur)="focado.set(false); mudou()" (focus)="focado.set(true)"
           class="texto-rico px-4 py-3 text-sm text-slate-100 bg-navy-950/60 outline-none overflow-y-auto"
           [style.min-height.px]="minHeight"></div>
    </div>

    <div class="flex items-center justify-between gap-2 mt-1">
      <p class="text-[11px] text-slate-500">{{ ajuda }}</p>
      <span class="text-[11px] shrink-0" [class]="caracteres() > maxLength ? 'text-red-300' : 'text-slate-600'">
        {{ caracteres() }}@if (maxLength) { <span>/{{ maxLength }}</span> }
      </span>
    </div>
  `,
})
export class RichTextComponent implements AfterViewInit {
  @ViewChild('caixa') caixa!: ElementRef<HTMLDivElement>;

  /** Conteúdo inicial (HTML). Só é escrito na caixa uma vez. */
  @Input() value = '';
  @Input() placeholder = 'Escreve aqui…';
  @Input() ajuda = 'Podes usar negrito, itálico e listas.';
  @Input() minHeight = 200;
  @Input() maxLength = 0;
  @Input() erro = false;
  @Output() valueChange = new EventEmitter<string>();

  readonly focado = signal(false);
  readonly caracteres = signal(0);

  readonly botoes = [
    { cmd: 'bold', titulo: 'Negrito' },
    { cmd: 'italic', titulo: 'Itálico' },
    { cmd: 'underline', titulo: 'Sublinhado' },
    { cmd: 'insertUnorderedList', titulo: 'Lista por pontos' },
    { cmd: 'insertOrderedList', titulo: 'Lista numerada' },
  ];

  ngAfterViewInit(): void {
    const el = this.caixa.nativeElement;
    el.dataset['vazio'] = this.placeholder;
    el.innerHTML = this.value ?? '';
    this.contar();
  }

  /** Aplica a formatação à seleção, devolvendo o cursor à caixa. */
  aplicar(cmd: string): void {
    this.caixa.nativeElement.focus();
    document.execCommand(cmd, false);
    this.mudou();
  }

  mudou(): void {
    this.contar();
    this.valueChange.emit(this.caixa.nativeElement.innerHTML.trim());
  }

  private contar(): void {
    this.caracteres.set((this.caixa.nativeElement.innerText ?? '').replace(/\s+/g, ' ').trim().length);
  }
}
