import { Component, EventEmitter, HostListener, Output, computed, inject, signal } from '@angular/core';
import { AuthService } from '../core/services/auth.service';
import { DataService } from '../core/services/data.service';
import { SerialOcrService } from '../core/services/serial-ocr.service';
import {
  AgentAsset, AssetBuyer, AssetKind, AssetStatus, GEAR_TYPES, WEAPON_CLASSES, WeaponClass
} from '../core/models/models';

/** Os passos do registo, pela ordem em que se preenchem. */
const PASSOS = ['Tipo', 'Dados', 'Compra', 'Resumo'] as const;
type Passo = typeof PASSOS[number];

/**
 * Registo de equipamento, em passos.
 *
 * O formulário mudava de campos conforme o tipo e estava tudo à vista de uma
 * vez. Separado por passos, escolhe-se primeiro o que se vai registar e só
 * depois aparecem os campos desse tipo.
 */
@Component({
  selector: 'app-asset-form',
  standalone: true,
  template: `
    <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto"
         (mousedown)="pedirParaFechar()">
      <div class="gov-card w-full max-w-lg my-8" (mousedown)="$event.stopPropagation()">

        <div class="px-6 py-4 border-b border-white/10">
          <div class="flex items-center justify-between gap-3">
            <div>
              <h3 class="font-display text-lg text-white">Registar equipamento</h3>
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

        <div class="p-6 space-y-4 min-h-[260px]">

          <!-- 1. Tipo -->
          @if (passo() === 'Tipo') {
            <label class="gov-label">O que vais registar</label>
            <div class="grid gap-2">
              @for (k of tipos; track k) {
                <button (click)="escolherTipo(k)"
                        class="rounded-lg border px-4 py-3 text-left transition-colors flex items-center gap-3"
                        [class]="tipo() === k ? 'border-gold-500/60 bg-gold-500/10' : 'border-white/10 hover:border-gold-500/40'">
                  <div class="w-9 h-9 rounded-lg grid place-items-center shrink-0"
                       [class]="k === 'Veículo' ? 'bg-sky-500/15 text-sky-300'
                              : k === 'Arma' ? 'bg-red-500/15 text-red-300' : 'bg-emerald-500/15 text-emerald-300'">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                         stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      @switch (k) {
                        @case ('Veículo') { <path d="M3 12h18M6 12V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5M5 12v6h3v-2h8v2h3v-6" /> }
                        @case ('Arma') { <path d="M4 9h13l3 3v3h-4l-2-2H8v3H4z" /><path d="M8 15v3" /> }
                        @default { <path d="M12 2 3 7v6c0 5 3.9 9.4 9 10 5.1-.6 9-5 9-10V7z" /> }
                      }
                    </svg>
                  </div>
                  <div>
                    <div class="font-semibold text-white text-sm">{{ k }}</div>
                    <div class="text-[11px] text-slate-400">{{ descricao(k) }}</div>
                  </div>
                </button>
              }
            </div>
          }

          <!-- 2. Dados do item -->
          @if (passo() === 'Dados') {
            @if (tipo() === 'Veículo') {
              <div>
                <label class="gov-label">Modelo</label>
                <input [value]="f().model" (input)="set('model', $any($event.target).value)" class="field mt-1" placeholder="Ex: Vapid Scout" />
              </div>
              <div class="grid sm:grid-cols-2 gap-3">
                <div>
                  <label class="gov-label">Matrícula</label>
                  <input [value]="f().plate" (input)="set('plate', $any($event.target).value)" class="field mt-1" placeholder="Ex: PE45ZK" />
                </div>
                <div>
                  <label class="gov-label">Unidade</label>
                  <input [value]="f().unit" (input)="set('unit', $any($event.target).value)" class="field mt-1" placeholder="Unidade de Patrulha" />
                </div>
              </div>
            }

            @if (tipo() === 'Arma') {
              <div>
                <label class="gov-label">Classe</label>
                <div class="flex flex-wrap gap-1.5 mt-1">
                  @for (c of classes; track c.value) {
                    <button (click)="set('weaponClass', c.value)" class="chip cursor-pointer"
                            [class]="f().weaponClass === c.value
                              ? 'bg-gold-500 text-navy-950 border border-gold-500'
                              : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">{{ c.label }}</button>
                  }
                </div>
              </div>
              <div class="grid sm:grid-cols-2 gap-3">
                <div>
                  <label class="gov-label">Modelo</label>
                  <input [value]="f().model" (input)="set('model', $any($event.target).value)" class="field mt-1" placeholder="Ex: Glock 19" />
                </div>
                <div>
                  <label class="gov-label">Nº de série</label>
                  <input [value]="f().serial" (input)="set('serial', $any($event.target).value)" class="field mt-1 font-mono" placeholder="Ex: 8842-AC" />
                </div>
              </div>

              <!-- Nº de série a partir de um print do inventário -->
              <input #fileOcr type="file" accept="image/*" class="hidden" (change)="lerFicheiro($any($event.target))" />
              @switch (ocr().estado) {
                @case ('a-ler') {
                  <div class="rounded-lg border border-gold-500/30 bg-gold-500/5 px-4 py-5 flex items-center gap-3 text-sm text-slate-300">
                    <span class="w-4 h-4 rounded-full border-2 border-gold-500 border-t-transparent animate-spin shrink-0"></span>
                    A ler o nº de série da imagem…
                  </div>
                }
                @case ('detetado') {
                  <div class="rounded-lg border border-gold-500/40 bg-gold-500/5 p-4 space-y-3">
                    <div>
                      <div class="gov-label">Nº de série detetado</div>
                      <p class="text-[11px] text-slate-400 mt-0.5">Compara com a imagem e corrige se for preciso antes de confirmar.</p>
                    </div>
                    <img [src]="ocr().recorte" alt="Linha do nº de série na imagem"
                         class="w-full rounded border border-white/10 bg-black" style="image-rendering: pixelated" />
                    @if (ocr().duvidosos.length) {
                      <div class="font-mono text-lg tracking-[0.2em] text-white break-all">
                        @for (c of ocr().serial.split(''); track $index) {
                          <span [class]="ocr().duvidosos.includes($index) ? 'text-amber-300 underline decoration-dotted' : ''">{{ c }}</span>
                        }
                      </div>
                      <p class="text-[11px] text-amber-300">Os caracteres sublinhados podem estar mal lidos.</p>
                    }
                    <input [value]="ocr().serial" (input)="editarDetetado($any($event.target).value)"
                           class="field font-mono uppercase" aria-label="Nº de série detetado" />
                    <div class="flex flex-wrap justify-end gap-2">
                      <button (click)="descartarOcr()" class="btn-ghost text-sm">Descartar</button>
                      <button (click)="fileOcr.click()" class="btn-ghost text-sm">Outra imagem</button>
                      <button (click)="confirmarOcr()" [disabled]="!ocr().serial.trim()"
                              class="btn-gold text-sm disabled:opacity-40">Confirmar nº de série</button>
                    </div>
                  </div>
                }
                @default {
                  <button (click)="fileOcr.click()"
                          (dragover)="$event.preventDefault()" (drop)="largarImagem($event)"
                          class="w-full rounded-lg border border-dashed border-white/15 hover:border-gold-500/50 px-4 py-4 text-left transition-colors flex items-center gap-3">
                    <div class="w-9 h-9 rounded-lg grid place-items-center shrink-0 bg-gold-500/10 text-gold-400">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                           stroke-linecap="round" stroke-linejoin="round">
                        <path d="M4 7h3l2-3h6l2 3h3v13H4z" /><circle cx="12" cy="13" r="4" />
                      </svg>
                    </div>
                    <div>
                      <div class="text-sm text-white font-semibold">Ler o nº de série de um print</div>
                      <div class="text-[11px] text-slate-400">Escolhe ou arrasta a imagem da arma no inventário, ou cola-a com Ctrl+V.</div>
                    </div>
                  </button>
                  @if (ocr().estado === 'falhou') {
                    <p class="text-sm text-red-300">{{ ocr().erro }}</p>
                  }
                }
              }
            }

            @if (tipo() === 'Equipamento') {
              <div>
                <label class="gov-label">Tipo de equipamento</label>
                <select [value]="f().gearType" (change)="set('gearType', $any($event.target).value)" class="field mt-1">
                  @for (g of equipamentos; track g) { <option [value]="g">{{ g }}</option> }
                </select>
              </div>
              <div>
                <label class="gov-label">Nº de série</label>
                <input [value]="f().serial" (input)="set('serial', $any($event.target).value)" class="field mt-1" placeholder="Ex: TZ-0091" />
              </div>
            }

            @if (erro()) { <p class="text-sm text-red-300">{{ erro() }}</p> }
          }

          <!-- 3. Compra -->
          @if (passo() === 'Compra') {
            <div>
              <label class="gov-label">Quem comprou</label>
              <div class="flex gap-2 mt-1">
                @for (b of compradores; track b) {
                  <button (click)="set('buyer', b)" class="chip cursor-pointer"
                          [class]="f().buyer === b
                            ? 'bg-gold-500 text-navy-950 border border-gold-500'
                            : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">{{ b }}</button>
                }
              </div>
            </div>
            <div>
              <label class="gov-label">Data de compra</label>
              <input type="date" [value]="f().purchaseDate" (input)="set('purchaseDate', $any($event.target).value)" class="field mt-1" />
            </div>
          }

          <!-- 4. Resumo -->
          @if (passo() === 'Resumo') {
            <div class="rounded-lg border border-white/10 divide-y divide-white/5 text-sm">
              <div class="px-4 py-2.5 flex justify-between gap-3">
                <span class="gov-label">Tipo</span><span class="text-slate-200">{{ tipo() }}</span>
              </div>
              @if (tipo() === 'Veículo') {
                <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Modelo</span><span class="text-slate-200 text-right">{{ f().model }}</span></div>
                <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Matrícula</span><span class="text-slate-200 font-mono">{{ f().plate.toUpperCase() }}</span></div>
                <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Unidade</span><span class="text-slate-200 text-right">{{ f().unit }}</span></div>
              }
              @if (tipo() === 'Arma') {
                <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Classe</span><span class="text-slate-200">{{ f().weaponClass }}</span></div>
                <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Modelo</span><span class="text-slate-200 text-right">{{ f().model }}</span></div>
                <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Nº de série</span><span class="text-slate-200 font-mono">{{ f().serial }}</span></div>
              }
              @if (tipo() === 'Equipamento') {
                <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Equipamento</span><span class="text-slate-200 text-right">{{ f().gearType }}</span></div>
                <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Nº de série</span><span class="text-slate-200 font-mono">{{ f().serial }}</span></div>
              }
              <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Comprado por</span><span class="text-slate-200">{{ f().buyer }}</span></div>
              <div class="px-4 py-2.5 flex justify-between gap-3"><span class="gov-label">Data</span><span class="text-slate-200">{{ f().purchaseDate }}</span></div>
            </div>
            @if (erro()) { <p class="text-sm text-red-300">{{ erro() }}</p> }
          }
        </div>

        <div class="px-6 py-4 border-t border-white/10 flex items-center justify-between gap-2">
          <button (click)="anterior()" [disabled]="indice() === 0"
                  class="btn-ghost disabled:opacity-30 disabled:cursor-not-allowed">← Anterior</button>
          <div class="flex gap-2">
            <button (click)="pedirParaFechar()" class="btn-ghost">Cancelar</button>
            @if (indice() < passos.length - 1) {
              <button (click)="seguinte()" class="btn-gold">Seguinte →</button>
            } @else {
              <button (click)="submeter()" class="btn-gold">Registar {{ tipo() }}</button>
            }
          </div>
        </div>
      </div>
    </div>
  `
})
export class AssetFormComponent {
  private readonly data = inject(DataService);
  private readonly auth = inject(AuthService);
  private readonly ocrService = inject(SerialOcrService);

