import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DataService } from '../../core/services/data.service';
import { LogoComponent } from '../../shared/logo.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, LogoComponent],
  template: `
    <section class="min-h-[calc(100vh-6rem)] grid lg:grid-cols-2">
      <!-- Brand side -->
      <div class="hidden lg:flex flex-col justify-between p-12 relative overflow-hidden"
           style="background:radial-gradient(700px 400px at 30% 20%, #1c316066, transparent), #0a1122">
        <div class="absolute inset-0 opacity-[0.06]" style="background-image:linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px);background-size:36px 36px"></div>
        <div class="relative flex items-center gap-3"><app-logo [size]="48" /><span class="font-display text-white text-xl tracking-wide">DPVA</span></div>
        <div class="relative">
          <h2 class="font-display text-4xl text-white leading-tight">Acesso Restrito<br><span class="text-gold-400">Agentes Autorizados</span></h2>
          <p class="text-slate-400 mt-4 max-w-md">Este portal é reservado a membros do Departamento de Polícia de Vila Aurora. Todos os acessos são registados.</p>
        </div>
        <div class="relative text-xs text-slate-500">Sistema de Comando e Controlo · v1.0</div>
      </div>

      <!-- Form side -->
      <div class="flex items-center justify-center p-6">
        <div class="w-full max-w-sm">
          <div class="lg:hidden flex items-center gap-2 mb-6"><app-logo [size]="40" /><span class="font-display text-white text-lg">DPVA</span></div>
          <h1 class="font-display text-2xl text-white">Iniciar Sessão</h1>
          <p class="text-sm text-slate-400 mt-1 mb-6">Introduz as tuas credenciais de agente.</p>

          <form (submit)="submit($event)" class="space-y-4">
            <div>
              <label class="gov-label">Email institucional ou utilizador</label>
              <input [value]="username()" (input)="username.set($any($event.target).value)" class="field mt-1" placeholder="ex: nome.apelido@dpva.rp" autocomplete="username" />
            </div>
            <div>
              <label class="gov-label">Palavra-passe</label>
              <input [value]="password()" (input)="password.set($any($event.target).value)" type="password" class="field mt-1" placeholder="••••••••" autocomplete="current-password" />
            </div>
            @if (error()) {
              <div class="chip bg-red-500/15 text-red-300 border border-red-500/30 w-full justify-center py-2">{{ error() }}</div>
            }
            <button type="submit" class="btn-gold w-full justify-center">Entrar</button>
          </form>

          <!-- Esqueci a password -->
          <div class="mt-4 text-center">
            <button (click)="forgotOpen.set(!forgotOpen())" class="text-xs text-slate-400 hover:text-gold-400">Esqueci-me da password</button>
          </div>
          @if (forgotOpen()) {
            <div class="mt-3 rounded-lg border border-white/10 bg-navy-900/60 p-4">
              <p class="text-xs text-slate-400 mb-2">Indica o teu utilizador. O pedido de reposição será enviado à chefia para aprovação.</p>
              <div class="flex gap-2">
                <input [value]="forgotUser()" (input)="forgotUser.set($any($event.target).value)" class="field !py-1.5 text-sm" placeholder="ex: caio.moreira" />
                <button (click)="requestReset()" class="btn-gold !py-1.5 text-xs shrink-0">Pedir</button>
              </div>
              @if (forgotMsg()) { <p class="text-xs mt-2 text-slate-300">{{ forgotMsg() }}</p> }
            </div>
          }

          <a routerLink="/" class="block text-center text-sm text-slate-500 hover:text-gold-400 mt-6">← Voltar ao site público</a>
        </div>
      </div>
    </section>
  `
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly data = inject(DataService);
  private readonly router = inject(Router);

  readonly username = signal('');
  readonly password = signal('');
  readonly error = signal('');

  submit(e: Event): void {
    e.preventDefault();
    this.attempt(this.username(), this.password());
  }
  private attempt(u: string, p: string): void {
    this.auth.login(u, p).subscribe((res) => {
      if (res.ok) {
        this.error.set('');
        if (this.auth.needsPasswordChange()) { this.router.navigate(['/mudar-password'], { replaceUrl: true }); return; }
        this.router.navigate([this.auth.isAdmin() ? '/admin' : '/agente'], { replaceUrl: true });
      } else {
        this.error.set(res.error ?? 'Erro ao autenticar.');
      }
    });
  }

  // ---- Esqueci a password ----
  readonly forgotOpen = signal(false);
  readonly forgotUser = signal('');
  readonly forgotMsg = signal('');
  requestReset(): void {
    const u = this.forgotUser().trim();
    if (!u) { this.forgotMsg.set('Indica o teu utilizador.'); return; }
    const res = this.data.requestPasswordReset(u);
    this.forgotMsg.set(res.ok
      ? 'Pedido enviado ao Comando. Aguarda a aprovação da chefia.'
      : (res.error ?? 'Erro ao enviar o pedido.'));
  }
}
