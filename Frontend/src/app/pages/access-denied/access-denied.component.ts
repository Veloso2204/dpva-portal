import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="max-w-xl mx-auto px-4 py-24 text-center">
      <div class="w-16 h-16 rounded-2xl bg-red-500/15 text-red-300 grid place-items-center mx-auto mb-5">
        <svg width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>
      </div>
      <h1 class="font-display text-2xl text-white">Acesso Restrito ao Portal de Agentes</h1>
      @if (auth.currentUser(); as u) {
        <p class="text-slate-400 mt-3">
          {{ u.rank }} <span class="text-white">{{ u.name }}</span>, o teu estado atual é
          <span class="text-amber-300 font-semibold">{{ u.status }}</span>.
          Apenas agentes <span class="text-emerald-300 font-semibold">Em Serviço</span> podem aceder ao portal.
        </p>
        <p class="text-sm text-slate-500 mt-2">Coloca-te "Em Serviço" (ou contacta o Comando) para obteres acesso.</p>
      } @else {
        <p class="text-slate-400 mt-3">Precisas de iniciar sessão como agente.</p>
      }
      <div class="flex items-center justify-center gap-3 mt-8">
        <a routerLink="/" class="btn-ghost">Voltar ao Início</a>
        <button (click)="logout()" class="btn-gold">Terminar Sessão</button>
      </div>
    </section>
  `
})
export class AccessDeniedComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  logout(): void { this.auth.logout(); this.router.navigate(['/login']); }
}