  @Output() fechar = new EventEmitter<void>();

  readonly passos = PASSOS;
  readonly tipos: AssetKind[] = ['Veículo', 'Arma', 'Equipamento'];
  readonly classes = WEAPON_CLASSES;
  readonly equipamentos = GEAR_TYPES;
  readonly compradores: AssetBuyer[] = ['Departamento', 'Agente'];

  readonly indice = signal(0);
  readonly passo = computed<Passo>(() => PASSOS[this.indice()]);
  readonly tipo = signal<AssetKind>('Veículo');
  readonly erro = signal('');

  readonly f = signal({
    model: '', plate: '', unit: 'Unidade de Patrulha',
    weaponClass: 'I' as WeaponClass, serial: '', gearType: GEAR_TYPES[0] as string,
    buyer: 'Departamento' as AssetBuyer,
    purchaseDate: new Date().toISOString().slice(0, 10),
  });

  /** Leitura do nº de série a partir de uma imagem; só passa para o campo depois de confirmada. */
  readonly ocr = signal<{
    estado: 'parado' | 'a-ler' | 'detetado' | 'falhou';
    serial: string; duvidosos: number[]; recorte: string; erro: string;
  }>({ estado: 'parado', serial: '', duvidosos: [], recorte: '', erro: '' });

  set<K extends keyof ReturnType<typeof this.f>>(campo: K, valor: any): void {
    this.f.update((x) => ({ ...x, [campo]: valor }));
    this.erro.set('');
  }

