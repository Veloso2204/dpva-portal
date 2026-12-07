import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LogoComponent } from '../../shared/logo.component';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [LogoComponent],
  template: `
    <section class="min-h-[calc(100vh-6rem)] grid place-items-center px-4 py-12">
      <div class="w-full max-w-sm">
        <div class="flex items-center gap-2 mb-6"><app-logo [size]="40" /><span class="font-display text-white text-lg">DPVA</span></div>
        <h1 class="font-display text-2xl text-white">Mudar Password</h1>
        @if (auth.needsPasswordChange()) {
          <p class="text-sm text-amber-300 mt-1 mb-6">É o teu primeiro acesso (ou a password foi reposta pela chefia). Tens de definir uma nova password para continuar.</p>
        } @else {
          <p class="text-sm text-slate-400 mt-1 mb-6">Define uma nova password para a tua conta.</p>
        }

        <form (submit)="submit($event)" class="space-y-4">
          @if (!auth.needsPasswordChange()) {
            <div>
              <label class="gov-label">Password Atual</label>
              <input type="password" [value]="current()" (input)="current.set($any($event.target).value)" class="field mt-1" placeholder="••••••••" autocomplete="current-password" />
            </div>
          }
          <div>
            <label class="gov-label">Nova Password (mín. 8 caracteres)</label>
            <input type="password" [value]="pass()" (input)="pass.set($any($event.target).value)" class="field mt-1" placeholder="••••••••" autocomplete="new-password" />
          </div>
          <div>
            <label class="gov-label">Confirmar Password</label>
            <input type="password" [value]="confirm()" (input)="confirm.set($any($event.target).value)" class="field mt-1" placeholder="••••••••" autocomplete="new-password" />
          </div>
          @if (error()) { <div class="chip bg-red-500/15 text-red-300 border border-red-500/30 w-full justify-center py-2">{{ error() }}</div> }
          <button type="submit" class="btn-gold w-full justify-center">Guardar Nova Password</button>
        </form>
      </div>
    </section>
  `
})
export class ChangePasswordComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly current = signal('');
  readonly pass = signal('');
  readonly confirm = signal('');
  readonly error = signal('');

  submit(e: Event): void {
    e.preventDefault();
    const p = this.pass();
    // No primeiro acesso a password atual não é pedida — foi atribuída e acabou
    // de ser usada para entrar.
    const primeiroAcesso = this.auth.needsPasswordChange();
    if (!primeiroAcesso && !this.current()) { this.error.set('Indica a tua password atual.'); return; }
    if (p.length < 8) { this.error.set('A password tem de ter pelo menos 8 caracteres.'); return; }
    if (p !== this.confirm()) { this.error.set('As passwords não coincidem.'); return; }
    if (!primeiroAcesso && p === this.current()) { this.error.set('A nova password tem de ser diferente da atual.'); return; }
    this.auth.changePassword(this.current(), p).subscribe((res) => {
      if (res.ok) {
        this.error.set('');
        this.current.set('');
        this.router.navigate([this.auth.isAdmin() ? '/admin' : '/agente'], { replaceUrl: true });
      } else {
        this.error.set(res.error ?? 'Erro ao mudar a password.');
      }
    });
  }
}
