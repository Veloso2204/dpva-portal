import { Component, ElementRef, EventEmitter, Input, Output, ViewChild, computed, signal } from '@angular/core';
import { ChatMessage } from '../core/models/models';

/** Uma mensagem já preparada para desenhar: de que lado fica e o que mostra. */
interface Balao {
  id: string;
  minha: boolean;
  /** Aviso automático do portal — desenha-se ao meio, sem balão. */
  sistema: boolean;
  autor: string;
  iniciais: string;
  hora: string;
  body?: string;
  imageUrl?: string;
}

/** Um dia de conversa, com o rótulo por cima das mensagens. */
interface Dia {
  rotulo: string;
  baloes: Balao[];
}

/**
 * Fio de conversa.
 *
 * Serve as marcações de levantamento e as queixas — muda só o lado de quem
 * escreve, para as suas mensagens ficarem à direita. Aceita texto, imagens
 * (coladas ou escolhidas) ou as duas coisas. Quem o usa é que envia: o
 * componente limita-se a emitir o que foi escrito.
 */
@Component({
  selector: 'app-chat-thread',
  standalone: true,
  template: `
    <div class="rounded-xl border border-white/10 bg-navy-950/60 overflow-hidden flex flex-col" [style.height.px]="altura">

      <!-- Fio da conversa -->
      <div #fio class="flex-1 overflow-y-auto px-4 py-3 space-y-4"
           style="background-image:radial-gradient(circle at 1px 1px, rgba(255,255,255,.035) 1px, transparent 0); background-size:22px 22px">
        @for (d of dias(); track d.rotulo) {
          <div class="flex items-center gap-3">
            <span class="h-px flex-1 bg-white/10"></span>
            <span class="text-[10px] uppercase tracking-wider text-slate-500">{{ d.rotulo }}</span>
            <span class="h-px flex-1 bg-white/10"></span>
          </div>

          @for (b of d.baloes; track b.id) {
            @if (b.sistema) {
              <!-- Aviso do portal: fica ao meio, sem dono, como um marco do fio. -->
              <div class="flex justify-center">
                <div class="max-w-[85%] rounded-xl border border-gold-500/25 bg-gold-500/[0.07] px-3 py-2 text-center">
                  <div class="text-[10px] uppercase tracking-wider text-gold-400/80">{{ b.autor }}</div>
                  <p class="text-xs text-slate-300 mt-0.5 leading-relaxed">{{ b.body }}</p>
                  <div class="text-[10px] text-slate-600 mt-1">{{ b.hora }}</div>
                </div>
              </div>
            } @else {
            <div class="flex gap-2 items-end" [class]="b.minha ? 'flex-row-reverse' : ''">
              <div class="w-7 h-7 rounded-full grid place-items-center text-[10px] font-bold shrink-0"
                   [class]="b.minha ? 'bg-gold-500/20 text-gold-300' : 'bg-sky-500/20 text-sky-300'"
                   [title]="b.autor">{{ b.iniciais }}</div>

              <div class="max-w-[78%] min-w-0">
                @if (!b.minha) { <div class="text-[10px] text-slate-500 mb-0.5 px-1">{{ b.autor }}</div> }
                <div class="rounded-2xl px-3 py-2 border"
                     [class]="b.minha
                       ? 'bg-gold-500/12 border-gold-500/30 rounded-br-sm'
                       : 'bg-navy-800/80 border-white/10 rounded-bl-sm'">
                  @if (b.imageUrl) {
                    <button (click)="ampliada.set(b.imageUrl)" class="block">
                      <img [src]="b.imageUrl" alt="Imagem enviada"
                           class="rounded-lg max-h-56 w-auto border border-white/10 hover:opacity-90 transition-opacity" />
                    </button>
                  }
                  @if (b.body) {
                    <p class="text-sm text-slate-100 whitespace-pre-line break-words" [class.mt-2]="!!b.imageUrl">{{ b.body }}</p>
                  }
                  <div class="text-[10px] text-slate-500 text-right mt-1">{{ b.hora }}</div>
                </div>
              </div>
            </div>
            }
          }
        } @empty {
          <div class="h-full grid place-items-center text-center">
            <div>
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="mx-auto text-slate-700">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
              <p class="text-sm text-slate-500 mt-2">{{ vazio }}</p>
            </div>
          </div>
        }
      </div>

      <!-- Escrever -->
      <div class="border-t border-white/10 bg-navy-900/70 px-3 py-2.5">
        @if (anexo()) {
          <div class="flex items-center gap-2 mb-2">
            <img [src]="anexo()!" alt="" class="w-14 h-14 rounded-lg object-cover border border-white/10" />
            <span class="text-[11px] text-slate-400">Imagem pronta a enviar</span>
            <button (click)="anexo.set(null)" class="text-xs text-red-300 hover:text-red-200">Remover</button>
          </div>
        }
        @if (erro()) { <p class="text-[11px] text-red-300 mb-1.5">{{ erro() }}</p> }

        <div class="flex items-end gap-2">
          <label class="w-9 h-9 rounded-lg grid place-items-center text-slate-400 hover:text-gold-400 hover:bg-white/5 cursor-pointer shrink-0 transition-colors"
                 title="Anexar imagem">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
            </svg>
            <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="escolherImagem($event)" />
          </label>

          <textarea #campo rows="1"
                    (keydown.enter)="$event.preventDefault(); enviar(campo)"
                    (paste)="colar($event)"
                    (input)="ajustarAltura(campo)"
                    class="field !py-2 text-sm flex-1 resize-none max-h-28"
                    [placeholder]="placeholder"></textarea>

          <button (click)="enviar(campo)" class="w-9 h-9 rounded-lg grid place-items-center bg-gold-500/90 hover:bg-gold-500 text-navy-950 shrink-0 transition-colors"
                  title="Enviar">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/></svg>
          </button>
        </div>
        <p class="text-[10px] text-slate-600 mt-1.5">Enter envia · Shift+Enter muda de linha · podes colar uma imagem</p>
      </div>
    </div>

    <!-- Imagem em grande -->
    @if (ampliada(); as img) {
      <div class="fixed inset-0 z-[70] bg-black/85 grid place-items-center p-4" (click)="ampliada.set(null)">
        <img [src]="img" alt="" class="max-h-[90vh] max-w-full rounded-lg border border-white/10" (click)="$event.stopPropagation()" />
        <button (click)="ampliada.set(null)" class="absolute top-4 right-5 text-white text-3xl leading-none">×</button>
      </div>
    }
  `
})
export class ChatThreadComponent {
  /** As mensagens do fio, pela ordem em que foram escritas. */
  @Input({ required: true }) set messages(m: ChatMessage[]) {
    const antes = this._msgs().length;
    this._msgs.set(m ?? []);
    // Mensagem nova (minha ou do outro lado): desce até ao fim.
    if ((m?.length ?? 0) !== antes) this.descer();
  }

