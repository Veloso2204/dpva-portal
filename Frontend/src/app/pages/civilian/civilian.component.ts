import { Component, inject, signal, computed } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { DataService } from '../../core/services/data.service';
import { ToastService } from '../../core/services/ui.service';
import { AuthService } from '../../core/services/auth.service';
import { CountdownComponent } from '../../shared/countdown.component';
import { ChatThreadComponent } from '../../shared/chat-thread.component';
import { CoercionCalendarComponent } from '../../shared/coercion-calendar.component';
import { ComplaintFormComponent } from '../../shared/complaint-form.component';
import {
  Appointment, CivilianVehicleKind, ImpoundedVehicle, Complaint, COMPLAINT_OPEN_STATES,
  CoercionMeasure, CivilianMeeting, EventRequest, EVENT_KINDS
} from '../../core/models/models';
import { imprimirAutorizacaoEvento } from '../../shared/event-doc';

/** As abas da conta do cidadão. */
type AbaCidadao = 'inicio' | 'apreensoes' | 'veiculos' | 'queixas' | 'coacao' | 'reunioes' | 'eventos' | 'candidatura';

/** Um assunto da conta, tal como aparece no painel de entrada. */
interface OpcaoCidadao {
  id: AbaCidadao;
  label: string;
  desc: string;
  tint: string;
  contador: number;
  /** Chamada de atenção — algo à espera do cidadão. */
  aviso?: string;
}

