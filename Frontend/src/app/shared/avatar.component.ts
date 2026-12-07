import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-avatar',
  standalone: true,
  template: `
    @if (photoUrl) {
      <img [src]="photoUrl" [alt]="name"
           class="rounded-full object-cover ring-2 ring-white/10 bg-navy-800"
           [style.width.px]="size" [style.height.px]="size" />
    } @else {
      <div class="rounded-full flex items-center justify-center font-display font-semibold text-navy-950 select-none ring-2 ring-white/10"
           [style.background]="'linear-gradient(135deg,' + color + ',#f5d485)'"
           [style.width.px]="size" [style.height.px]="size"
           [style.fontSize.px]="size * 0.38">
        {{ initials }}
      </div>
    }
  `
})
export class AvatarComponent {
  @Input() name = '';
  @Input() color = '#1c3160';
  @Input() size = 48;
  @Input() photoUrl?: string;

  get initials(): string {
    return this.name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  }
}
