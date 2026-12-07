import { Component, Input } from '@angular/core';
import { VehicleCategory } from '../core/models/models';

@Component({
  selector: 'app-vehicle-art',
  standalone: true,
  template: `
    <div class="w-full h-40 rounded-lg overflow-hidden relative"
         [style.background]="'radial-gradient(circle at 50% 20%, ' + accent + '22, #0a1122 70%)'">
      <div class="absolute inset-0 opacity-[0.15]"
           style="background-image:linear-gradient(#ffffff22 1px,transparent 1px),linear-gradient(90deg,#ffffff22 1px,transparent 1px);background-size:22px 22px"></div>
      <svg viewBox="0 0 200 100" class="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
        @if (isAir()) {
          <!-- helicopter -->
          <line x1="30" y1="26" x2="170" y2="26" stroke="#94a3b8" stroke-width="3"/>
          <ellipse cx="100" cy="60" rx="42" ry="20" [attr.fill]="accent" opacity="0.9"/>
          <path d="M138 60 q35 2 44 8 q-10 6 -44 4z" fill="#152443"/>
          <circle cx="88" cy="58" r="9" fill="#0a1122" opacity="0.7"/>
          <line x1="100" y1="40" x2="100" y2="26" stroke="#64748b" stroke-width="3"/>
          <line x1="70" y1="80" x2="130" y2="80" stroke="#64748b" stroke-width="3"/>
          <line x1="78" y1="78" x2="78" y2="80" stroke="#64748b" stroke-width="3"/>
          <line x1="122" y1="78" x2="122" y2="80" stroke="#64748b" stroke-width="3"/>
        } @else {
          <!-- car -->
          <path [attr.d]="body()" [attr.fill]="accent" opacity="0.92"/>
          <path d="M64 48 l10 -14 h40 l14 14 z" fill="#0a1122" opacity="0.55"/>
          <rect x="30" y="52" [attr.width]="width()" height="14" rx="6" [attr.fill]="accent"/>
          <circle cx="66" cy="72" r="12" fill="#0f172a" stroke="#334155" stroke-width="3"/>
          <circle cx="66" cy="72" r="4" fill="#64748b"/>
          <circle cx="140" cy="72" r="12" fill="#0f172a" stroke="#334155" stroke-width="3"/>
          <circle cx="140" cy="72" r="4" fill="#64748b"/>
          <!-- lightbar -->
          <rect x="86" y="30" width="14" height="6" rx="2" fill="#ef4444"/>
          <rect x="100" y="30" width="14" height="6" rx="2" fill="#3b82f6"/>
        }
      </svg>
      <span class="absolute bottom-2 right-3 text-[10px] font-display tracking-widest text-white/40">DPVA · {{ category }}</span>
    </div>
  `
})
export class VehicleArtComponent {
  @Input() category: VehicleCategory = 'Patrulha';
  @Input() accent = '#3b82f6';

  isAir(): boolean { return this.category === 'Aéreo'; }
  width(): number { return this.category === 'Tático / SWAT' ? 130 : 120; }
  body(): string {
    return this.category === 'Tático / SWAT'
      ? 'M28 66 v-16 h18 l10 -14 h70 l16 14 h18 v16 z'
      : 'M30 66 q0 -6 8 -8 l20 -2 l10 -14 h44 l16 14 l24 3 q8 2 8 7 v2 z';
  }
}
