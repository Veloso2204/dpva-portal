import { Component, Input, OnDestroy, OnInit, computed, signal } from '@angular/core';

/**
 * Contagem decrescente ao vivo até uma data (ISO). Mostra o tempo que falta
 * para desaprender a viatura; quando chega a zero mostra "Pronto para levantamento".
 */
@Component({
  selector: 'app-countdown',
  standalone: true,
  template: `
    @if (done()) {
      <span class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">✓ Pronto para levantamento</span>
    } @else {
      <span class="chip font-mono" [class]="cls()">
        <svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        {{ text() }}
      </span>
    }
  `
})
export class CountdownComponent implements OnInit, OnDestroy {
  @Input() until = '';
  private timer: any;
  private readonly now = signal(Date.now());

  private readonly ms = computed(() => new Date(this.until).getTime() - this.now());
  readonly done = computed(() => !this.until || this.ms() <= 0);

  readonly text = computed(() => {
    let s = Math.max(0, Math.floor(this.ms() / 1000));
    const d = Math.floor(s / 86400); s -= d * 86400;
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    const parts = [];
    if (d > 0) parts.push(d + 'd');
    parts.push(String(h).padStart(2, '0') + 'h');
    parts.push(String(m).padStart(2, '0') + 'm');
    parts.push(String(s).padStart(2, '0') + 's');
    return parts.join(' ');
  });

  readonly cls = computed(() => {
    const m = this.ms();
    return m < 3_600_000 ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : m < 86_400_000 ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-navy-700 text-slate-200 border border-white/10';
  });

  ngOnInit(): void {
    this.timer = setInterval(() => this.now.set(Date.now()), 1000);
  }
  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
}
