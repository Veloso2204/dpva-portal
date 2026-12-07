import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-logo',
  standalone: true,
  template: `
    <img src="assets/logo.png" alt="Polícia de Vila Aurora"
         [style.width.px]="size" [style.height.px]="size"
         class="object-contain select-none" draggable="false" />
  `
})
export class LogoComponent {
  @Input() size = 40;
}
