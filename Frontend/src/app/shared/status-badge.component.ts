import { Component, Input } from '@angular/core';
import { OfficerStatus } from '../core/models/models';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span class="chip" [class]="cls()">
      <span class="w-1.5 h-1.5 rounded-full" [class]="dot()"></span>
      {{ status }}
    </span>
  `
})
export class StatusBadgeComponent {
  @Input() status!: OfficerStatus;

  cls(): string {
    switch (this.status) {
      case 'EM SERVIÇO': return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
      case 'FORA DE SERVIÇO': return 'bg-slate-500/15 text-slate-300 border border-slate-500/30';
      case 'LICENÇA': return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
    }
  }
  dot(): string {
    switch (this.status) {
      case 'EM SERVIÇO': return 'bg-emerald-400';
      case 'FORA DE SERVIÇO': return 'bg-slate-400';
      case 'LICENÇA': return 'bg-amber-400';
    }
  }
}
