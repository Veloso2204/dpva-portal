import { Component, Injectable, computed, inject, input, output, signal } from '@angular/core';

/** Opções do seletor "registos por página". */
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

const STORAGE_KEY = 'dpva.pageSize';

/**
 * Registos por página, escolhidos pelo utilizador.
 *
 * Uma só preferência para todas as tabelas, guardada no browser: quem prefere
 * ver 50 de cada vez quer isso em todo o portal, não tabela a tabela.
 */
@Injectable({ providedIn: 'root' })
export class PageSizeService {
  private readonly _size = signal<number>(PageSizeService.load());
  readonly size = this._size.asReadonly();

  set(n: number): void {
    if (!PAGE_SIZE_OPTIONS.includes(n as any)) return;
    this._size.set(n);
    try { localStorage.setItem(STORAGE_KEY, String(n)); } catch { /* sem storage: fica só nesta sessão */ }
  }

  private static load(): number {
    try {
      const n = Number(localStorage.getItem(STORAGE_KEY));
      if (PAGE_SIZE_OPTIONS.includes(n as any)) return n;
    } catch { /* ignora */ }
    return PAGE_SIZE_OPTIONS[0];
  }
}

/**
 * Devolve a "fatia" da página atual de um array.
 *
 * A página é limitada à última existente: ao aumentar os registos por página
 * ou ao filtrar, uma tabela que estava na página 5 não fica vazia.
 */
export function pageSlice<T>(items: T[], page: number, size: number): T[] {
  const last = Math.max(1, Math.ceil(items.length / size));
  const start = (Math.min(Math.max(1, page), last) - 1) * size;
  return items.slice(start, start + size);
}

@Component({
  selector: 'app-paginator',
  standalone: true,
  template: `
    @if (total() > minSize) {
      <div class="flex items-center justify-between gap-3 flex-wrap px-4 py-3 border-t border-white/10 text-xs text-slate-400">
        <div class="flex items-center gap-3">
          <span>{{ rangeStart() }}–{{ rangeEnd() }} de {{ total() }}</span>
          <label class="flex items-center gap-1.5">
            <span class="hidden sm:inline">Por página</span>
            <select [value]="pageSize()" (change)="changeSize($any($event.target).value)"
                    class="bg-navy-950 border border-white/10 rounded px-1.5 py-1 text-slate-200 focus:outline-none focus:border-gold-500/60">
              @for (n of options; track n) { <option [value]="n" [selected]="n === pageSize()">{{ n }}</option> }
            </select>
          </label>
        </div>
        @if (totalPages() > 1) {
          <div class="flex items-center gap-1.5">
            <button (click)="change(current() - 1)" [disabled]="current() <= 1"
                    class="px-2 py-1 rounded hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent">‹ Anterior</button>
            <span class="px-2 text-slate-300">Página {{ current() }} / {{ totalPages() }}</span>
            <button (click)="change(current() + 1)" [disabled]="current() >= totalPages()"
                    class="px-2 py-1 rounded hover:bg-white/10 disabled:opacity-30 disabled:hover:bg-transparent">Seguinte ›</button>
          </div>
        }
      </div>
    }
  `
})
export class PaginatorComponent {
  private readonly sizes = inject(PageSizeService);

  readonly total = input(0);
  readonly page = input(1);
  readonly pageSize = input(PAGE_SIZE_OPTIONS[0] as number);
  readonly pageChange = output<number>();

  readonly options = PAGE_SIZE_OPTIONS;
  readonly minSize = PAGE_SIZE_OPTIONS[0];

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / (this.pageSize() || 10))));
  /** Página mostrada — a mesma regra de `pageSlice`. */
  readonly current = computed(() => Math.min(Math.max(1, this.page()), this.totalPages()));
  readonly rangeStart = computed(() => this.total() === 0 ? 0 : (this.current() - 1) * this.pageSize() + 1);
  readonly rangeEnd = computed(() => Math.min(this.current() * this.pageSize(), this.total()));

  change(p: number): void {
    const clamped = Math.min(Math.max(1, p), this.totalPages());
    this.pageChange.emit(clamped);
  }

  changeSize(value: string): void {
    this.sizes.set(Number(value));
    this.pageChange.emit(1);
  }
}
