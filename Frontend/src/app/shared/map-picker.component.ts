import { Component, EventEmitter, Input, Output } from '@angular/core';

/**
 * Seletor de zona sobre um mapa (assets/gta-map.png).
 * Clicar coloca um marcador; guarda coordenadas em percentagem (0-100).
 * Coloca a tua imagem do mapa em Frontend/public/assets/gta-map.png.
 */
@Component({
  selector: 'app-map-picker',
  standalone: true,
  template: `
    <div class="relative rounded-lg overflow-hidden border border-white/10 bg-navy-950 select-none"
         [class.cursor-crosshair]="!readonly"
         (click)="onClick($event)">
      <img src="assets/gta-map.png" alt="Mapa" class="w-full block" draggable="false" />
      @if (hasMarker()) {
        <div class="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
             [style.left.%]="x" [style.top.%]="y">
          <div class="w-4 h-4 rounded-full bg-gold-500 border-2 border-white shadow-lg"></div>
          <div class="w-4 h-4 rounded-full bg-gold-500/40 absolute inset-0 animate-ping"></div>
        </div>
      }
      @if (!hasMarker() && !readonly) {
        <div class="absolute inset-0 grid place-items-center pointer-events-none">
          <span class="chip bg-black/60 text-slate-200 border border-white/10">Clica no mapa para marcar a zona</span>
        </div>
      }
    </div>
  `
})
export class MapPickerComponent {
  @Input() x?: number;
  @Input() y?: number;
  @Input() readonly = false;
  @Output() pick = new EventEmitter<{ x: number; y: number }>();

  hasMarker(): boolean { return this.x != null && this.y != null; }

  onClick(e: MouseEvent): void {
    if (this.readonly) return;
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const x = Math.round(((e.clientX - r.left) / r.width) * 1000) / 10;
    const y = Math.round(((e.clientY - r.top) / r.height) * 1000) / 10;
    this.pick.emit({ x: Math.min(100, Math.max(0, x)), y: Math.min(100, Math.max(0, y)) });
  }
}
