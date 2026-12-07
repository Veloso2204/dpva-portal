import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { LegalType, LEGAL_ROLES, AssetStatus, TrainingEvent } from '../../core/models/models';
import { PaginatorComponent, PageSizeService, pageSlice } from '../../shared/paginator.component';
import { ToastService } from '../../core/services/ui.service';

@Component({
  selector: 'app-legal',
  standalone: true,
  imports: [RouterLink, PaginatorComponent],
  template: `
    <section class="relative border-b border-white/10">
      <div class="absolute inset-0" style="background:radial-gradient(800px 300px at 30% -10%, #1c316055, transparent), #0a1122"></div>
      <div class="relative max-w-7xl mx-auto px-4 py-14">
        <span class="gov-label">Apoio Jurídico</span>
        <h1 class="font-display text-3xl md:text-4xl text-white mt-1">Portal Jurídico</h1>
        <p class="text-slate-400 mt-2 max-w-2xl">Advogados e procuradores registam-se, validam a identidade no Departamento e, depois de aprovados pelo Comando, acedem aos pedidos de chamada feitos pelos agentes.</p>
      </div>
    </section>

    <section class="mx-auto px-4 py-10" [class]="auth.isLegalLoggedIn() ? 'max-w-6xl' : 'max-w-3xl'">
      @if (auth.isLegalLoggedIn()) {
        <!-- ==== Sessão jurídica ==== -->
        <div class="gov-card p-6">
          <div class="flex items-center justify-between mb-6">
            <div>
              <div class="gov-label">Sessão · {{ me()?.type }}</div>
              <div class="text-white font-semibold">{{ me()?.fullName }} <span class="text-slate-500 font-mono text-sm">· {{ me()?.barNumber }}</span></div>
            </div>
            <button (click)="auth.logout()" class="btn-ghost !py-1.5 text-xs">Terminar Sessão</button>
          </div>

          @if (auth.legalNeedsPasswordChange()) {
            <div class="rounded-lg border border-amber-500/30 bg-amber-500/5 p-5">
              <div class="font-semibold text-white">Tens de definir uma nova password</div>
              <p class="text-sm text-slate-400 mt-1 mb-4">A tua password foi reposta pelo Comando. Define uma nova para continuares.</p>
              <form (submit)="doChangePass($event)" class="space-y-3 max-w-sm">
                <input type="password" [value]="np1()" (input)="np1.set($any($event.target).value)" class="field" placeholder="Nova password (mín. 8)" />
                <input type="password" [value]="np2()" (input)="np2.set($any($event.target).value)" class="field" placeholder="Confirmar password" />
                @if (passErr()) { <p class="text-sm text-red-300">{{ passErr() }}</p> }
                <button type="submit" class="btn-gold w-full justify-center">Guardar Nova Password</button>
              </form>
            </div>
          } @else {

          <div class="flex items-center justify-between mb-3">
            <div class="gov-label">Pedidos de chamada dos agentes</div>
            <span class="text-xs text-slate-400">{{ myFeed().length }} pedido(s)</span>
          </div>
          <div class="space-y-3">
            @for (r of myFeed(); track r.id) {
              <article class="rounded-lg border border-white/10 bg-navy-950/50 p-4">
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-white font-medium">{{ r.subject }}</span>
                      <span class="chip bg-navy-700 text-gold-400 border border-white/10">{{ r.typeNeeded }}</span>
                      <span class="chip" [class]="reqCls(r.status)">{{ r.status }}</span>
                    </div>
                    <div class="text-[11px] text-slate-500 mt-1">Requisitado por {{ r.officerName }} · {{ fmt(r.createdAt) }}</div>
                    <p class="text-sm text-slate-300 mt-2">{{ r.details }}</p>
                    @if (r.handledBy) { <p class="text-[11px] text-sky-300 mt-1">Atribuído a {{ r.handledBy }}</p> }
                  </div>
                  <div class="flex flex-col gap-1.5 shrink-0">
                    <button (click)="accept(r.id)" [disabled]="r.status !== 'Pendente'" class="btn-ghost !py-1 !px-2 text-xs hover:!border-sky-500/50 hover:!text-sky-300 disabled:opacity-40">Aceitar</button>
                    <button (click)="conclude(r.id)" [disabled]="r.status === 'Concluído'" class="btn-ghost !py-1 !px-2 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300 disabled:opacity-40">Concluir</button>
                  </div>
                </div>
              </article>
            } @empty {
              <div class="text-center text-slate-500 py-10">Sem pedidos de chamada de momento.</div>
            }
          </div>
          }
        </div>

        <!-- ==== Medidas de Coação ==== -->
        @if (!auth.legalNeedsPasswordChange()) {
          <div class="gov-card p-6 mt-6">
            <div class="flex items-center justify-between mb-1 gap-3 flex-wrap">
              <div>
                <div class="gov-label">Departamento de Justiça</div>
                <h3 class="font-display text-lg text-white">Medidas de Coação</h3>
              </div>
              <span class="text-xs text-slate-400">{{ medidas().length }} medida(s)</span>
            </div>
            <p class="text-sm text-slate-400 mb-4">Cidadãos obrigados a apresentar-se no departamento e o cumprimento de cada um.</p>

            <div class="space-y-3">
              @for (m of medidas(); track m.id) {
                <article class="rounded-lg border border-white/10 bg-navy-950/50 p-4">
                  <div class="flex items-start justify-between gap-3 flex-wrap">
                    <div class="min-w-0">
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-white font-medium">{{ m.civilianName }}</span>
                        <span class="chip bg-navy-700 text-slate-300 border border-white/10">NSS {{ m.nss }}</span>
                        <span class="chip" [class]="medidaCls(m.status)">{{ m.status }}</span>
                      </div>
                      <div class="text-[11px] text-slate-500 mt-1">
                        {{ m.kind }} · {{ m.frequency }} · {{ dia(m.startDate) }} a {{ dia(m.endDate) }}
                        @if (m.process) { <span> · Processo {{ m.process }}</span> }
                      </div>
                      <div class="text-[11px] text-slate-500">Aplicada por {{ m.createdBy }}</div>
                      @if (m.notes) { <p class="text-sm text-slate-300 mt-2 whitespace-pre-line">{{ m.notes }}</p> }
                      @if (m.checkins.length) {
                        <div class="flex flex-wrap gap-1 mt-2">
                          @for (c of m.checkins; track c.id) {
                            <span class="chip !py-0.5 text-[10px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                                  [title]="'Confirmada por ' + c.registeredBy">{{ dia(c.day) }}</span>
                          }
                        </div>
                      } @else {
                        <p class="text-xs text-slate-500 mt-2">Ainda sem apresentações registadas.</p>
                      }
                    </div>
                    <div class="text-right shrink-0">
                      <div class="font-display text-xl text-white">{{ m.checkins.length }}</div>
                      <div class="text-[11px] text-slate-500">apresentações</div>
                    </div>
                  </div>
                </article>
              } @empty {
                <div class="text-center text-slate-500 py-10">Não há medidas de coação registadas.</div>
              }
            </div>
          </div>
        }

        <!-- ==== Reuniões com a Supervisão ==== -->
        @if (!auth.legalNeedsPasswordChange()) {
          <div class="gov-card p-6 mt-6">
            <div class="flex items-center justify-between mb-4 gap-3 flex-wrap">
              <div>
                <div class="gov-label">Agenda</div>
                <h3 class="font-display text-lg text-white">Reuniões com a Supervisão</h3>
              </div>
              <button (click)="openMeeting()" class="btn-gold !py-1.5 text-xs shrink-0">+ Propor reunião</button>
            </div>
            <div class="space-y-3">
              @for (m of myMeetings(); track m.id) {
                <article class="rounded-lg border border-white/10 bg-navy-950/50 p-4">
                  <div class="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-white font-medium">{{ m.title }}</span>
                        <span class="chip" [class]="meetCls(m.status)">{{ meetLabel(m) }}</span>
                      </div>
                      <div class="text-[11px] text-slate-500 mt-1">{{ fmt(m.scheduledAt) }}{{ m.location ? ' · ' + m.location : '' }} · Proposta por {{ m.proposedBy }}</div>
                      @if (m.description) { <p class="text-sm text-slate-300 mt-2 whitespace-pre-line">{{ m.description }}</p> }
                    </div>
                    @if (m.origin === 'Agentes' && m.status === 'Sugerida') {
                      <div class="flex flex-col gap-1.5 shrink-0">
                        <button (click)="acceptMeeting(m)" class="btn-ghost !py-1 !px-2 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300">Aceitar</button>
                        <button (click)="refuseMeeting(m)" class="btn-ghost !py-1 !px-2 text-xs hover:!border-red-500/50 hover:!text-red-300">Recusar</button>
                      </div>
                    }
                  </div>
                </article>
              } @empty {
                <div class="text-center text-slate-500 py-8">Sem reuniões agendadas.</div>
              }
            </div>
          </div>
        }

        @if (podeVerArsenal() && !auth.legalNeedsPasswordChange()) {
          <div class="gov-card p-6 mt-6">
            <div class="flex items-center justify-between mb-3">
              <div>
                <div class="gov-label">Registo de Arsenal</div>
                <h3 class="font-display text-lg text-white">Armas e Equipamento dos Agentes</h3>
              </div>
              <span class="text-xs text-slate-400">{{ arsenal().length }} registo(s)</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-[15px] whitespace-nowrap">
                <thead class="bg-navy-800 text-slate-300 text-left">
                  <tr><th class="px-5 py-4">Agente</th><th class="px-5 py-4">Tipo</th><th class="px-5 py-4">Classe</th><th class="px-5 py-4">Modelo / Tipo</th><th class="px-5 py-4">Nº Série</th><th class="px-5 py-4">Comprador</th><th class="px-5 py-4">Compra</th><th class="px-5 py-4">Estado</th></tr>
                </thead>
                <tbody>
                  @for (a of pagedArsenal(); track a.id) {
                    <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                      <td class="px-5 py-4 text-white">{{ data.officerLabel(a.officerId, a.officerName) }}</td>
                      <td class="px-5 py-4"><span class="chip bg-navy-700 text-slate-200 border border-white/10">{{ a.kind }}</span></td>
                      <td class="px-5 py-4 text-slate-300">{{ a.weaponClass || '—' }}</td>
                      <td class="px-5 py-4 text-slate-200">{{ a.model || a.gearType || '—' }}</td>
                      <td class="px-5 py-4 font-mono text-gold-400">{{ a.serial || '—' }}</td>
                      <td class="px-5 py-4 text-slate-300">{{ a.buyer }}</td>
                      <td class="px-5 py-4 text-slate-400">{{ a.purchaseDate }}</td>
                      <td class="px-5 py-4"><span class="chip" [class]="assetCls(a.status)">{{ a.status }}</span></td>
                    </tr>
                  } @empty {
                    <tr><td colspan="8" class="px-5 py-12 text-center text-slate-500">Sem armas ou equipamento registados.</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <app-paginator [total]="arsenal().length" [page]="pgArsenal()" [pageSize]="pageSize" (pageChange)="pgArsenal.set($event)" />
          </div>
        }
      } @else {
        <!-- ==== Não autenticado ==== -->
        <div class="flex gap-1 border-b border-white/10 mb-6">
          <button (click)="tab.set('login')" class="px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors"
                  [class]="tab() === 'login' ? 'border-gold-500 text-gold-400' : 'border-transparent text-slate-400 hover:text-white'">Iniciar Sessão</button>
          <button (click)="tab.set('registar')" class="px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors"
                  [class]="tab() === 'registar' ? 'border-gold-500 text-gold-400' : 'border-transparent text-slate-400 hover:text-white'">Registo / Validação</button>
        </div>

        @if (auth.isLoggedIn() || auth.isCivilianLoggedIn()) {
          <div class="gov-card p-6 mb-6 border-amber-500/30">
            <p class="text-sm text-amber-200">Já tens outra sessão ativa. Termina-a antes de entrar como advogado/procurador.</p>
          </div>
        }

        @if (tab() === 'login') {
          <div class="gov-card p-6">
            <h3 class="font-display text-xl text-white mb-1">Entrar (Advogado / Procurador)</h3>
            <p class="text-xs text-slate-400 mb-5">Usa o teu nº de cédula/ordem e a password. A conta tem de estar validada pelo Comando.</p>
            <form (submit)="doLogin($event)" class="space-y-4">
              <div><label class="gov-label">Nº de Cédula / Ordem</label><input [value]="lBar()" (input)="lBar.set($any($event.target).value)" class="field mt-1" placeholder="Ex: ADV-2201" /></div>
              <div><label class="gov-label">Password</label><input type="password" [value]="lPass()" (input)="lPass.set($any($event.target).value)" class="field mt-1" placeholder="••••••••" /></div>
              @if (loginError()) { <div class="chip bg-red-500/15 text-red-300 border border-red-500/30 w-full justify-center py-2">{{ loginError() }}</div> }
              <button type="submit" class="btn-gold w-full justify-center">Entrar</button>
            </form>
          </div>
        }

        @if (tab() === 'registar') {
          <div class="gov-card p-6">
            <div class="rounded-lg border border-sky-500/30 bg-sky-500/5 p-4 text-sm text-sky-200 mb-6">
              <strong>Como funciona:</strong> regista-te e apresenta-te presencialmente no Departamento para validar
              a identidade. Só o <em>Comando</em> pode aprovar a tua conta. Depois de aprovado, podes iniciar sessão.
            </div>
            @if (!sent()) {
              <form (submit)="submitRegister($event)" class="space-y-4">
                <div><label class="gov-label">Nome Completo</label><input [value]="rName()" (input)="rName.set($any($event.target).value)" class="field mt-1" placeholder="Ex: Dra. Helena Vaz" required /></div>
                <div><label class="gov-label">Nº de Cédula / Ordem</label><input [value]="rBar()" (input)="rBar.set($any($event.target).value)" class="field mt-1" placeholder="Ex: ADV-2201" required /></div>
                <div><label class="gov-label">Cargo no Departamento de Justiça</label>
                  <select [value]="rType()" (change)="rType.set($any($event.target).value)" class="field mt-1">
                    @for (c of cargos; track c) { <option [value]="c">{{ c }}</option> }
                  </select>
                  <p class="text-[11px] text-slate-500 mt-1">
                    O Comando confirma o cargo ao validar o registo — e é quem o altera se fores nomeado para outro.
                  </p>
                </div>
                <div><label class="gov-label">Password (mín. 4 caracteres)</label><input type="password" [value]="rPass()" (input)="rPass.set($any($event.target).value)" class="field mt-1" placeholder="••••••••" required /></div>
                @if (error()) { <p class="text-sm text-red-300">{{ error() }}</p> }
                <button type="submit" class="btn-gold w-full justify-center">Registar / Pedir Validação</button>
              </form>
            } @else {
              <div class="text-center py-8">
                <div class="w-14 h-14 rounded-full bg-amber-500/15 text-amber-300 grid place-items-center mx-auto mb-3">
                  <svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 6v6l4 2"/><circle cx="12" cy="12" r="9"/></svg>
                </div>
                <div class="font-semibold text-white">Registo criado — a aguardar validação</div>
                <p class="text-sm text-slate-400 mt-1">Após aprovação pelo Comando, poderás iniciar sessão.</p>
                <button (click)="sent.set(false); tab.set('login')" class="btn-ghost mt-4">Ir para o login</button>
              </div>
            }
          </div>
        }
      }
    </section>

    <!-- MODAL: propor reunião à supervisão -->
    @if (meetingDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="meetingDraft.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">Propor reunião à Supervisão</h3>
            <button (click)="meetingDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div class="rounded-lg border border-gold-500/20 bg-gold-500/5 p-3 text-xs text-gold-200">A reunião fica pendente até a Supervisão aceitar. Depois aparece no calendário deles.</div>
            <div><label class="gov-label">Assunto</label><input [value]="d.title" (input)="d.title = $any($event.target).value" class="field mt-1" placeholder="Ex: Coordenação de acusações" /></div>
            <div class="grid grid-cols-2 gap-3">
              <div><label class="gov-label">Data e hora</label><input type="datetime-local" [value]="d.scheduledAt" (input)="d.scheduledAt = $any($event.target).value" class="field mt-1" /></div>
              <div><label class="gov-label">Local (opcional)</label><input [value]="d.location" (input)="d.location = $any($event.target).value" class="field mt-1" placeholder="Ex: Tribunal / DPVA" /></div>
            </div>
            <div><label class="gov-label">Descrição</label><textarea [value]="d.description" (input)="d.description = $any($event.target).value" rows="3" class="field mt-1" placeholder="Motivo da reunião…"></textarea></div>
            @if (meetingErr()) { <p class="text-sm text-red-300">{{ meetingErr() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="meetingDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="proposeMeeting()" class="btn-gold">Propor reunião</button>
          </div>
        </div>
      </div>
    }
  `
})
export class LegalComponent {
  readonly data = inject(DataService);
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  readonly me = this.auth.legalUser;