  descricao(k: AssetKind): string {
    return k === 'Veículo' ? 'Viatura tua, com matrícula e unidade.'
      : k === 'Arma' ? 'Arma de serviço, por classe e número de série.'
      : 'Tazer, colete, rádio e restante equipamento.';
  }

  escolherTipo(k: AssetKind): void {
    this.tipo.set(k);
    this.erro.set('');
  }

  /** O que falta no passo dos dados, conforme o tipo. */
  private problema(): string {
    const v = this.f();
    if (this.tipo() === 'Veículo' && (!v.model.trim() || !v.plate.trim())) return 'Preenche o modelo e a matrícula.';
    if (this.tipo() === 'Arma' && (!v.model.trim() || !v.serial.trim())) return 'Preenche o modelo e o nº de série.';
    if (this.tipo() === 'Equipamento' && !v.serial.trim()) return 'Preenche o nº de série.';
    return '';
  }

  seguinte(): void {
    if (this.passo() === 'Dados') {
      const p = this.problema();
      if (p) { this.erro.set(p); return; }
    }
    this.erro.set('');
    this.indice.update((i) => Math.min(i + 1, PASSOS.length - 1));
  }

  anterior(): void {
    this.erro.set('');
    this.indice.update((i) => Math.max(i - 1, 0));
  }