@Component({
  selector: 'app-civilian',
  standalone: true,
  imports: [RouterLink, CountdownComponent, ChatThreadComponent, CoercionCalendarComponent, ComplaintFormComponent],
  template: `
    <!-- A capa é para quem chega de fora; com sessão aberta só ocupa espaço. -->
    @if (!auth.isCivilianLoggedIn()) {
      <section class="relative border-b border-white/10">
        <div class="absolute inset-0" style="background:radial-gradient(800px 300px at 30% -10%, #1c316055, transparent), #0a1122"></div>
        <div class="relative max-w-7xl mx-auto px-4 py-14">
          <span class="gov-label">Área do Cidadão</span>
          <h1 class="font-display text-3xl md:text-4xl text-white mt-1">Portal do Cidadão</h1>
          <p class="text-slate-400 mt-2 max-w-2xl">Cria a tua conta de cidadão, valida a identidade junto do departamento e, depois de aprovado, inicia sessão para abrir queixas e gerir os teus veículos apreendidos.</p>
        </div>
      </section>
    }

    <section class="mx-auto px-4" [class]="auth.isCivilianLoggedIn() ? 'max-w-5xl py-8' : 'max-w-3xl py-10'">
      @if (auth.isCivilianLoggedIn()) {
        <!-- ================= CONTA AUTENTICADA ================= -->
        <div>
          <!-- Cabeçalho da conta, com a mesma forma do Portal do Agente. -->
          <div class="gov-card p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8">
            @if (me()?.photoUrl) {
              <img [src]="me()!.photoUrl" alt="" class="w-[60px] h-[60px] rounded-full object-cover border border-white/10 shrink-0" />
            } @else {
              <div class="w-[60px] h-[60px] rounded-full bg-navy-800 border border-white/10 grid place-items-center text-slate-400 font-bold shrink-0">
                {{ iniciais() }}
              </div>
            }
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-3 flex-wrap">
                <h1 class="font-display text-2xl text-white">Portal do Cidadão</h1>
                @if (validado()) {
                  <span class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">Validado</span>
                } @else {
                  <span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30">Por validar</span>
                }
              </div>
              <div class="text-gold-400 text-sm truncate">
                {{ me()?.fullName }} · NSS {{ me()?.nss }}{{ me()?.phone ? ' · ' + me()!.phone : '' }}
              </div>
            </div>
            <div class="flex gap-2 shrink-0 flex-wrap">
              @if (aba() !== 'inicio' && validado()) {
                <button (click)="abrirAba('inicio')" class="btn-ghost !py-1.5 text-xs">← Voltar ao painel</button>
              }
              <button (click)="abrirPerfil()" class="btn-ghost !py-1.5 text-xs">O meu perfil</button>
              <button (click)="auth.logout()" class="btn-ghost !py-1.5 text-xs">Terminar Sessão</button>
            </div>
          </div>

          @if (auth.civilianNeedsPasswordChange()) {
            <div class="rounded-lg border border-amber-500/30 bg-amber-500/5 p-5">
              <div class="font-semibold text-white">Tens de definir uma nova password</div>
              <p class="text-sm text-slate-400 mt-1 mb-4">
                A conta entra com uma password inicial dada pelo Departamento. Define a tua para continuares.
              </p>
              <form (submit)="doChangePass($event)" class="space-y-3 max-w-sm">
                <input type="password" [value]="np1()" (input)="np1.set($any($event.target).value)" class="field" placeholder="Nova password (mín. 8)" />
                <input type="password" [value]="np2()" (input)="np2.set($any($event.target).value)" class="field" placeholder="Confirmar password" />
                @if (passErr()) { <p class="text-sm text-red-300">{{ passErr() }}</p> }
                <button type="submit" class="btn-gold w-full justify-center">Guardar Nova Password</button>
              </form>
            </div>
          } @else if (!validado()) {

          <!--
            Quem se candidatou ao departamento acompanha aqui o percurso: a
            conta ainda está por validar, mas a candidatura já anda.
          -->
          @if (myApplications().length) {
            <div class="space-y-3 mb-5">
              <h3 class="font-display text-white">A minha candidatura ao Departamento</h3>
              @for (a of myApplications(); track a.id) {
                <div class="gov-card p-4">
                  <div class="flex items-start justify-between gap-2 flex-wrap">
                    <div class="min-w-0">
                      <span class="text-white text-sm font-medium">{{ a.fullName }}</span>
                      <div class="text-[11px] text-slate-500">Submetida em {{ fmtDate(a.createdAt) }}</div>
                    </div>
                    <span class="chip" [class]="appCls(a.status)">{{ a.status }}</span>
                  </div>

                  <p class="text-sm text-slate-300 mt-3">{{ explicaEstado(a.status) }}</p>

                  @if (ultimaNota(a); as nota) {
                    <p class="text-sm text-slate-200 mt-2 whitespace-pre-line rounded-lg border border-white/10 bg-navy-900/60 px-3 py-2">{{ nota }}</p>
                  }

                  <!-- Falar com o departamento sobre a candidatura -->
                  <button (click)="alternarConversaCandidatura(a.id)" class="text-[11px] text-slate-400 hover:text-gold-400 mt-3">
                    {{ conversaCandidatura() === a.id ? 'Fechar conversa' : 'Falar com o departamento' }} ({{ a.messages?.length ?? 0 }})
                  </button>
                  @if (conversaCandidatura() === a.id) {
                    <div class="mt-2">
                      <app-chat-thread [messages]="a.messages ?? []" side="Cidadão" [altura]="300"
                                       (send)="data.mensagemCandidatura(a.id, $event.body, $event.imageUrl, true)"
                                       placeholder="Escreve ao departamento…"
                                       vazio="Ainda não falaram sobre a tua candidatura." />
                    </div>
                  }
                </div>
              }
            </div>
          }

          <!--
            Conta por validar. O caminho normal é a supervisão validar no
            painel; não havendo ninguém, o cidadão gera aqui um código e
            dita-o ao agente que o atende. Enquanto espera, o portal
            pergunta pelo estado — quando muda, a página muda com ele.
          -->
          <div class="rounded-lg border border-amber-500/30 bg-amber-500/5 p-5">
            <div class="font-semibold text-white">A tua conta ainda não está validada</div>
            <p class="text-sm text-slate-400 mt-1">
              Enquanto não estiver validada não podes apresentar queixas nem gerir os teus veículos.
              Dirige-te ao departamento: a supervisão valida-te no sistema.
            </p>

            <div class="mt-4 pt-4 border-t border-white/10">
              <div class="gov-label">Não há supervisão de serviço?</div>
              <p class="text-sm text-slate-400 mt-1 mb-3">
                Gera um código e dita-o ao agente que te está a atender. Fica válido durante {{ minutosCodigo }} minutos.
              </p>

              @if (codigo(); as c) {
                <div class="rounded-lg border border-gold-500/30 bg-gold-500/5 p-4 text-center">
                  <div class="gov-label text-gold-400/80">O teu código</div>
                  <div class="font-mono text-4xl tracking-[0.35em] text-white mt-1">{{ c }}</div>
                  <div class="text-xs mt-2" [class]="segundos() > 0 ? 'text-slate-400' : 'text-red-300'">
                    {{ segundos() > 0 ? 'Expira em ' + relogio() : 'Código expirado — gera outro.' }}
                  </div>
                </div>
                <button (click)="gerarCodigo()" [disabled]="aGerar()" class="btn-ghost !py-1.5 text-xs mt-3">
                  {{ aGerar() ? 'A gerar…' : 'Gerar outro código' }}
                </button>
              } @else {
                <button (click)="gerarCodigo()" [disabled]="aGerar()" class="btn-gold">
                  {{ aGerar() ? 'A gerar…' : 'Gerar código de validação' }}
                </button>
              }
              @if (codigoErro()) { <p class="text-sm text-red-300 mt-2">{{ codigoErro() }}</p> }
              <p class="text-[11px] text-slate-500 mt-3">
                Nunca dites este código a alguém que não seja um agente a atender-te ao balcão.
              </p>
            </div>
          </div>

          } @else {

<!--
            Painel de entrada: um cartão por assunto, como o do agente. Antes
            era uma barra de sete separadores com tudo empilhado por baixo.
          -->
          @if (aba() === 'inicio') {
            <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              @for (o of opcoes(); track o.id) {
                <button (click)="abrirAba(o.id)"
                        class="gov-card p-5 text-left flex gap-4 hover:border-gold-500/40 transition-colors group">
                  <div class="w-11 h-11 rounded-xl grid place-items-center shrink-0 group-hover:scale-105 transition-transform" [class]="o.tint">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                         stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      @switch (o.id) {
                        @case ('apreensoes') { <path d="M5 17h14M6 17V9l2-4h8l2 4v8" /><circle cx="8" cy="17" r="2" /><circle cx="16" cy="17" r="2" /> }
                        @case ('veiculos') { <path d="M3 12h18M6 12V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5M5 12v6h3v-2h8v2h3v-6" /> }
                        @case ('queixas') { <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /> }
                        @case ('coacao') { <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /> }
                        @case ('reunioes') { <path d="M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9.5" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9" /> }
                        @case ('eventos') { <path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" /> }
                        @case ('candidatura') { <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M9 15h6" /> }
                      }
                    </svg>
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="font-semibold text-white flex items-center gap-2 flex-wrap">
                      {{ o.label }}
                      @if (o.contador) { <span class="chip bg-navy-700 text-gold-400 border border-white/10 !py-0.5">{{ o.contador }}</span> }
                      @if (o.aviso) { <span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30 !py-0.5">{{ o.aviso }}</span> }
                    </div>
                    <div class="text-sm text-slate-400 mt-0.5">{{ o.desc }}</div>
                  </div>
                </button>
              }
            </div>
          }

          <!-- Título da secção aberta -->
          @if (aba() !== 'inicio') {
            <h2 class="font-display text-2xl text-white mb-1">{{ tituloAba() }}</h2>
            <p class="text-sm text-slate-400 mb-5">{{ descAba() }}</p>
          }

          <!-- Veículos apreendidos + marcação -->
          @if (aba() === 'apreensoes') {
          @if (myVehicles().length) {
            <div class="space-y-3">
              <div class="space-y-3">
                @for (v of myVehicles(); track v.id) {
                  <div class="gov-card p-4">
                    <div class="flex items-center justify-between gap-3 text-sm">
                      <div>
                        <span class="text-white font-medium">{{ v.make }} {{ v.model }}</span>
                        <span class="font-mono text-gold-400 ml-2">{{ v.plate }}</span>
                        <span class="block text-[11px] text-slate-500">{{ v.reason }}</span>
                      </div>
                      <app-countdown [until]="v.releaseAt" />
                    </div>
                    @if (apptFor(v.id); as ap) {
                      <div class="mt-2 flex items-center justify-between gap-2 text-xs">
                        <span class="text-slate-400">Levantamento marcado para <span class="text-white">{{ fmtDate(ap.scheduledAt) }}</span></span>
                        <span class="chip" [class]="apptCls(ap.status)">{{ ap.status }}</span>
                      </div>

                      <!-- Com quem estás a tratar -->
                      @if (ap.officerName) {
                        <div class="text-[11px] text-slate-400 mt-1">A tratar do teu pedido: <span class="text-gold-400">{{ ap.officerName }}</span></div>
                      }

                      <!-- O agente sugeriu outra hora -->
                      @if (ap.status === 'Contraproposta' && ap.counterAt) {
                        <div class="mt-2 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-2.5">
                          <div class="text-xs text-sky-300 font-semibold">O agente sugeriu {{ fmtDate(ap.counterAt) }}</div>
                          @if (ap.counterNote) { <p class="text-[11px] text-slate-300 mt-1">{{ ap.counterNote }}</p> }
                          <div class="flex gap-1.5 mt-2">
                            <button (click)="responderHora(ap.id, true)" class="btn-gold !py-1 !px-2 text-xs">Aceitar</button>
                            <button (click)="responderHora(ap.id, false)" class="btn-ghost !py-1 !px-2 text-xs">Recusar</button>
                          </div>
                        </div>
                      }

                      <!-- Conversa com o agente -->
                      @if (ap.officerName) {
                        <button (click)="alternarConversa(ap.id)" class="text-[11px] text-slate-400 hover:text-gold-400 mt-2">
                          {{ conversaAberta() === ap.id ? 'Fechar conversa' : 'Falar com o agente' }} ({{ ap.messages.length }})
                        </button>
                        @if (conversaAberta() === ap.id) {
                          <div class="mt-2">
                            <app-chat-thread [messages]="ap.messages" side="Cidadão" [altura]="300"
                                             (send)="enviarNaMarcacao(ap.id, $event)"
                                             placeholder="Escreve ao agente…"
                                             vazio="Escreve ao agente se precisares de mudar alguma coisa." />
                          </div>
                        }
                      }
                    } @else if (bookingFor() === v.id) {
                      <div class="mt-2">
                        <div class="flex flex-col sm:flex-row gap-2 sm:items-end">
                          <div class="flex-1">
                            <label class="gov-label">Data/hora do levantamento</label>
                            <input type="datetime-local" [value]="bookDate()" (input)="bookDate.set($any($event.target).value)" class="field mt-1 !py-1.5 text-sm" />
                          </div>
                          <button (click)="confirmBooking(v)" class="btn-gold !py-1.5 text-xs">Confirmar marcação</button>
                          <button (click)="bookingFor.set(null)" class="btn-ghost !py-1.5 text-xs">Cancelar</button>
                        </div>
                        <p class="text-[11px] text-slate-500 mt-1">Disponível a partir de {{ fmtDate(v.releaseAt) }} (mínimo 3 dias de apreensão).</p>
                        @if (bookError()) { <p class="text-[11px] text-red-300 mt-1">{{ bookError() }}</p> }
                      </div>
                    } @else {
                      <button (click)="startBooking(v)" class="btn-ghost !py-1.5 text-xs mt-2">Marcar levantamento</button>
                    }
                  </div>
                }
              </div>
              <p class="text-[11px] text-slate-500">Para desapreender o veículo tens de efetuar uma marcação. O departamento irá confirmar a data.</p>
            </div>
          } @else {
            <div class="gov-card p-8 text-center text-sm text-slate-400">
              Não tens veículos apreendidos. Se algum for apreendido, aparece aqui com o prazo e a marcação de levantamento.
            </div>
          }
          }

          <!-- Minha candidatura ao recrutamento -->
          @if (aba() === 'candidatura' && myApplications().length) {
            <div class="space-y-3">
              @for (a of myApplications(); track a.id) {
                <div class="gov-card p-4">
                  <div class="flex items-start justify-between gap-2 flex-wrap">
                    <div class="min-w-0">
                      <span class="text-white text-sm font-medium">{{ a.fullName }}</span>
                      <div class="text-[11px] text-slate-500">Submetida em {{ fmtDate(a.createdAt) }}</div>
                    </div>
                    <span class="chip" [class]="appCls(a.status)">{{ a.status }}</span>
                  </div>

                  <p class="text-sm text-slate-300 mt-3">{{ explicaEstado(a.status) }}</p>


                  <!-- Falar com o departamento sobre a candidatura -->
                  <button (click)="alternarConversaCandidatura(a.id)" class="text-[11px] text-slate-400 hover:text-gold-400 mt-3">
                    {{ conversaCandidatura() === a.id ? 'Fechar conversa' : 'Falar com o departamento' }} ({{ a.messages?.length ?? 0 }})
                  </button>
                  @if (conversaCandidatura() === a.id) {
                    <div class="mt-2">
                      <app-chat-thread [messages]="a.messages ?? []" side="Cidadão" [altura]="300"
                                       (send)="data.mensagemCandidatura(a.id, $event.body, $event.imageUrl, true)"
                                       placeholder="Escreve ao departamento…"
                                       vazio="Ainda não falaram sobre a tua candidatura." />
                    </div>
                  }

                  <!-- O que já aconteceu à candidatura -->
                  @if ((a.events ?? []).length) {
                    <div class="mt-3 rounded-lg border border-white/10 bg-navy-900/60 divide-y divide-white/5">
                      @for (e of (a.events ?? []); track e.id) {
                        <div class="px-3 py-2 flex items-start gap-2.5" [class.opacity-50]="!!e.revertedAt">
                          <span class="chip !py-0.5 text-[10px] shrink-0 mt-0.5" [class]="appCls(e.status)" [class.line-through]="!!e.revertedAt">{{ e.status }}</span>
                          <div class="min-w-0 flex-1">
                            <div class="text-[11px] text-slate-500">{{ e.createdAt ? fmtDate(e.createdAt) : '—' }}{{ e.revertedAt ? ' · anulado' : '' }}</div>
                            <!-- O motivo de uma anulação é interno; ao candidato basta saber que a decisão foi revista. -->
                            @if (e.kind === 'anulacao') {
                              <p class="text-sm text-slate-200 mt-0.5">A decisão anterior foi revista pelo departamento.</p>
                            } @else if (e.note) { <p class="text-sm text-slate-200 mt-0.5 whitespace-pre-line">{{ e.note }}</p> }
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }

          <!-- Os meus veículos -->
          @if (aba() === 'veiculos') {
          <div>
            <div class="flex justify-end mb-3">
              <button (click)="abrirVeiculo()" class="btn-ghost !py-1.5 text-xs">+ Registar veículo</button>
            </div>
            @if (meusVeiculos().length) {
              <div class="grid sm:grid-cols-2 gap-3">
                @for (v of meusVeiculos(); track v.id) {
                  <div class="gov-card p-4 flex items-center justify-between gap-3">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-white text-sm font-medium">{{ v.make }} {{ v.model }}</span>
                        <span class="chip !py-0.5 text-[10px] bg-navy-700 text-slate-300 border border-white/10">{{ v.kind || 'Carro' }}</span>
                        @if (v.noPlate) {
                          <span class="chip !py-0.5 text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30">Sem chapa</span>
                        } @else {
                          <span class="font-mono text-gold-400 text-sm">{{ v.plate }}</span>
                        }
                      </div>
                      @if (v.color) { <div class="text-[11px] text-slate-500">{{ v.color }}</div> }
                    </div>
                    @if (v.impoundCount) {
                      <span class="chip !py-0.5 text-[10px] bg-red-500/15 text-red-300 border border-red-500/30 shrink-0">{{ v.impoundCount }} apreensão(ões)</span>
                    }
                  </div>
                }
              </div>
            } @else {
              <div class="gov-card p-8 text-center text-sm text-slate-400">
                Ainda não registaste veículos. Regista-os para o departamento saber que são teus.
              </div>
            }
          </div>

          }

          <!-- ============ QUEIXAS ============ -->
          @if (aba() === 'queixas') {
          <div>
            <p class="text-sm text-slate-400 mb-3">
              A queixa é escrita por ti, mas começa no balcão: pede o código, dirige-te ao departamento e um
              agente dita-to. Só com esse código se abre o formulário da queixa.
            </p>

            @if (!pedidoAberto()) {
              <button (click)="pedirCodigoQueixa()" [disabled]="aPedirQueixa()" class="btn-gold">
                {{ aPedirQueixa() ? 'A pedir…' : 'Pedir código para apresentar queixa' }}
              </button>
              @if (erroQueixa() && !pedidoAberto()) { <p class="text-xs text-red-300 mt-2">{{ erroQueixa() }}</p> }
            }

            <!-- O pedido a decorrer: à espera do balcão, do código ou do formulário. -->
            @if (pedidoAberto(); as q) {
              <div class="gov-card border-gold-500/25 bg-gold-500/5 p-4 mb-4">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="text-white text-sm font-medium">Queixa por apresentar</span>
                  <span class="chip" [class]="compCls(q.status)">{{ q.status }}</span>
                </div>

                @if (q.status === 'Código pedido') {
                  <p class="text-sm text-slate-300 mt-3">
                    Pedido registado. Dirige-te ao departamento: o agente que te atender confirma o pedido
                    e dita-te o código de acesso.
                  </p>
                } @else if (!q.codeUsedAt) {
                  <div class="mt-3 space-y-2">
                    <p class="text-sm text-slate-300">
                      O agente {{ q.codeIssuedBy }} confirmou o teu pedido. Escreve o código que te ditou.
                    </p>
                    <div class="flex gap-2">
                      <input [value]="codigoQueixa()" (input)="codigoQueixa.set($any($event.target).value)"
                             (keydown.enter)="desbloquearQueixa(q)" inputmode="numeric" maxlength="6"
                             class="field !py-1.5 text-center font-mono tracking-[0.4em] text-lg flex-1" placeholder="000000" />
                      <button (click)="desbloquearQueixa(q)" [disabled]="aDesbloquearQueixa() || codigoQueixa().trim().length !== 6"
                              class="btn-gold !py-1.5 text-xs disabled:opacity-40 disabled:cursor-not-allowed">
                        {{ aDesbloquearQueixa() ? 'A validar…' : 'Abrir formulário' }}
                      </button>
                    </div>
                  </div>
                } @else {
                  <div class="mt-3">
                    <p class="text-sm text-slate-300 mb-2">Formulário desbloqueado. Falta escrever a queixa.</p>
                    <button (click)="abrirFormQueixa(q)" class="btn-gold !py-1.5 text-xs">Escrever queixa</button>
                  </div>
                }
                @if (erroQueixa()) { <p class="text-xs text-red-300 mt-2">{{ erroQueixa() }}</p> }
              </div>
            }

            @if (queixasEntregues().length) {
              <div class="space-y-3">
                @for (c of queixasEntregues(); track c.id) {
                  <div class="gov-card p-4">
                    <div class="flex items-center justify-between gap-2 flex-wrap">
                      <div class="flex items-center gap-2">
                        @if (c.reference) { <span class="chip bg-navy-700 text-gold-400 border border-white/10 font-mono">{{ c.reference }}</span> }
                        <span class="text-white text-sm font-medium">{{ c.subject }}</span>
                      </div>
                      <span class="chip" [class]="compCls(c.status)">{{ c.status }}</span>
                    </div>
                    <div class="text-[11px] text-slate-500 mt-1">{{ c.category }} · {{ fmtDate(c.createdAt) }}</div>

                    @if (c.description) {
                      <div class="texto-queixa text-sm text-slate-200 mt-2.5 rounded-md border border-white/10 bg-navy-900/60 p-3"
                           [innerHTML]="textoSeguro(c.description)"></div>
                    }

                    @if (c.response) {
                      <div class="mt-2 rounded-md border border-emerald-500/20 bg-emerald-500/5 p-2.5">
                        <div class="text-[11px] text-emerald-300/80 font-semibold">Resposta do DPVA · {{ c.respondedBy }}</div>
                        <p class="text-sm text-slate-200 mt-0.5">{{ c.response }}</p>
                      </div>
                    }

                    <div class="flex items-center gap-3 mt-2 flex-wrap">
                      @if (c.status !== 'Resolvida') {
                        <button (click)="abrirFormQueixa(c)" class="text-[11px] text-slate-400 hover:text-gold-400">Corrigir queixa</button>
                      }
                      <button (click)="alternarQueixa(c.id)" class="text-[11px] text-slate-400 hover:text-gold-400">
                        {{ queixaAberta() === c.id ? 'Fechar conversa' : 'Falar com o departamento' }} ({{ c.messages?.length ?? 0 }})
                      </button>
                    </div>

                    @if (queixaAberta() === c.id) {
                      <div class="mt-2">
                        <app-chat-thread [messages]="c.messages ?? []" side="Cidadão" [altura]="300"
                                         (send)="enviarNaQueixa(c.id, $event)"
                                         placeholder="Escreve ao departamento…"
                                         vazio="Escreve se tiveres alguma coisa a acrescentar à queixa." />
                      </div>
                    }
                  </div>
                }
              </div>
            } @else if (!pedidoAberto()) {
              <div class="gov-card p-6 text-sm text-slate-400 mt-4">
                Ainda não apresentaste queixas. Depois de entregues, acompanhas aqui o estado de cada uma e falas
                com os agentes que a tratam.
              </div>
            }
          </div>
          }

          <!-- ============ MEDIDAS DE COAÇÃO ============ -->
          @if (aba() === 'coacao') {
            <div>
              @if (minhasMedidas().length) {
                <div class="space-y-4">
                  @for (m of minhasMedidas(); track m.id) {
                    <div class="gov-card p-4">
                      <div class="flex items-center justify-between gap-2 flex-wrap">
                        <span class="text-white text-sm font-medium">{{ m.kind }}</span>
                        <span class="chip" [class]="coacaoCls(m.status)">{{ m.status }}</span>
                      </div>
                      <div class="text-[11px] text-slate-500 mt-1">
                        Apresentação {{ m.frequency.toLowerCase() }} · {{ fmtDia(m.startDate) }} a {{ fmtDia(m.endDate) }}
                        @if (m.process) { <span> · processo {{ m.process }}</span> }
                      </div>

                      @if (m.status === 'Ativa') {
                        <!-- O que o cidadão quer mesmo saber: quanto falta. -->
                        <div class="mt-3 rounded-lg border border-white/10 bg-navy-900/60 p-3">
                          <div class="flex items-end justify-between gap-3">
                            <div>
                              <div class="font-display text-2xl text-white leading-none">{{ faltamTexto(m) }}</div>
                              <div class="text-[11px] text-slate-500 mt-1">
                                {{ diasQueFaltam(m) > 0 ? 'até ' + fmtDia(m.endDate) : 'a medida chega hoje ao fim' }}
                              </div>
                            </div>
                            <div class="text-right text-[11px] text-slate-400">
                              {{ m.checkins.length }} apresentação(ões) registada(s)
                            </div>
                          </div>
                          <div class="h-1.5 rounded-full bg-white/10 mt-3 overflow-hidden">
                            <div class="h-full bg-gold-500" [style.width.%]="progresso(m)"></div>
                          </div>
                        </div>
                      } @else {
                        <p class="text-xs text-slate-400 mt-2">
                          Medida {{ m.status.toLowerCase() }}{{ m.closedBy ? ' por ' + m.closedBy : '' }}. Não tens de te voltar a apresentar.
                        </p>
                      }

                      @if (m.notes) { <p class="text-xs text-slate-400 mt-2">{{ m.notes }}</p> }

                      <!-- O calendário da medida: a verde o que já cumpriu, a
                           dourado o que falta. -->
                      <div class="mt-3">
                        <app-coercion-calendar [measure]="m" />
                      </div>
                    </div>
                  }
                </div>
              } @else {
                <div class="gov-card p-8 text-center text-sm text-slate-400">Não tens medidas de coação aplicadas.</div>
              }
            </div>
          }

          <!-- ============ REUNIÕES COM A SUPERVISÃO ============ -->
          @if (aba() === 'reunioes') {
            <div>
              @if (!formReuniao()) {
                <div class="flex justify-end mb-3">
                  <button (click)="abrirFormReuniao()" class="btn-ghost !py-1.5 text-xs">+ Pedir reunião</button>
                </div>
              }

              @if (formReuniao(); as f) {
                <div class="gov-card border-gold-500/25 bg-gold-500/5 p-4 mb-4 space-y-3">
                  <div>
                    <label class="gov-label">Assunto</label>
                    <input [value]="f.subject" (input)="f.subject = $any($event.target).value" class="field mt-1"
                           placeholder="Ex: Esclarecimento sobre a apreensão da minha viatura" />
                  </div>
                  <div class="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label class="gov-label">Data e hora</label>
                      <input type="datetime-local" [value]="f.preferredAt" (input)="f.preferredAt = $any($event.target).value" class="field mt-1" />
                    </div>
                    <div>
                      <label class="gov-label">Local (opcional)</label>
                      <input [value]="f.location" (input)="f.location = $any($event.target).value" class="field mt-1" placeholder="Departamento" />
                    </div>
                  </div>
                  <div>
                    <label class="gov-label">Motivo</label>
                    <textarea [value]="f.reason" (input)="f.reason = $any($event.target).value" rows="3" class="field mt-1"
                              placeholder="Explica o que precisas de tratar."></textarea>
                  </div>
                  @if (erroReuniao()) { <p class="text-xs text-red-300">{{ erroReuniao() }}</p> }
                  <p class="text-[11px] text-slate-500">
                    A reunião só fica marcada quando dois membros da supervisão confirmarem presença.
                  </p>
                  <div class="flex gap-2 justify-end">
                    <button (click)="formReuniao.set(null)" class="btn-ghost !py-1.5 text-xs">Cancelar</button>
                    <button (click)="enviarReuniao()" [disabled]="aEnviarReuniao()" class="btn-gold !py-1.5 text-xs">
                      {{ aEnviarReuniao() ? 'A enviar…' : 'Pedir reunião' }}
                    </button>
                  </div>
                </div>
              }

              @if (minhasReunioes().length) {
                <div class="space-y-3">
                  @for (r of minhasReunioes(); track r.id) {
                    <div class="gov-card p-4">
                      <div class="flex items-center justify-between gap-2 flex-wrap">
                        <span class="text-white text-sm font-medium">{{ r.subject }}</span>
                        <span class="chip" [class]="reuniaoCls(r.status)">{{ r.status }}</span>
                      </div>
                      <div class="text-[11px] text-slate-500 mt-1">{{ fmtDate(r.preferredAt) }}{{ r.location ? ' · ' + r.location : '' }}</div>

                      <!-- Duas presenças: é o que faz a reunião existir. -->
                      <div class="flex items-center gap-2 mt-2">
                        <div class="flex gap-1">
                          @for (i of [0, 1]; track i) {
                            <span class="w-6 h-1.5 rounded-full"
                                  [class]="r.attendees.length > i ? 'bg-emerald-400' : 'bg-white/15'"></span>
                          }
                        </div>
                        <span class="text-[11px]" [class]="r.attendees.length >= 2 ? 'text-emerald-300' : 'text-slate-400'">
                          {{ r.attendees.length }} de 2 confirmações da supervisão
                        </span>
                      </div>
                      @if (r.attendees.length) {
                        <div class="text-[11px] text-slate-400 mt-1">
                          Vão: {{ nomesPresencas(r) }}
                        </div>
                      }
                      @if (r.decisionNote) {
                        <p class="text-xs text-slate-300 mt-2 rounded-md border border-white/10 bg-navy-900/60 p-2">{{ r.decisionNote }}</p>
                      }

                      <!-- Onde é: definido pela supervisão quando a reunião fica de pé. -->
                      @if (r.status === 'Confirmada') {
                        <div class="mt-2 rounded-md border border-emerald-500/25 bg-emerald-500/5 px-3 py-2">
                          <div class="gov-label text-emerald-300/80">Ponto de encontro</div>
                          <div class="text-sm text-slate-200 mt-0.5">{{ r.location || 'A supervisão ainda não indicou o local.' }}</div>
                        </div>
                      }

                      <!-- Hora proposta em alternativa -->
                      @if (r.proposedAt) {
                        <div class="mt-2 rounded-md border border-sky-500/30 bg-sky-500/5 px-3 py-2">
                          <div class="text-xs text-sky-300 font-semibold">
                            {{ r.proposedBy === 'Cidadão' ? 'Propuseste' : 'A supervisão propôs' }} {{ fmtDate(r.proposedAt) }}
                          </div>
                          @if (r.proposalNote) { <p class="text-[11px] text-slate-300 mt-1">{{ r.proposalNote }}</p> }
                          @if (r.proposedBy === 'Supervisão') {
                            <div class="flex gap-1.5 mt-2">
                              <button (click)="data.responderHoraReuniao(r.id, true)" class="btn-gold !py-1 !px-2 text-xs">Aceitar</button>
                              <button (click)="data.responderHoraReuniao(r.id, false)" class="btn-ghost !py-1 !px-2 text-xs">Recusar</button>
                            </div>
                          } @else {
                            <p class="text-[11px] text-slate-500 mt-1">A aguardar resposta da supervisão.</p>
                          }
                        </div>
                      }

                      <div class="flex items-center gap-3 mt-3 flex-wrap">
                        <button (click)="alternarConversaReuniao(r.id)" class="text-[11px] text-slate-400 hover:text-gold-400">
                          {{ conversaReuniao() === r.id ? 'Fechar conversa' : 'Falar com a supervisão' }} ({{ r.messages.length }})
                        </button>
                        @if (r.status !== 'Recusada' && r.status !== 'Concluída' && !r.proposedAt) {
                          <button (click)="abrirProposta(r)" class="text-[11px] text-slate-400 hover:text-gold-400">Pedir outra hora</button>
                        }
                        @if (r.status === 'Pendente') {
                          <button (click)="retirarReuniao(r)" class="text-[11px] text-slate-500 hover:text-red-300">Retirar pedido</button>
                        }
                      </div>

                      @if (conversaReuniao() === r.id) {
                        <div class="mt-2">
                          <app-chat-thread [messages]="r.messages" side="Cidadão" [altura]="280"
                                           (send)="data.mensagemReuniao(r.id, $event.body, $event.imageUrl)"
                                           placeholder="Escreve à supervisão…"
                                           vazio="Ainda não falaram sobre esta reunião." />
                        </div>
                      }

                      <!-- Pedir outra hora -->
                      @if (propostaAberta() === r.id) {
                        <div class="mt-2 rounded-md border border-gold-500/25 bg-gold-500/5 p-3 space-y-2">
                          <div>
                            <label class="gov-label">Nova data e hora</label>
                            <input type="datetime-local" [value]="novaHora()" (input)="novaHora.set($any($event.target).value)" class="field mt-1 !py-1.5 text-sm" />
                          </div>
                          <div>
                            <label class="gov-label">Motivo (opcional)</label>
                            <input [value]="notaHora()" (input)="notaHora.set($any($event.target).value)" class="field mt-1 !py-1.5 text-sm" placeholder="Ex: estou a trabalhar a essa hora" />
                          </div>
                          @if (erroProposta()) { <p class="text-xs text-red-300">{{ erroProposta() }}</p> }
                          <div class="flex gap-2 justify-end">
                            <button (click)="propostaAberta.set(null)" class="btn-ghost !py-1 !px-2 text-xs">Cancelar</button>
                            <button (click)="enviarProposta(r)" class="btn-gold !py-1 !px-2 text-xs">Propor</button>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              } @else if (!formReuniao()) {
                <div class="gov-card p-8 text-center text-sm text-slate-400">Ainda não pediste nenhuma reunião.</div>
              }
            </div>
          }

          <!-- ============ APOIO POLICIAL A EVENTOS ============ -->
          @if (aba() === 'eventos') {
            <div>
              <p class="text-xs text-slate-400 mb-4">
                Pede o código de acesso, dirige-te ao departamento e um agente confirma-to.
                Só com esse código se abre o formulário do evento.
              </p>

              @if (meuEvento(); as e) {
                <div class="gov-card p-4"
                     [class]="e.status === 'Aprovado' ? '!border-emerald-500/30'
                            : e.status === 'Recusado' ? '!border-red-500/30' : ''">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <div class="min-w-0">
                      @if (e.reference) { <span class="chip bg-navy-700 text-gold-400 border border-white/10 font-mono mr-2">{{ e.reference }}</span> }
                      <span class="text-white text-sm font-medium">{{ e.title || 'Pedido de apoio a evento' }}</span>
                    </div>
                    <span class="chip" [class]="eventoCls(e.status)">{{ e.status }}</span>
                  </div>

                  @switch (e.status) {
                    @case ('Código pedido') {
                      <p class="text-sm text-slate-300 mt-3">
                        Dirige-te ao departamento. Assim que um agente te atender e confirmar o pedido,
                        ele dita-te o código — esta página muda sozinha quando isso acontecer.
                      </p>
                    }
                    @case ('Código emitido') {
                      @if (!e.codeUsedAt) {
                        <div class="mt-3 space-y-2">
                          <p class="text-sm text-slate-300">
                            O agente {{ e.codeIssuedBy }} confirmou o teu pedido. Escreve o código que te ditou.
                          </p>
                          <div class="flex gap-2">
                            <input [value]="codigoEvento()" (input)="codigoEvento.set($any($event.target).value)"
                                   (keydown.enter)="desbloquear(e)" inputmode="numeric" maxlength="6"
                                   class="field !py-1.5 text-center font-mono tracking-[0.4em] text-lg flex-1" placeholder="000000" />
                            <button (click)="desbloquear(e)" [disabled]="aDesbloquear() || codigoEvento().trim().length !== 6"
                                    class="btn-gold !py-1.5 text-xs disabled:opacity-40 disabled:cursor-not-allowed">
                              {{ aDesbloquear() ? 'A validar…' : 'Abrir formulário' }}
                            </button>
                          </div>
                          @if (erroEvento()) { <p class="text-xs text-red-300">{{ erroEvento() }}</p> }
                        </div>
                      } @else {
                        <div class="mt-3">
                          <p class="text-sm text-slate-300 mb-2">Formulário desbloqueado. Falta preencher o plano do evento.</p>
                          <button (click)="abrirFormEvento(e)" class="btn-gold !py-1.5 text-xs">Preencher formulário</button>
                        </div>
                      }
                    }
                    @default {
                      <div class="mt-3 grid sm:grid-cols-2 gap-3 text-sm">
                        <div><div class="gov-label">Quando</div><div class="text-slate-200 mt-0.5">{{ fmtDate(e.startsAt) }}</div></div>
                        <div><div class="gov-label">Local</div><div class="text-slate-200 mt-0.5">{{ e.location }}</div></div>
                        <div><div class="gov-label">Tipo</div><div class="text-slate-200 mt-0.5">{{ e.kind }}</div></div>
                        <div><div class="gov-label">Pessoas esperadas</div><div class="text-slate-200 mt-0.5">{{ e.expectedPeople ?? '—' }}</div></div>
                      </div>

                      @if (e.decisionNote) {
                        <p class="text-xs text-slate-300 mt-3 rounded-md border border-white/10 bg-navy-900/60 p-2">
                          <span class="text-slate-500">{{ e.reviewedBy }}:</span> {{ e.decisionNote }}
                        </p>
                      }

                      <div class="flex gap-2 mt-3 flex-wrap">
                        @if (e.status === 'Pendente') {
                          <button (click)="abrirFormEvento(e)" class="btn-ghost !py-1.5 text-xs">Corrigir pedido</button>
                        }
                        @if (e.status === 'Aprovado') {
                          <button (click)="imprimirAutorizacao(e)" class="btn-gold !py-1.5 text-xs">Descarregar autorização</button>
                        }
                      </div>

                      <!-- Conversa com a supervisão -->
                      <div class="mt-4 pt-3 border-t border-white/10">
                        <div class="gov-label mb-2">Conversa com a supervisão</div>
                        <app-chat-thread [messages]="e.messages" side="Cidadão" [altura]="280"
                                         (send)="enviarNoEvento(e.id, $event)"
                                         placeholder="Escreve à supervisão…"
                                         vazio="Ainda não falaram sobre este pedido." />
                      </div>
                    }
                  }
                </div>

                @if (e.status === 'Aprovado' || e.status === 'Recusado') {
                  <button (click)="novoPedidoEvento()" [disabled]="aPedirEvento()" class="btn-ghost !py-1.5 text-xs mt-3">
                    Pedir apoio para outro evento
                  </button>
                }
              } @else {
                <button (click)="novoPedidoEvento()" [disabled]="aPedirEvento()" class="btn-gold">
                  {{ aPedirEvento() ? 'A pedir…' : 'Pedir código de acesso' }}
                </button>
                @if (erroEvento()) { <p class="text-xs text-red-300 mt-2">{{ erroEvento() }}</p> }
              }
            </div>
          }
          }
        </div>
      } @else {
        <!-- ================= NÃO AUTENTICADO ================= -->
        <div class="flex gap-1 border-b border-white/10 mb-6">
          <button (click)="tab.set('login')" class="px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors"
                  [class]="tab() === 'login' ? 'border-gold-500 text-gold-400' : 'border-transparent text-slate-400 hover:text-white'">Iniciar Sessão</button>
          <button (click)="tab.set('registar')" class="px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors"
                  [class]="tab() === 'registar' ? 'border-gold-500 text-gold-400' : 'border-transparent text-slate-400 hover:text-white'">Criar Conta / Validação</button>
        </div>

        @if (auth.isLoggedIn()) {
          <div class="gov-card p-6 mb-6 border-amber-500/30">
            <p class="text-sm text-amber-200">Tens uma sessão de <strong>agente</strong> ativa. Termina essa sessão antes de entrar como cidadão.</p>
          </div>
        }

        <!-- Login de cidadão -->
        @if (tab() === 'login') {
          <div class="gov-card p-6">
            <h3 class="font-display text-xl text-white mb-1">Entrar como Cidadão</h3>
            <p class="text-xs text-slate-400 mb-5">Usa o teu NSS e a password definida no registo. A conta tem de estar validada pelo departamento.</p>
            <form (submit)="doLogin($event)" class="space-y-4">
              <div><label class="gov-label">NSS / Nº Cartão de Cidadão</label><input [value]="lNss()" (input)="lNss.set($any($event.target).value)" class="field mt-1" placeholder="Ex: 10023456" /></div>
              <div><label class="gov-label">Password</label><input type="password" [value]="lPass()" (input)="lPass.set($any($event.target).value)" class="field mt-1" placeholder="••••••••" /></div>
              @if (loginError()) { <div class="chip bg-red-500/15 text-red-300 border border-red-500/30 w-full justify-center py-2">{{ loginError() }}</div> }
              <button type="submit" class="btn-gold w-full justify-center">Entrar</button>
            </form>
          </div>
        }

        <!-- Registo / validação -->
        @if (tab() === 'registar') {
          <div class="gov-card p-6">
            <div class="rounded-lg border border-sky-500/30 bg-sky-500/5 p-4 text-sm text-sky-200 mb-6">
              <strong>Como funciona:</strong> cria a tua conta e dirige-te presencialmente ao Departamento
              para validar a identidade. Um administrador irá aprovar o teu estatuto de <em>Civil Válido</em>.
              Só depois poderás iniciar sessão e abrir queixas.
            </div>
            @if (!validationSent()) {
              <form (submit)="submitValidation($event)" class="space-y-4">
                <div><label class="gov-label">Nome Completo</label><input [value]="vName()" (input)="vName.set($any($event.target).value)" class="field mt-1" placeholder="Ex: Carlos Mendes" required /></div>
                <div><label class="gov-label">NSS / Nº Cartão de Cidadão</label><input [value]="vNss()" (input)="vNss.set($any($event.target).value)" class="field mt-1" placeholder="Ex: 10023456" required /></div>
                <div><label class="gov-label">Password (mín. 4 caracteres)</label><input type="password" [value]="vPass()" (input)="vPass.set($any($event.target).value)" class="field mt-1" placeholder="••••••••" required /></div>
                @if (vError()) { <p class="text-sm text-red-300">{{ vError() }}</p> }
                <button type="submit" class="btn-gold w-full justify-center">Criar Conta / Pedir Validação</button>
              </form>
            } @else {
              <div class="text-center py-8">
                <div class="w-14 h-14 rounded-full bg-amber-500/15 text-amber-300 grid place-items-center mx-auto mb-3">
                  <svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 6v6l4 2"/><circle cx="12" cy="12" r="9"/></svg>
                </div>
                <div class="font-semibold text-white">Conta criada — a aguardar validação</div>
                <p class="text-sm text-slate-400 mt-1">Após aprovação pelo Comando, poderás iniciar sessão no separador "Iniciar Sessão".</p>
                <button (click)="validationSent.set(false); tab.set('login')" class="btn-ghost mt-4">Ir para o login</button>
              </div>
            }
          </div>
        }
      }
    </section>

    <!-- FORMULÁRIO DA QUEIXA (só abre com o código do balcão) -->
    @if (formQueixa(); as q) {
      <app-complaint-form [queixa]="q" [aEnviar]="aSubmeterQueixa()" [erroServidor]="erroForm()"
                          (fechar)="formQueixa.set(null)"
                          (entregar)="entregarQueixa(q, $event)" />
    }

    <!-- FORMULÁRIO DO EVENTO (só abre com o código do balcão) -->
    @if (formEvento(); as f) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto"
           (mousedown)="fecharFormEvento()">
        <div class="gov-card w-full max-w-2xl my-8" (mousedown)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div>
              <h3 class="font-display text-lg text-white">Pedido de apoio policial</h3>
              <p class="text-[11px] text-slate-500">Código validado ao balcão · {{ f.emissor }}</p>
            </div>
            <button (click)="fecharFormEvento()" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
          </div>

          <div class="p-6 space-y-4">
            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="gov-label">Nome do evento</label>
                <input [value]="f.title" (input)="f.title = $any($event.target).value" class="field mt-1"
                       placeholder="Ex: Festa de aniversário no Vespucci" />
              </div>
              <div>
                <label class="gov-label">Tipo</label>
                <select [value]="f.kind" (change)="f.kind = $any($event.target).value" class="field mt-1">
                  @for (k of tiposEvento; track k) { <option [value]="k">{{ k }}</option> }
                </select>
              </div>
            </div>

            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="gov-label">Início</label>
                <input type="datetime-local" [value]="f.startsAt" (input)="f.startsAt = $any($event.target).value" class="field mt-1" />
              </div>
              <div>
                <label class="gov-label">Fim (opcional)</label>
                <input type="datetime-local" [value]="f.endsAt" (input)="f.endsAt = $any($event.target).value" class="field mt-1" />
              </div>
            </div>

            <div>
              <label class="gov-label">Local</label>
              <input [value]="f.location" (input)="f.location = $any($event.target).value" class="field mt-1"
                     placeholder="Morada ou ponto conhecido da cidade" />
            </div>

            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="gov-label">Pessoas esperadas</label>
                <input type="number" min="0" [value]="f.expectedPeople" (input)="f.expectedPeople = $any($event.target).value" class="field mt-1" placeholder="Ex: 80" />
              </div>
              <div>
                <label class="gov-label">Contacto</label>
                <input [value]="f.contact" (input)="f.contact = $any($event.target).value" class="field mt-1" placeholder="Telemóvel para o dia" />
              </div>
            </div>

            <div>
              <label class="gov-label">Plano do evento</label>
              <textarea [value]="f.plan" (input)="f.plan = $any($event.target).value" rows="6" class="field mt-1"
                        placeholder="Programa, horários, entradas e saídas, segurança privada, venda de bebidas, estacionamento…"></textarea>
            </div>

            <div>
              <label class="gov-label">Apoio que precisas</label>
              <textarea [value]="f.needs" (input)="f.needs = $any($event.target).value" rows="3" class="field mt-1"
                        placeholder="Ex: dois agentes à entrada e corte de trânsito na rua lateral."></textarea>
            </div>

            <!-- Fotos: plantas, cartazes, o espaço -->
            <div>
              <label class="gov-label">Fotografias <span class="text-slate-500">(planta do espaço, cartaz… até 6)</span></label>
              <div class="flex flex-wrap gap-2 mt-2">
                @for (foto of f.photos; track $index) {
                  <div class="relative">
                    <img [src]="foto" alt="" class="w-24 h-20 object-cover rounded-lg border border-white/10" />
                    <button (click)="removerFoto($index)"
                            class="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-navy-800 border border-white/20 text-slate-300 hover:text-red-300 text-xs leading-none">&times;</button>
                  </div>
                }
                @if (f.photos.length < 6) {
                  <label class="w-24 h-20 rounded-lg border border-dashed border-white/20 grid place-items-center cursor-pointer hover:border-gold-500/50 text-slate-500 hover:text-gold-400">
                    <span class="text-2xl leading-none">+</span>
                    <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="anexarFoto($event)" />
                  </label>
                }
              </div>
            </div>

            @if (erroEvento()) { <p class="text-sm text-red-300">{{ erroEvento() }}</p> }
          </div>

          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="fecharFormEvento()" class="btn-ghost">Cancelar</button>
            <button (click)="submeterEvento()" [disabled]="aSubmeterEvento()" class="btn-gold">
              {{ aSubmeterEvento() ? 'A enviar…' : 'Enviar à supervisão' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- O MEU PERFIL -->
    @if (perfil(); as p) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="perfil.set(null)">
        <div class="gov-card w-full max-w-md my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">O meu perfil</h3>
            <button (click)="perfil.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div class="flex items-center gap-4">
              @if (p.photoUrl) {
                <img [src]="p.photoUrl" alt="" class="w-20 h-20 rounded-full object-cover border border-white/10" />
              } @else {
                <div class="w-20 h-20 rounded-full bg-navy-800 border border-white/10 grid place-items-center text-slate-500 font-bold">{{ iniciais() }}</div>
              }
              <div class="flex-1">
                <label class="gov-label">Fotografia</label>
                <div class="flex flex-wrap gap-2 mt-1">
                  <label class="btn-ghost !py-1.5 text-xs cursor-pointer">
                    {{ p.photoUrl ? 'Trocar' : 'Carregar foto' }}
                    <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="escolherFoto($event)" />
                  </label>
                  @if (p.photoUrl) {
                    <button (click)="p.photoUrl = undefined" class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300">Remover</button>
                  }
                </div>
              </div>
            </div>

            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="gov-label">Nome</label>
                <input [value]="me()?.fullName" disabled class="field mt-1 opacity-60" />
              </div>
              <div>
                <label class="gov-label">NSS</label>
                <input [value]="me()?.nss" disabled class="field mt-1 opacity-60 font-mono" />
              </div>
            </div>
            <p class="text-[11px] text-slate-500 -mt-1">O nome e o NSS identificam-te perante o departamento e mudam-se no balcão.</p>

            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="gov-label">Data de nascimento</label>
                <input type="date" [value]="p.birthDate ?? ''" (input)="p.birthDate = $any($event.target).value" class="field mt-1" />
              </div>
              <div>
                <label class="gov-label">Telemóvel</label>
                <input [value]="p.phone ?? ''" (input)="p.phone = $any($event.target).value" class="field mt-1" placeholder="Ex: 912 345 678" />
              </div>
            </div>
            @if (perfilErro()) { <p class="text-sm text-red-300">{{ perfilErro() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="perfil.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="guardarPerfil()" class="btn-gold">Guardar</button>
          </div>
        </div>
      </div>
    }

    <!-- REGISTAR VEÍCULO -->
    @if (veiculo(); as v) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="veiculo.set(null)">
        <div class="gov-card w-full max-w-md my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">Registar veículo</h3>
            <button (click)="veiculo.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div>
              <label class="gov-label">Tipo</label>
              <div class="flex gap-2 mt-1">
                @for (k of tiposVeiculo; track k) {
                  <button type="button" (click)="escolherTipo(v, k)" class="chip cursor-pointer flex-1 justify-center"
                          [class]="v.kind === k ? 'bg-gold-500 text-navy-950 border border-gold-500' : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">{{ k }}</button>
                }
              </div>
            </div>

            @if (v.kind === 'Motociclo') {
              <label class="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2.5 cursor-pointer text-sm text-slate-200">
                <input type="checkbox" [checked]="v.noPlate" (change)="v.noPlate = $any($event.target).checked" class="accent-gold-500 w-4 h-4" />
                Motociclo sem chapa de matrícula
              </label>
            }

            @if (!v.noPlate) {
              <div>
                <label class="gov-label">Matrícula</label>
                <input [value]="v.plate" (input)="v.plate = $any($event.target).value" class="field mt-1 font-mono" placeholder="Ex: 12-AB-34" />
              </div>
            } @else {
              <p class="text-[11px] text-amber-300">Sem chapa, o veículo fica identificado pelo modelo e por ti.</p>
            }

            <div class="grid sm:grid-cols-2 gap-3">
              <div><label class="gov-label">Marca</label><input [value]="v.make" (input)="v.make = $any($event.target).value" class="field mt-1" placeholder="Ex: Declasse" /></div>
              <div><label class="gov-label">Modelo</label><input [value]="v.model" (input)="v.model = $any($event.target).value" class="field mt-1" placeholder="Ex: Merit" /></div>
            </div>
            <div><label class="gov-label">Cor</label><input [value]="v.color" (input)="v.color = $any($event.target).value" class="field mt-1" placeholder="Ex: Azul" /></div>
            @if (veiculoErro()) { <p class="text-sm text-red-300">{{ veiculoErro() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="veiculo.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="guardarVeiculo()" class="btn-gold">Registar</button>
          </div>
        </div>
      </div>
    }
  `
})
export class CivilianComponent {
  private readonly sanitizer = inject(DomSanitizer);
  readonly data = inject(DataService);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  readonly auth = inject(AuthService);