  readonly tab = signal<'login' | 'registar'>('login');

  /** Medidas de coação, só de leitura — quem as aplica é o departamento. */
  readonly medidas = computed(() => this.data.coercionMeasures());

  medidaCls(status: string): string {
    return status === 'Ativa' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : status === 'Concluída' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-slate-500/15 text-slate-300 border border-white/10';
  }

  dia(d: string): string {
    return d ? new Date(d + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }) : '—';
  }

  // registo
  readonly rName = signal('');
  readonly rBar = signal('');
  readonly cargos = LEGAL_ROLES;
  readonly rType = signal<LegalType>('Advogado de Estado');

  /**
   * O arsenal dos agentes é matéria do Ministério Público e da direção do DOJ.
   *
   * Nada disto é acessível a quem defende: um advogado não tem de ver a lista
   * de armas do efetivo.
   */
  readonly podeVerArsenal = computed(() => {
    const cargo = this.me()?.type;
    return cargo === 'Procurador' || cargo === 'Procurador Geral'
      || cargo === 'Diretor' || cargo === 'Vice-diretor';
  });
  readonly rPass = signal('');
  readonly error = signal('');
  readonly sent = signal(false);

  // login
  readonly lBar = signal('');
  readonly lPass = signal('');
  readonly loginError = signal('');

  // mudança de password obrigatória
  readonly np0 = signal('');
  readonly np1 = signal('');
  readonly np2 = signal('');
  readonly passErr = signal('');
  doChangePass(e: Event): void {
    e.preventDefault();
    // Este formulário só aparece na mudança obrigatória, por isso a password
    // atual não é pedida: foi atribuída e acabou de ser usada para entrar.
    if (this.np1().length < 8) { this.passErr.set('Mínimo 8 caracteres.'); return; }
    if (this.np1() !== this.np2()) { this.passErr.set('As passwords não coincidem.'); return; }
    this.auth.changeLegalPassword(this.np0(), this.np1()).subscribe((r) => {
      if (r.ok) { this.passErr.set(''); this.np0.set(''); this.np1.set(''); this.np2.set(''); }
      else this.passErr.set(r.error ?? 'Erro ao mudar a password.');
    });
  }

  // feed: pedidos relevantes ao tipo do profissional (e os que já aceitou)
  readonly myFeed = computed(() => {
    const t = this.me()?.type;
    const name = this.me()?.fullName;
    return this.data.legalRequests()
      .filter((r) => r.typeNeeded === t || r.typeNeeded === 'Ambos' || r.handledBy === name)
      .slice()
      .sort((a, b) => (a.status === 'Pendente' ? -1 : 1) - (b.status === 'Pendente' ? -1 : 1));
  });

  submitRegister(e: Event): void {
    e.preventDefault();
    const name = this.rName().trim(), bar = this.rBar().trim(), pass = this.rPass();
    if (!name || !bar || pass.length < 4) { this.error.set('Preenche todos os campos (password mín. 4).'); return; }
    if (this.data.findLegalByBar(bar)) { this.error.set('Já existe um registo com esse nº de cédula.'); return; }
    this.data.addLegal({ fullName: name, barNumber: bar, type: this.rType(), password: pass });
    this.error.set(''); this.sent.set(true);
    this.rName.set(''); this.rBar.set(''); this.rPass.set('');
  }

  doLogin(e: Event): void {
    e.preventDefault();
    this.auth.loginLegal(this.lBar(), this.lPass()).subscribe((res) => {
      if (res.ok) { this.loginError.set(''); this.lPass.set(''); }
      else this.loginError.set(res.error ?? 'Erro ao autenticar.');
    });
  }

  // Arsenal (armas + equipamento) — visível ao procurador
  readonly arsenal = computed(() => this.data.assets().filter((a) => a.kind !== 'Veículo'));
  // Registos por página: preferência do utilizador, escolhida no paginador.
  private readonly pageSizes = inject(PageSizeService);
  get pageSize(): number { return this.pageSizes.size(); }
  readonly pgArsenal = signal(1);
  readonly pagedArsenal = computed(() => pageSlice(this.arsenal(), this.pgArsenal(), this.pageSize));
  assetCls(s: AssetStatus): string {
    return s === 'Ativo' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Roubado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  accept(id: string): void { this.data.setLegalRequestStatus(id, 'Aceite', this.me()?.fullName); }
  conclude(id: string): void { this.data.setLegalRequestStatus(id, 'Concluído', this.me()?.fullName); }

  // ---- Reuniões com a Supervisão ----
  readonly myMeetings = computed(() => {
    const bar = this.me()?.barNumber;
    if (!bar) return [];
    return this.data.trainingEvents()
      .filter((t) => t.kind === 'Reunião' && (t.legalParticipants ?? []).includes(bar))
      .slice()
      .sort((a, b) => +new Date(a.scheduledAt) - +new Date(b.scheduledAt));
  });
  meetLabel(m: TrainingEvent): string {
    if (m.origin === 'Agentes') {
      return m.status === 'Sugerida' ? 'Convite da Supervisão' : m.status === 'Aceite' ? 'Confirmada' : 'Recusada';
    }
    // proposta pelo jurídico
    return m.status === 'Sugerida' ? 'A aguardar Supervisão' : m.status === 'Aceite' ? 'Confirmada' : 'Recusada pela Supervisão';
  }
  meetCls(s: string): string {
    return s === 'Aceite' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }
  acceptMeeting(m: TrainingEvent): void { this.data.setTrainingStatus(m.id, 'Aceite', this.me()?.fullName); }
  refuseMeeting(m: TrainingEvent): void { this.data.setTrainingStatus(m.id, 'Recusada', this.me()?.fullName); }

  readonly meetingDraft = signal<{ title: string; description: string; scheduledAt: string; location: string } | null>(null);
  readonly meetingErr = signal('');
  openMeeting(): void {
    const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    this.meetingErr.set('');
    this.meetingDraft.set({ title: '', description: '', scheduledAt: now.toISOString().slice(0, 16), location: '' });
  }
  proposeMeeting(): void {
    const d = this.meetingDraft(); const me = this.me();
    if (!d || !me) return;
    if (!d.title.trim() || !d.scheduledAt) { this.meetingErr.set('Preenche o assunto e a data/hora.'); return; }
    this.data.addTrainingEvent({
      title: d.title.trim(), description: d.description.trim(),
      scheduledAt: new Date(d.scheduledAt).toISOString(), location: d.location.trim() || undefined,
      proposedBy: `${me.type} ${me.fullName}`,
      kind: 'Reunião', origin: 'Justiça', participants: ['SUPERVISAO'], legalParticipants: [me.barNumber]
    }, 'Sugerida', true);
    this.toast.success('Reunião proposta à Supervisão.');
    this.meetingDraft.set(null);
  }

  reqCls(s: string): string {
    return s === 'Pendente' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : s === 'Aceite' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
  }
  fmt(d?: string): string { return d ? new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : ''; }
}