  /** Texto e/ou imagem escritos por quem está a ver. */
  @Output() send = new EventEmitter<{ body?: string; imageUrl?: string }>();

  /** De que lado está quem escreve — decide o alinhamento dos balões. */
  @Input({ required: true }) side!: string;

  @Input() altura = 340;
  @Input() placeholder = 'Escreve uma mensagem…';
  @Input() vazio = 'Ainda não há mensagens.';

  @ViewChild('fio') private fio?: ElementRef<HTMLElement>;

  private readonly _msgs = signal<ChatMessage[]>([]);
  readonly anexo = signal<string | null>(null);
  readonly ampliada = signal<string | null>(null);
  readonly erro = signal('');

  /** Mensagens agrupadas por dia, prontas a desenhar. */
  readonly dias = computed<Dia[]>(() => {
    const msgs = this._msgs();
    const grupos: Dia[] = [];

    for (const m of msgs) {
      const rotulo = this.rotuloDoDia(m.createdAt);
      const ultimo = grupos[grupos.length - 1];
      const balao = this.paraBalao(m);
      if (ultimo && ultimo.rotulo === rotulo) ultimo.baloes.push(balao);
      else grupos.push({ rotulo, baloes: [balao] });
    }
    return grupos;
  });

  private paraBalao(m: ChatMessage): Balao {
    return {
      id: m.id,
      minha: m.sender === this.side,
      sistema: m.sender === 'Sistema',
      autor: m.senderName,
      iniciais: this.iniciais(m.senderName),
      hora: m.createdAt ? new Date(m.createdAt).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }) : '',
      body: m.body || undefined,
      imageUrl: m.imageUrl,
    };
  }

  private iniciais(nome: string): string {
    const partes = nome.trim().split(/\s+/).filter((p) => p.length > 2);
    const escolhidas = partes.length >= 2 ? [partes[partes.length - 2], partes[partes.length - 1]] : partes;
    return escolhidas.map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
  }

  /** "Hoje", "Ontem" ou a data — como em qualquer conversa. */
  private rotuloDoDia(iso?: string): string {
    if (!iso) return 'Hoje';
    const d = new Date(iso);
    const dia = (x: Date) => x.toDateString();
    const hoje = new Date();
    const ontem = new Date(hoje.getTime() - 86400000);
    if (dia(d) === dia(hoje)) return 'Hoje';
    if (dia(d) === dia(ontem)) return 'Ontem';
    return d.toLocaleDateString('pt-PT', { day: '2-digit', month: 'long' });
  }

  private descer(): void {
    setTimeout(() => {
      const el = this.fio?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  /** A caixa cresce com o texto, até um limite. */
  ajustarAltura(campo: HTMLTextAreaElement): void {
    campo.style.height = 'auto';
    campo.style.height = Math.min(campo.scrollHeight, 112) + 'px';
  }

  escolherImagem(e: Event): void {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) this.prepararImagem(f);
    (e.target as HTMLInputElement).value = '';
  }

  /** Colar do teclado é a forma mais rápida de mandar um print. */
  colar(e: ClipboardEvent): void {
    const itens = Array.from(e.clipboardData?.items ?? []);
    const f = itens.find((i) => i.type.startsWith('image/'))?.getAsFile();
    if (f) { e.preventDefault(); this.prepararImagem(f); }
  }

  /** Reduz a imagem no browser — não vale a pena mandar 8 MB para uma conversa. */
  private prepararImagem(file: File): void {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      this.erro.set('Imagem inválida (.png/.jpg/.webp).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      this.erro.set('Imagem demasiado grande (máx. 8 MB).');
      return;
    }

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
        this.anexo.set(canvas.toDataURL('image/jpeg', 0.82));
        this.erro.set('');
      };
      img.src = String(leitor.result);
    };
    leitor.readAsDataURL(file);
  }

  enviar(campo: HTMLTextAreaElement): void {
    const texto = campo.value.trim();
    const imagem = this.anexo();
    if (!texto && !imagem) return;

    this.send.emit({ body: texto || undefined, imageUrl: imagem ?? undefined });
    campo.value = '';
    campo.style.height = 'auto';
    this.anexo.set(null);
    this.erro.set('');
  }
}