  readonly tab = signal<'login' | 'registar'>('login');
  readonly me = this.auth.civilianUser;

  constructor() {
    // Garante que os dados do cidadão (queixas, apreensões, candidaturas) estão frescos ao abrir o portal.
    if (this.auth.isCivilianLoggedIn()) this.data.reloadProtected();
  }

  // registo/validação
  readonly vName = signal('');
  readonly vNss = signal('');
  readonly vPass = signal('');
  readonly vError = signal('');
  readonly validationSent = signal(false);

  // login
  readonly lNss = signal('');
  readonly lPass = signal('');
  readonly loginError = signal('');

  // mudança de password obrigatória
  readonly np0 = signal('');
  readonly np1 = signal('');
  readonly np2 = signal('');
  readonly passErr = signal('');
  doChangePass(e: Event): void {
    e.preventDefault();
    // No primeiro acesso a password atual não é pedida.
    const primeiroAcesso = this.auth.civilianNeedsPasswordChange();
    if (!primeiroAcesso && !this.np0()) { this.passErr.set('Indica a tua password atual.'); return; }
    if (this.np1().length < 8) { this.passErr.set('Mínimo 8 caracteres.'); return; }
    if (this.np1() !== this.np2()) { this.passErr.set('As passwords não coincidem.'); return; }
    if (!primeiroAcesso && this.np1() === this.np0()) { this.passErr.set('A nova password tem de ser diferente da atual.'); return; }
    this.auth.changeCivilianPassword(this.np0(), this.np1()).subscribe((r) => {
      if (r.ok) { this.passErr.set(''); this.np0.set(''); this.np1.set(''); this.np2.set(''); }
      else this.passErr.set(r.error ?? 'Erro ao mudar a password.');
    });
  }