  submeter(): void {
    const p = this.problema();
    if (p) { this.erro.set(p); this.indice.set(1); return; }

    const u = this.auth.currentUser();
    if (!u) return;

    const v = this.f();
    const base = {
      officerId: u.id, officerName: `${u.rank} ${u.name}`, kind: this.tipo(),
      buyer: v.buyer, purchaseDate: v.purchaseDate, status: 'Ativo' as AssetStatus,
    };

    const item: Omit<AgentAsset, 'id' | 'createdAt'> =
      this.tipo() === 'Veículo' ? { ...base, model: v.model.trim(), plate: v.plate.trim().toUpperCase(), unit: v.unit.trim() }
      : this.tipo() === 'Arma' ? { ...base, weaponClass: v.weaponClass, model: v.model.trim(), serial: v.serial.trim() }
      : { ...base, gearType: v.gearType, serial: v.serial.trim() };

    this.data.addAsset(item);
    this.fechar.emit();
  }

  // ---- Nº de série por imagem ----

  /** Colar um print (Ctrl+V) no passo dos dados da arma. */
  @HostListener('document:paste', ['$event'])
  colar(e: ClipboardEvent): void {
    if (this.tipo() !== 'Arma' || this.passo() !== 'Dados') return;
    const img = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
    if (!img) return;
    e.preventDefault();
    this.lerImagem(img);
  }

  largarImagem(e: DragEvent): void {
    e.preventDefault();
    const img = Array.from(e.dataTransfer?.files ?? []).find((f) => f.type.startsWith('image/'));
    if (img) this.lerImagem(img);
  }

  lerFicheiro(input: HTMLInputElement): void {
    const img = input.files?.[0];
    input.value = '';
    if (img) this.lerImagem(img);
  }

  async lerImagem(img: Blob): Promise<void> {
    if (this.ocr().estado === 'a-ler') return;
    this.ocr.set({ estado: 'a-ler', serial: '', duvidosos: [], recorte: '', erro: '' });
    try {
      const r = await this.ocrService.detetar(img);
      this.ocr.set(r
        ? { estado: 'detetado', ...r, erro: '' }
        : { estado: 'falhou', serial: '', duvidosos: [], recorte: '', erro: 'Não encontrei o nº de série nesta imagem. Usa um print com a linha "Nr de série" visível, ou escreve-o à mão.' });
    } catch (e) {
      console.error('[DPVA] Falha a ler o nº de série:', e);
      this.ocr.set({ estado: 'falhou', serial: '', duvidosos: [], recorte: '', erro: 'Não foi possível ler a imagem. Tenta outra vez ou escreve o nº de série à mão.' });
    }
  }

  editarDetetado(valor: string): void {
    // Corrigido à mão: deixa de haver caracteres "duvidosos" a assinalar.
    this.ocr.update((o) => ({ ...o, serial: valor.toUpperCase().replace(/\s/g, ''), duvidosos: [] }));
  }

  confirmarOcr(): void {
    this.set('serial', this.ocr().serial.trim());
    this.descartarOcr();
  }

  descartarOcr(): void {
    this.ocr.set({ estado: 'parado', serial: '', duvidosos: [], recorte: '', erro: '' });
  }

  /** Fechar com coisas escritas pede confirmação. */
  pedirParaFechar(): void {
    const v = this.f();
    const escreveu = !!(v.model.trim() || v.plate.trim() || v.serial.trim()) || this.ocr().estado === 'detetado';
    if (!escreveu || confirm('Fechar o registo? O que escreveste perde-se.')) {
      this.fechar.emit();
    }
  }
}
