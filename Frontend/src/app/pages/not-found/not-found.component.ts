import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LogoComponent } from '../../shared/logo.component';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink, LogoComponent],
  template: `
    <section class="min-h-[calc(100vh-6rem)] grid place-items-center px-4 text-center">
      <div>
        <app-logo [size]="56" />
        <div class="font-display text-6xl text-white mt-6">404</div>
        <h1 class="font-display text-2xl text-gold-400 mt-2">Página não encontrada</h1>
        <p class="text-slate-400 mt-2 max-w-md mx-auto">A morada que procuras não existe ou foi movida. Regressa à central.</p>
        <a routerLink="/" class="btn-gold mt-6">Voltar ao Início</a>
      </div>
    </section>
  `
})
export class NotFoundComponent {}