  // marcações
  readonly bookingFor = signal<string | null>(null);
  readonly bookDate = signal<string>('');

  readonly myVehicles = computed(() => {
    const nss = this.me()?.nss;
    return nss ? this.data.impounds().filter((v) => v.ownerNss === nss) : [];
  });
  readonly myComplaints = computed(() => {
    const civ = this.me();
    if (!civ) return [];
    return this.data.complaints().filter((c) => c.civilianId === civ.id || c.nss === civ.nss);
  });
  readonly myApplications = computed(() => {
    const civ = this.me();
    return civ ? this.data.applications().filter((a) => a.civilianId === civ.id || a.nss === civ.nss) : [];
  });

  submitValidation(e: Event): void {
    e.preventDefault();
    const name = this.vName().trim(), nss = this.vNss().trim(), pass = this.vPass();
    if (!name || !nss || pass.length < 4) { this.vError.set('Preenche o nome, NSS e uma password (mín. 4 caracteres).'); return; }
    if (this.data.findCivilianByNss(nss)) { this.vError.set('Já existe um pedido/registo com este NSS.'); return; }
    this.data.addCivilian({ fullName: name, nss, password: pass });
    this.vError.set('');
    this.validationSent.set(true);
    this.vName.set(''); this.vNss.set(''); this.vPass.set('');
  }

  doLogin(e: Event): void {
    e.preventDefault();
    this.auth.loginCivilian(this.lNss(), this.lPass()).subscribe((res) => {
      if (res.ok) { this.loginError.set(''); this.lPass.set(''); }
      else this.loginError.set(res.error ?? 'Erro ao autenticar.');
    });
  }

  // ---- Perfil do cidadão ----
  readonly perfil = signal<{ birthDate?: string; phone?: string; photoUrl?: string } | null>(null);
  readonly perfilErro = signal('');

  iniciais(): string {
    const n = this.me()?.fullName ?? '';
    return n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || '?';
  }

  abrirPerfil(): void {
    const c = this.me();
    this.perfilErro.set('');
    this.perfil.set({ birthDate: c?.birthDate, phone: c?.phone, photoUrl: c?.photoUrl });
  }

  /** A foto é reduzida no browser — vai embutida com a ficha. */
  escolherFoto(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    (e.target as HTMLInputElement).value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { this.perfilErro.set('Imagem inválida (.png/.jpg/.webp).'); return; }
    if (file.size > 8 * 1024 * 1024) { this.perfilErro.set('Imagem demasiado grande (máx. 8 MB).'); return; }

    const leitor = new FileReader();
    leitor.onload = () => {
      const img = new Image();
      img.onload = () => {
        const lado = 512;
        const escala = Math.min(1, lado / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const p = this.perfil();
        if (p) this.perfil.set({ ...p, photoUrl: canvas.toDataURL('image/jpeg', 0.85) });
        this.perfilErro.set('');
      };
      img.src = String(leitor.result);
    };
    leitor.readAsDataURL(file);
  }

  guardarPerfil(): void {
    const p = this.perfil();
    if (!p) return;
    this.data.updateMyCivilianProfile({
      birthDate: p.birthDate || undefined,
      phone: (p.phone ?? '').trim() || undefined,
      photoUrl: p.photoUrl,
    }).subscribe({
      // A sessão guarda a ficha: sem a atualizar, a foto nova só aparecia ao
      // voltar a entrar.
      next: (civil) => { this.auth.refreshCivilian(civil); this.perfil.set(null); },
      error: () => this.perfilErro.set('Falha ao guardar a ficha.'),
    });
  }

  // ---- Os meus veículos ----
  readonly tiposVeiculo: CivilianVehicleKind[] = ['Carro', 'Motociclo'];
  readonly veiculo = signal<{ kind: CivilianVehicleKind; noPlate: boolean; plate: string; make: string; model: string; color: string } | null>(null);
  readonly veiculoErro = signal('');

  readonly meusVeiculos = computed(() => {
    const eu = this.me();
    return eu ? this.data.civilianVehicles().filter((v) => v.ownerId === eu.id) : [];
  });

  abrirVeiculo(): void {
    this.veiculoErro.set('');
    this.veiculo.set({ kind: 'Carro', noPlate: false, plate: '', make: '', model: '', color: '' });
  }

  /** Só um motociclo pode andar sem chapa: ao voltar a carro, a marca cai. */
  escolherTipo(v: { kind: CivilianVehicleKind; noPlate: boolean }, k: CivilianVehicleKind): void {
    v.kind = k;
    if (k !== 'Motociclo') v.noPlate = false;
  }

  guardarVeiculo(): void {
    const v = this.veiculo();
    if (!v) return;
    if (!v.noPlate && !v.plate.trim()) { this.veiculoErro.set('Indica a matrícula.'); return; }
    if (!v.model.trim()) { this.veiculoErro.set('Indica o modelo.'); return; }

    this.data.registerMyVehicle({
      kind: v.kind, noPlate: v.noPlate,
      plate: v.noPlate ? undefined : v.plate.trim().toUpperCase(),
      make: v.make.trim() || undefined, model: v.model.trim(), color: v.color.trim() || undefined,
    }).subscribe({
      next: () => this.veiculo.set(null),
      error: () => this.veiculoErro.set('Falha ao registar o veículo (matrícula já usada?).'),
    });
  }

  // ---- Conversa da queixa ----
  readonly queixaAberta = signal<string | null>(null);
  private sondaQueixa?: ReturnType<typeof setInterval>;

  // ---- Queixa: código do balcão e formulário --------------------------
  /** O pedido em curso: ainda sem queixa escrita. */
  readonly pedidoAberto = computed(() =>
    this.myComplaints().find((c) => !COMPLAINT_OPEN_STATES.includes(c.status)) ?? null);

  /** As queixas já entregues, que é o que o cidadão acompanha. */
  readonly queixasEntregues = computed(() =>
    this.myComplaints().filter((c) => COMPLAINT_OPEN_STATES.includes(c.status)));

  /** O que o pedido de queixa está à espera, se estiver. */
  private readonly queixaPorTratar = computed(() => {
    const q = this.pedidoAberto();
    if (!q) return undefined;

    return q.status === 'Código pedido' ? 'À espera do balcão'
      : q.codeUsedAt ? 'Por escrever' : 'Código pronto';
  });

  readonly codigoQueixa = signal('');
  readonly erroQueixa = signal('');
  readonly erroForm = signal('');
  readonly aPedirQueixa = signal(false);
  readonly aDesbloquearQueixa = signal(false);
  readonly aSubmeterQueixa = signal(false);
  readonly formQueixa = signal<Complaint | null>(null);

  pedirCodigoQueixa(): void {
    this.aPedirQueixa.set(true);
    this.erroQueixa.set('');
    this.data.pedirCodigoQueixa().subscribe({
      next: () => this.aPedirQueixa.set(false),
      error: (e) => {
        this.aPedirQueixa.set(false);
        this.erroQueixa.set(e?.error?.message ?? 'Não foi possível registar o pedido.');
      }
    });
  }

  desbloquearQueixa(q: Complaint): void {
    const codigo = this.codigoQueixa().trim();
    if (codigo.length !== 6) { this.erroQueixa.set('O código tem seis dígitos.'); return; }

    this.aDesbloquearQueixa.set(true);
    this.erroQueixa.set('');
    this.data.desbloquearQueixa(q.id, codigo).subscribe({
      next: (nova) => {
        this.aDesbloquearQueixa.set(false);
        this.codigoQueixa.set('');
        this.abrirFormQueixa(nova);
      },
      error: (err) => {
        this.aDesbloquearQueixa.set(false);
        this.erroQueixa.set(err?.error?.message ?? 'Não foi possível validar o código.');
      }
    });
  }

  abrirFormQueixa(q: Complaint): void {
    this.erroForm.set('');
    this.formQueixa.set(q);
  }

  entregarQueixa(q: Complaint, dados: { subject: string; category: string; description: string }): void {
    this.aSubmeterQueixa.set(true);
    this.erroForm.set('');
    this.data.submeterQueixa(q.id, dados).subscribe({
      next: () => { this.aSubmeterQueixa.set(false); this.formQueixa.set(null); },
      error: (e) => {
        this.aSubmeterQueixa.set(false);
        this.erroForm.set(e?.error?.message ?? 'Não foi possível entregar a queixa.');
      }
    });
  }

  /**
   * A descrição da queixa é HTML.
   *
   * Foi escrita pelo próprio cidadão e o servidor já lhe tirou tudo o que não
   * fosse formatação — o que chega aqui é negrito, itálico e listas.
   */
  textoSeguro(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  alternarQueixa(id: string): void {
    const aberta = this.queixaAberta() === id;
    clearInterval(this.sondaQueixa);
    this.sondaQueixa = undefined;
    this.queixaAberta.set(aberta ? null : id);
    if (!aberta) this.sondaQueixa = setInterval(() => this.data.refreshComplaint(id), 10000);
  }

  enviarNaQueixa(id: string, msg: { body?: string; imageUrl?: string }): void {
    this.data.messageComplaint(id, msg.body, msg.imageUrl);
  }

  // ---- Conversa com o agente da marcação ----
  // ---- Validação presencial por código ---------------------------------
  readonly minutosCodigo = 5;
  readonly codigo = signal<string | null>(null);
  readonly codigoErro = signal('');
  readonly aGerar = signal(false);
  readonly segundos = signal(0);
  private expiraEm?: ReturnType<typeof setInterval>;
  private sondaEstado?: ReturnType<typeof setInterval>;

  readonly validado = computed(() => this.me()?.status === 'Válido');

  /** Tempo que resta ao código, em mm:ss. */
  readonly relogio = computed(() => {
    const s = Math.max(0, this.segundos());
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });

  gerarCodigo(): void {
    this.aGerar.set(true);
    this.codigoErro.set('');
    this.api.emitirCodigoValidacao().subscribe({
      next: (r) => {
        this.aGerar.set(false);
        this.codigo.set(r.code);
        this.contar(new Date(r.expiresAt).getTime());
        this.acompanharValidacao();
      },
      error: (e) => {
        this.aGerar.set(false);
        this.codigoErro.set(e?.error?.message ?? 'Não foi possível gerar o código.');
      }
    });
  }

  private contar(fim: number): void {
    clearInterval(this.expiraEm);
    const passo = () => this.segundos.set(Math.max(0, Math.round((fim - Date.now()) / 1000)));
    passo();
    this.expiraEm = setInterval(passo, 1000);
  }

  /**
   * Enquanto o código está de pé, pergunta pelo estado da conta.
   *
   * É assim que o cidadão vê a validação acontecer sem tocar em nada: o
   * agente insere o código no balcão e o portal dele abre-se sozinho.
   */
  private acompanharValidacao(): void {
    clearInterval(this.sondaEstado);
    this.sondaEstado = setInterval(() => {
      this.api.estadoValidacao().subscribe({
        next: (r) => {
          if (r.status === 'Válido') {
            this.auth.refreshCivilian(r.civilian);
            this.pararEspera();
            this.data.reloadProtected();
            this.toast.success('A tua conta foi validada.');
          }
        },
        error: () => { /* tenta outra vez à próxima */ }
      });
    }, 3000);
  }

  private pararEspera(): void {
    clearInterval(this.sondaEstado);
    clearInterval(this.expiraEm);
    this.sondaEstado = undefined;
    this.expiraEm = undefined;
    this.codigo.set(null);
  }

  /** Assunto aberto; 'inicio' é o painel de entrada. */
  readonly aba = signal<AbaCidadao>('inicio');

  /**
   * Os assuntos da conta.
   *
   * Coação e candidatura só entram a quem as tem — um cidadão sem medidas não
   * precisa de ver a palavra "coação" no painel dele.
   */
  readonly opcoes = computed<OpcaoCidadao[]>(() => {
    const l: OpcaoCidadao[] = [
      {
        id: 'apreensoes', label: 'Apreensões', tint: 'bg-amber-500/15 text-amber-300',
        desc: 'Viaturas apreendidas, prazos e marcação de levantamento.',
        contador: this.myVehicles().length,
        aviso: this.apreensoesProntas() ? 'Pronto para levantar' : undefined,
      },
      {
        id: 'veiculos', label: 'Os meus veículos', tint: 'bg-sky-500/15 text-sky-300',
        desc: 'Regista os teus carros e motociclos no departamento.',
        contador: this.meusVeiculos().length,
      },
      {
        id: 'queixas', label: 'Queixas', tint: 'bg-red-500/15 text-red-300',
        desc: 'Apresenta queixa e fala com o departamento sobre as que já entregaste.',
        contador: this.queixasEntregues().length,
        aviso: this.queixaPorTratar(),
      },
    ];

    if (this.minhasMedidas().length) {
      l.push({
        id: 'coacao', label: 'Medidas de coação', tint: 'bg-purple-500/15 text-purple-300',
        desc: 'Calendário das apresentações e prazo que falta cumprir.',
        contador: this.medidasAtivas().length,
      });
    }

    l.push({
      id: 'reunioes', label: 'Reuniões', tint: 'bg-emerald-500/15 text-emerald-300',
      desc: 'Pede uma reunião com a supervisão e combina a hora.',
      contador: this.minhasReunioes().length,
      aviso: this.reuniaoPorResponder() ? 'Hora proposta' : undefined,
    });

    l.push({
      id: 'eventos', label: 'Apoio a eventos', tint: 'bg-gold-500/15 text-gold-400',
      desc: 'Pede apoio policial a uma festa ou evento.',
      contador: this.meuEvento() ? 1 : 0,
      aviso: this.eventoPorTratar(),
    });

    if (this.myApplications().length) {
      l.push({
        id: 'candidatura', label: 'Candidatura', tint: 'bg-indigo-500/15 text-indigo-300',
        desc: 'O estado da tua candidatura ao departamento.',
        contador: this.myApplications().length,
      });
    }

    return l;
  });

  /** O motivo da última decisão, quando existe. */
  ultimaNota(a: { status: string; events?: { status?: string; note?: string; kind?: string; revertedAt?: string }[] }): string {
    // Só interessa o que foi dito na decisão em que a candidatura está: o
    // "Candidatura submetida" do primeiro passo não acrescenta nada a quem lê.
    const doEstado = (a.events ?? []).filter((e) => e.note && e.status === a.status && e.kind !== 'anulacao' && !e.revertedAt);
    return doEstado.length ? doEstado[doEstado.length - 1].note ?? '' : '';
  }

  // ---- Conversa da candidatura ------------------------------------------
  readonly conversaCandidatura = signal<string | null>(null);
  private sondaCandidatura?: ReturnType<typeof setInterval>;

  /** Com a conversa aberta, o portal relê a candidatura de tempos a tempos. */
  alternarConversaCandidatura(id: string): void {
    const aberta = this.conversaCandidatura() === id;
    clearInterval(this.sondaCandidatura);
    this.sondaCandidatura = undefined;
    this.conversaCandidatura.set(aberta ? null : id);
    if (!aberta) this.sondaCandidatura = setInterval(() => this.data.refreshCandidaturas(), 10000);
  }

  /** O que o estado da candidatura quer dizer, em português de quem lê. */
  explicaEstado(status: string): string {
    switch (status) {
      case 'Nova': return 'Recebida. O departamento vai analisá-la em breve.';
      case 'Em Análise': return 'Em análise pelo comando.';
      case 'Entrevista': return 'Aceite para entrevista — vais ser contactado.';
      case 'Recrutamento': return 'Aprovado para recrutamento. Falta a decisão final.';
      case 'Exame': return 'Aprovado para exame. Falta a decisão final.';
      case 'Aprovada': return 'Aprovada. Bem-vindo ao departamento.';
      case 'Recusada': return 'Recusada. O motivo está abaixo.';
      case 'Reprovada': return 'Reprovada nesta fase. O motivo está abaixo.';
      default: return '';
    }
  }

  appCls(s: string): string {
    return s === 'Aprovada' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusada' || s === 'Reprovada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : s === 'Entrevista' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : s === 'Recrutamento' ? 'bg-gold-500/15 text-gold-300 border border-gold-500/30'
      : s === 'Exame' ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
      : s === 'Nova' ? 'bg-navy-700 text-slate-200 border border-white/15'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  /** Título e explicação da secção aberta — vêm do próprio painel. */
  readonly tituloAba = computed(() => this.opcoes().find((o) => o.id === this.aba())?.label ?? '');
  readonly descAba = computed(() => this.opcoes().find((o) => o.id === this.aba())?.desc ?? '');

  /** Alguma viatura já cumpriu o prazo e está à espera de levantamento. */
  private readonly apreensoesProntas = computed(() =>
    this.myVehicles().some((v) => new Date(v.releaseAt).getTime() <= Date.now()));

  /** A supervisão propôs uma hora e está à espera de resposta. */
  private readonly reuniaoPorResponder = computed(() =>
    this.minhasReunioes().some((r) => r.proposedAt && r.proposedBy === 'Supervisão'));

  /** O que o pedido de evento está à espera, se estiver. */
  private readonly eventoPorTratar = computed(() => {
    const e = this.meuEvento();
    if (!e) return undefined;
    if (e.status === 'Código emitido' && !e.codeUsedAt) return 'Código pronto';
    if (e.status === 'Código emitido') return 'Falta preencher';
    return undefined;
  });

  /**
   * Trocar de aba.
   *
   * Reuniões e eventos esperam por decisões do departamento, por isso enquanto
   * essas abas estão abertas o portal vai perguntando — a página muda sozinha
   * quando a supervisão responde.
   */
  abrirAba(id: AbaCidadao): void {
    this.aba.set(id);
    clearInterval(this.sondaAba);
    this.sondaAba = undefined;

    if (id === 'reunioes') {
      this.sondaAba = setInterval(() => this.data.refreshReunioes(), 8000);
    } else if (id === 'eventos') {
      this.sondaAba = setInterval(() => this.data.refreshEventos(), 8000);
    } else if (id === 'queixas') {
      this.sondaAba = setInterval(() => this.data.refreshQueixas(), 8000);
    }
  }
  private sondaAba?: ReturnType<typeof setInterval>;

  // ---- Medidas de coação ------------------------------------------------
  /** As medidas do cidadão em sessão, as mais recentes primeiro. */
  readonly minhasMedidas = computed(() => {
    const eu = this.me();
    if (!eu) return [];
    return this.data.coercionMeasures().filter((m) => m.civilianId === eu.id || m.nss === eu.nss);
  });
  readonly medidasAtivas = computed(() => this.minhasMedidas().filter((m) => m.status === 'Ativa'));

  /** Dias que faltam até ao fim da medida — zero no próprio dia. */
  diasQueFaltam(m: CoercionMeasure): number {
    const fim = new Date(m.endDate + 'T23:59:59').getTime();
    return Math.max(0, Math.ceil((fim - Date.now()) / 86400000));
  }

  faltamTexto(m: CoercionMeasure): string {
    const d = this.diasQueFaltam(m);
    if (d === 0) return 'Último dia';
    return d === 1 ? 'Falta 1 dia' : `Faltam ${d} dias`;
  }

  /** Quanto da medida já passou, para a barra de progresso. */
  progresso(m: CoercionMeasure): number {
    const inicio = new Date(m.startDate + 'T00:00:00').getTime();
    const fim = new Date(m.endDate + 'T23:59:59').getTime();
    if (fim <= inicio) return 100;
    return Math.min(100, Math.max(0, ((Date.now() - inicio) / (fim - inicio)) * 100));
  }

  coacaoCls(s: string): string {
    return s === 'Ativa' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : s === 'Concluída' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-navy-700 text-slate-300 border border-white/10';
  }

  // ---- Reuniões com a supervisão ---------------------------------------
  readonly minhasReunioes = computed(() => {
    const eu = this.me();
    return eu ? this.data.civilianMeetings().filter((r) => r.civilianId === eu.id) : [];
  });
  readonly formReuniao = signal<{ subject: string; reason: string; preferredAt: string; location: string } | null>(null);
  readonly erroReuniao = signal('');
  readonly aEnviarReuniao = signal(false);

  abrirFormReuniao(): void {
    this.erroReuniao.set('');
    this.formReuniao.set({ subject: '', reason: '', preferredAt: '', location: '' });
  }

  enviarReuniao(): void {
    const f = this.formReuniao();
    if (!f) return;
    if (!f.subject.trim()) { this.erroReuniao.set('Escreve o assunto da reunião.'); return; }
    if (!f.preferredAt) { this.erroReuniao.set('Escolhe a data e a hora.'); return; }

    this.aEnviarReuniao.set(true);
    this.data.pedirReuniao({
      subject: f.subject.trim(),
      reason: f.reason.trim() || undefined,
      preferredAt: f.preferredAt,
      location: f.location.trim() || undefined,
    }).subscribe({
      next: () => { this.aEnviarReuniao.set(false); this.formReuniao.set(null); },
      error: (e) => {
        this.aEnviarReuniao.set(false);
        this.erroReuniao.set(e?.error?.message ?? 'Não foi possível enviar o pedido.');
      }
    });
  }

  /** Conversa aberta numa reunião. */
  readonly conversaReuniao = signal<string | null>(null);
  alternarConversaReuniao(id: string): void {
    this.conversaReuniao.set(this.conversaReuniao() === id ? null : id);
  }

  // ---- Pedir outra hora -------------------------------------------------
  readonly propostaAberta = signal<string | null>(null);
  readonly novaHora = signal('');
  readonly notaHora = signal('');
  readonly erroProposta = signal('');

  abrirProposta(r: CivilianMeeting): void {
    this.erroProposta.set('');
    this.novaHora.set('');
    this.notaHora.set('');
    this.propostaAberta.set(r.id);
  }

  enviarProposta(r: CivilianMeeting): void {
    if (!this.novaHora()) { this.erroProposta.set('Escolhe a data e a hora.'); return; }
    this.data.proporHoraReuniao(r.id, this.novaHora(), this.notaHora().trim() || undefined).subscribe({
      next: () => this.propostaAberta.set(null),
      error: (e) => this.erroProposta.set(e?.error?.message ?? 'Não foi possível propor esta hora.')
    });
  }

  retirarReuniao(r: CivilianMeeting): void {
    if (confirm('Retirar este pedido de reunião?')) this.data.apagarReuniao(r.id);
  }

  nomesPresencas(r: CivilianMeeting): string {
    return r.attendees.map((a) => `${a.rank} ${a.name}`).join(', ');
  }

  reuniaoCls(s: string): string {
    return s === 'Confirmada' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : s === 'Concluída' ? 'bg-navy-700 text-slate-300 border border-white/10'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  // ---- Apoio policial a eventos ----------------------------------------
  readonly tiposEvento = EVENT_KINDS;

  /** O pedido em curso — só se trata de um de cada vez. */
  readonly meuEvento = computed(() => {
    const eu = this.me();
    if (!eu) return null;
    return this.data.eventRequests().filter((e) => e.civilianId === eu.id)[0] ?? null;
  });

  readonly codigoEvento = signal('');
  readonly erroEvento = signal('');
  readonly aPedirEvento = signal(false);
  readonly aDesbloquear = signal(false);
  readonly aSubmeterEvento = signal(false);
  readonly formEvento = signal<{
    id: string; emissor: string; title: string; kind: string; startsAt: string; endsAt: string;
    location: string; expectedPeople: string; contact: string; plan: string; needs: string; photos: string[];
  } | null>(null);

  novoPedidoEvento(): void {
    this.aPedirEvento.set(true);
    this.erroEvento.set('');
    this.data.pedirCodigoEvento().subscribe({
      next: () => this.aPedirEvento.set(false),
      error: (e) => {
        this.aPedirEvento.set(false);
        this.erroEvento.set(e?.error?.message ?? 'Não foi possível registar o pedido.');
      }
    });
  }

  desbloquear(e: EventRequest): void {
    const codigo = this.codigoEvento().trim();
    if (codigo.length !== 6) { this.erroEvento.set('O código tem seis dígitos.'); return; }

    this.aDesbloquear.set(true);
    this.erroEvento.set('');
    this.data.desbloquearEvento(e.id, codigo).subscribe({
      next: (novo) => {
        this.aDesbloquear.set(false);
        this.codigoEvento.set('');
        this.abrirFormEvento(novo);
      },
      error: (err) => {
        this.aDesbloquear.set(false);
        this.erroEvento.set(err?.error?.message ?? 'Não foi possível validar o código.');
      }
    });
  }

  abrirFormEvento(e: EventRequest): void {
    this.erroEvento.set('');
    this.formEvento.set({
      id: e.id,
      emissor: e.codeIssuedBy ?? 'Departamento',
      title: e.title ?? '',
      kind: e.kind ?? this.tiposEvento[0],
      startsAt: this.paraInput(e.startsAt),
      endsAt: this.paraInput(e.endsAt),
      location: e.location ?? '',
      expectedPeople: e.expectedPeople != null ? String(e.expectedPeople) : '',
      contact: e.contact ?? '',
      plan: e.plan ?? '',
      needs: e.needs ?? '',
      photos: [...(e.photos ?? [])],
    });
  }

  fecharFormEvento(): void {
    this.formEvento.set(null);
    this.erroEvento.set('');
  }

  /** Data ISO para o formato que o input datetime-local aceita. */
  private paraInput(iso?: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  anexarFoto(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0];
    (ev.target as HTMLInputElement).value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { this.erroEvento.set('Imagem inválida (.png/.jpg/.webp).'); return; }
    if (file.size > 8 * 1024 * 1024) { this.erroEvento.set('Imagem demasiado grande (máx. 8 MB).'); return; }

    const leitor = new FileReader();
    leitor.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Reduzida antes de seguir: as fotos viajam embutidas no pedido.
        const lado = 1024;
        const escala = Math.min(1, lado / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const f = this.formEvento();
        if (f) this.formEvento.set({ ...f, photos: [...f.photos, canvas.toDataURL('image/jpeg', 0.8)] });
        this.erroEvento.set('');
      };
      img.src = String(leitor.result);
    };
    leitor.readAsDataURL(file);
  }

  removerFoto(i: number): void {
    const f = this.formEvento();
    if (f) this.formEvento.set({ ...f, photos: f.photos.filter((_, x) => x !== i) });
  }

  submeterEvento(): void {
    const f = this.formEvento();
    if (!f) return;
    if (!f.title.trim()) { this.erroEvento.set('Dá um nome ao evento.'); return; }
    if (!f.startsAt) { this.erroEvento.set('Indica quando começa.'); return; }
    if (!f.location.trim()) { this.erroEvento.set('Indica o local.'); return; }
    if (!f.plan.trim()) { this.erroEvento.set('Descreve o plano do evento.'); return; }

    this.aSubmeterEvento.set(true);
    this.erroEvento.set('');
    this.data.submeterEvento(f.id, {
      title: f.title.trim(),
      kind: f.kind,
      startsAt: f.startsAt,
      endsAt: f.endsAt || undefined,
      location: f.location.trim(),
      expectedPeople: f.expectedPeople ? Number(f.expectedPeople) : undefined,
      contact: f.contact.trim() || undefined,
      plan: f.plan.trim(),
      needs: f.needs.trim() || undefined,
      photos: f.photos,
    }).subscribe({
      next: () => { this.aSubmeterEvento.set(false); this.formEvento.set(null); },
      error: (e) => {
        this.aSubmeterEvento.set(false);
        this.erroEvento.set(e?.error?.message ?? 'Não foi possível enviar o pedido.');
      }
    });
  }

  enviarNoEvento(id: string, m: { body?: string; imageUrl?: string }): void {
    this.data.mensagemEvento(id, m.body, m.imageUrl);
  }

  imprimirAutorizacao(e: EventRequest): void {
    imprimirAutorizacaoEvento(e);
  }

  eventoCls(s: string): string {
    return s === 'Aprovado' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : s === 'Pendente' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  /** Data curta (dd/mm/aaaa) a partir de yyyy-MM-dd. */
  fmtDia(dia?: string): string {
    if (!dia) return '—';
    const [a, m, d] = dia.slice(0, 10).split('-');
    return `${d}/${m}/${a}`;
  }

  readonly conversaAberta = signal<string | null>(null);
  private sondaConversa?: ReturnType<typeof setInterval>;

  /** Enquanto a conversa está aberta, procura respostas do agente. */
  alternarConversa(id: string): void {
    const aberta = this.conversaAberta() === id;
    clearInterval(this.sondaConversa);
    this.sondaConversa = undefined;
    this.conversaAberta.set(aberta ? null : id);
    if (!aberta) {
      this.sondaConversa = setInterval(() => this.data.refreshAppointment(id), 10000);
    }
  }

  /** Mensagem do cidadão na conversa da marcação. */
  enviarNaMarcacao(id: string, msg: { body?: string; imageUrl?: string }): void {
    this.data.messageAppointment(id, msg.body, msg.imageUrl);
  }

  /** Aceita ou recusa a hora que o agente sugeriu. */
  responderHora(id: string, aceita: boolean): void {
    this.data.answerAppointment(id, aceita);
  }

  // ---- Marcações ----
  apptFor(impoundId: string): Appointment | undefined {
    return this.data.appointmentForImpound(impoundId);
  }
  startBooking(v: ImpoundedVehicle): void {
    // Sugerir a data de libertação (não pode ser antes disso).
    const release = new Date(v.releaseAt);
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    const base = release > tomorrow ? release : tomorrow;
    base.setMinutes(base.getMinutes() - base.getTimezoneOffset());
    this.bookDate.set(base.toISOString().slice(0, 16));
    this.bookError.set('');
    this.bookingFor.set(v.id);
  }
  readonly bookError = signal('');
  confirmBooking(v: ImpoundedVehicle): void {
    const civ = this.me();
    if (!civ || !this.bookDate()) return;
    // O levantamento não pode ser marcado antes da data de libertação (mín. 3 dias).
    const when = new Date(this.bookDate());
    if (when < new Date(v.releaseAt)) {
      this.bookError.set('Só podes marcar o levantamento a partir de ' + this.fmtDate(v.releaseAt) + '.');
      return;
    }
    this.data.addAppointment({
      impoundId: v.id, plate: v.plate, nss: civ.nss,
      civilianName: civ.fullName, scheduledAt: when.toISOString()
    });
    this.bookError.set('');
    this.bookingFor.set(null);
  }

  // ---- helpers de estilo ----
  apptCls(s: string): string {
    return s === 'Pendente' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : s === 'Confirmada' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : s === 'Concluída' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-red-500/15 text-red-300 border border-red-500/30';
  }
  compCls(s: string): string {
    return s === 'Código pedido' ? 'bg-navy-700 text-slate-200 border border-white/15'
      : s === 'Código emitido' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : s === 'Aberta' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : s === 'Em Análise' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
  }
  fmtDate(d?: string): string {
    return d ? new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  }
}
