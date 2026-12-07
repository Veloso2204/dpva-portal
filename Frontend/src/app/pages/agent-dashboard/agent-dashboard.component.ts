import { Component, inject, signal, computed, HostListener } from '@angular/core';
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../core/services/auth.service';
import { DataService } from '../../core/services/data.service';
import { ApiService } from '../../core/services/api.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';
import { CountdownComponent } from '../../shared/countdown.component';
import { MapPickerComponent } from '../../shared/map-picker.component';
import { PaginatorComponent, PageSizeService, pageSlice } from '../../shared/paginator.component';
import { ComplaintStatus, ImpoundedVehicle, Appointment, AppointmentStatus, LegalType, PATROL_TYPES,
  AssetKind, AssetBuyer, AssetStatus, WeaponClass, WEAPON_CLASSES, GEAR_TYPES, AgentAsset,
  Complaint, COMPLAINT_OPEN_STATES, PatrolReport, TrainingEvent, ExamRequest, LegalNeed, EventKind, MopSection, UniformEntry, UniformItem, UNIFORM_CATEGORIES, CommCode, RANKS, AbsenceRequest, Bodycam, BODYCAM_KINDS, BodycamKind, Civilian, CivilianVehicle, NewsPost, CoercionMeasure, Warrant, byBadgeAsc,
  CivilianMeeting, MeetingStatus, EventRequest, LegalRequest, MopDoc } from '../../core/models/models';
import { CoercionCalendarComponent } from '../../shared/coercion-calendar.component';
import { AssetFormComponent } from '../../shared/asset-form.component';
import { LegalFormComponent } from '../../shared/legal-form.component';
import { imprimirAutorizacaoEvento } from '../../shared/event-doc';
import { ConfirmService, ToastService } from '../../core/services/ui.service';
// Páginas públicas embutidas como abas de consulta — evita mandar o agente
// para fora do dashboard (e sujar o histórico do browser) só para as ver.
import { FleetComponent } from '../fleet/fleet.component';
import { RosterMatrixComponent } from '../../shared/roster-matrix.component';
import { ChatThreadComponent } from '../../shared/chat-thread.component';
import { WarrantFormComponent } from '../../shared/warrant-form.component';
import { WarrantDetailsComponent } from '../../shared/warrant-details.component';
import { PenalCodeComponent } from '../penal-code/penal-code.component';
import { CivilianDetailsComponent } from '../../shared/civilian-details.component';
import { VehicleDetailsComponent } from '../../shared/vehicle-details.component';
import { PatrolReportDetailsComponent } from '../../shared/patrol-report-details.component';

type ImpoundDraft = Omit<ImpoundedVehicle, 'id'>;

/** Célula do calendário: eventos do dia mais o estado da seleção de ausências. */
interface CalCell {
  date: Date; day: number; inMonth: boolean; iso: string; events: TrainingEvent[];
  isStart: boolean; isEnd: boolean; inRange: boolean; past: boolean;
}
const SECTIONS = ['overview', 'patrol', 'complaints', 'impounds', 'appointments', 'legal', 'assets',
  'calendar', 'exam', 'mop', 'fardamento', 'codigos', 'civis', 'bodycams',
  'veiculos', 'frota', 'efetivo', 'codigo-penal', 'noticias', 'coacao', 'mandados',
  'reunioes', 'eventos'] as const;
type Section = typeof SECTIONS[number];

/** Temas do painel inicial, cada um com o seu conjunto de secções. */
const TEMAS = ['operacao', 'cidadaos', 'departamento', 'consulta'] as const;
type Tema = typeof TEMAS[number];

@Component({
  selector: 'app-agent-dashboard',
  standalone: true,
  imports: [AvatarComponent, StatusBadgeComponent, RouterLink, CountdownComponent, MapPickerComponent, PaginatorComponent,
    FleetComponent, RosterMatrixComponent, PenalCodeComponent, CivilianDetailsComponent, VehicleDetailsComponent, PatrolReportDetailsComponent,
    ChatThreadComponent, WarrantFormComponent, WarrantDetailsComponent, CoercionCalendarComponent, LegalFormComponent, AssetFormComponent],
  template: `
    <!-- O quadro do efetivo é largo: nessa secção a página abre-se para caber sem scroll. -->
    <section class="mx-auto px-4 py-10" [class]="section() === 'efetivo' ? 'max-w-[1800px]' : 'max-w-6xl'">
      <!-- Cabeçalho -->
      @if (auth.currentUser(); as u) {
        <div class="gov-card p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8">
          <app-avatar [name]="u.name" [color]="u.photo" [photoUrl]="u.photoUrl" [size]="60" />
          <div class="flex-1">
            <div class="flex items-center gap-3 flex-wrap">
              <h1 class="font-display text-2xl text-white">Portal do Agente</h1>
              <app-status-badge [status]="u.status" />
            </div>
            <div class="text-gold-400 text-sm">{{ u.rank }} · {{ u.name }} · Distintivo #{{ u.badge }}</div>
          </div>
          <a routerLink="/mudar-password" class="btn-ghost text-xs">🔑 Mudar password</a>
          @if (section() !== 'overview') {
            <button (click)="go('overview')" class="btn-ghost text-xs">← Voltar ao painel</button>
          }
        </div>
      }

      <!-- ===================== VISÃO GERAL ===================== -->
      @if (section() === 'overview') {
        <!-- Temas: cada um abre o seu conjunto de secções -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
          @for (t of temas; track t.id) {
            <button (click)="irParaTema(t.id)"
                    class="gov-card p-4 text-left transition-colors group"
                    [class]="tema() === t.id ? 'border-gold-500/60 bg-gold-500/5' : 'hover:border-gold-500/40'">
              <div class="flex items-center justify-between gap-2">
                <div class="w-10 h-10 rounded-lg grid place-items-center shrink-0 group-hover:scale-105 transition-transform"
                     [class]="t.tint" [innerHTML]="safeIcon(t.icon)"></div>
                @if (badgeTema(t.id)) {
                  <span class="chip !py-0.5 text-[11px] bg-gold-500/15 text-gold-300 border border-gold-500/30">{{ badgeTema(t.id) }}</span>
                }
              </div>
              <div class="font-semibold text-white mt-3">{{ t.nome }}</div>
              <div class="text-[11px] text-slate-400 mt-0.5">{{ t.desc }}</div>
            </button>
          }
        </div>

        <!-- Secções do tema escolhido -->
        <h2 class="font-display text-lg text-white mb-3">{{ nomeDoTema() }}</h2>
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          @for (a of actionsDoTema(); track a.section) {
            <button (click)="go(a.section)" class="gov-card p-5 text-left flex gap-4 hover:border-gold-500/40 transition-colors group">
              <div class="w-11 h-11 rounded-xl grid place-items-center shrink-0 group-hover:scale-105 transition-transform" [class]="a.tint" [innerHTML]="safeIcon(a.icon)"></div>
              <div class="min-w-0 flex-1">
                <div class="font-semibold text-white flex items-center gap-2">{{ a.title }}
                  @if (a.badge) { <span class="chip bg-navy-700 text-gold-400 border border-white/10 !py-0.5">{{ a.badge }}</span> }
                </div>
                <div class="text-sm text-slate-400 mt-0.5">{{ a.desc }}</div>
              </div>
            </button>
          }
        </div>

      }

      <!-- ===================== RELATÓRIO DE PATRULHA ===================== -->
      @if (section() === 'patrol') {
        <div class="flex items-center justify-between mb-5 gap-3">
          <div>
            <h2 class="font-display text-2xl text-white">Relatórios de Patrulha</h2>
            <p class="text-sm text-slate-400">{{ showPatrolForm() ? (patrolEditId() ? 'Estás a editar um relatório que criaste.' : 'Preenche o relatório do teu turno.') : 'Relatórios que criaste ou em que acompanhaste.' }}</p>
          </div>
          @if (!showPatrolForm()) {
            <button (click)="openPatrolForm()" class="btn-gold text-sm shrink-0">+ Novo Relatório</button>
          }
        </div>

        @if (showPatrolForm()) {
          <!-- ---- Formulário de criação ---- -->
          <div class="gov-card p-6">
            @if (!patrolSent()) {
              <form (submit)="submitPatrol($event)" class="grid sm:grid-cols-2 gap-4">
                <div>
                  <label class="gov-label">Nome do Agente</label>
                  <input [value]="pp.officerName" class="field mt-1 opacity-70" readonly title="O autor do relatório é sempre quem tem a sessão iniciada." />
                </div>
                <div class="hidden sm:block"></div>
                <div><label class="gov-label">Data e Hora de Entrada</label><input type="datetime-local" [value]="pp.entryAt" (input)="pp.entryAt = $any($event.target).value" class="field mt-1" required /></div>
                <div><label class="gov-label">Hora de Saída</label><input type="datetime-local" [value]="pp.exitAt" (input)="pp.exitAt = $any($event.target).value" class="field mt-1" required /></div>

                <!-- Patrulha (tipo único) -->
                <div class="sm:col-span-2 rounded-lg border border-white/10 bg-navy-950/40 p-4">
                  <div class="gov-label mb-2">Patrulha</div>
                  <div class="flex flex-wrap gap-2">
                    @for (t of patrolOptions(); track t) {
                      <label class="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm cursor-pointer transition-colors"
                             [class]="pp.patrolType === t ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-white/10 text-slate-300 hover:border-white/20'">
                        <input type="radio" name="ptype" [checked]="pp.patrolType === t" (change)="pp.patrolType = t" class="accent-gold-500" /> {{ t }}
                      </label>
                    }
                  </div>
                </div>

                <!-- Viaturas (frota + as tuas registadas) -->
                <div class="sm:col-span-2">
                  <label class="gov-label">Viaturas utilizadas</label>
                  <div class="flex flex-wrap gap-2 mt-1">
                    @for (v of patrolVehicles(); track v.label) {
                      <label class="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition-colors"
                             [class]="vehSel(v.label) ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-white/10 text-slate-300 hover:border-white/20'">
                        <input type="checkbox" [checked]="vehSel(v.label)" (change)="toggleVeh(v.label)" class="accent-gold-500 w-4 h-4" />
                        {{ v.label }}
                        @if (v.own) { <span class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 !py-0 !px-1.5 text-[10px]">minha</span> }
                      </label>
                    }
                  </div>
                </div>

                <!-- Agente(s) acompanhante(s) — lista de todos os agentes -->
                <div class="sm:col-span-2">
                  <label class="gov-label">Acompanhado por (opcional)</label>
                  <div class="flex flex-wrap gap-2 mt-1 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-navy-950/40 p-3">
                    @for (o of otherOfficers(); track o.id) {
                      <label class="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition-colors"
                             [class]="accompSel(o.name) ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-white/10 text-slate-300 hover:border-white/20'">
                        <input type="checkbox" [checked]="accompSel(o.name)" (change)="toggleAccomp(o.name)" class="accent-gold-500 w-4 h-4" />
                        {{ o.name }}
                      </label>
                    }
                  </div>
                </div>

                <!-- Zona (mapa) -->
                <div class="sm:col-span-2">
                  <label class="gov-label">Zona de Patrulha — marca no mapa</label>
                  <input [value]="pp.zone" (input)="pp.zone = $any($event.target).value" class="field mt-1 mb-2" placeholder="Nome da zona (opcional)" />
                  <app-map-picker [x]="pp.zoneX" [y]="pp.zoneY" (pick)="pp.zoneX = $event.x; pp.zoneY = $event.y" />
                </div>

                <div class="sm:col-span-2"><label class="gov-label">Descrição da Patrulha</label><textarea [value]="pp.description" (input)="pp.description = $any($event.target).value" rows="3" class="field mt-1" placeholder="Resumo das ocorrências do turno…" required></textarea></div>
                <div class="sm:col-span-2 flex gap-2">
                  <button type="button" (click)="closePatrolForm()" class="btn-ghost">Cancelar</button>
                  <button type="submit" class="btn-gold flex-1 justify-center">{{ patrolEditId() ? 'Guardar Alterações' : 'Submeter Relatório' }}</button>
                </div>
              </form>
            } @else {
              <div class="text-center py-8">
                <div class="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-400 grid place-items-center mx-auto mb-3"><svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></div>
                <div class="font-semibold text-white">Relatório submetido!</div>
                <p class="text-sm text-slate-400 mt-1">Fica disponível nos logs de patrulha da supervisão.</p>
                <div class="flex justify-center gap-2 mt-4">
                  <button (click)="openPatrolForm()" class="btn-ghost">Novo relatório</button>
                  <button (click)="closePatrolForm()" class="btn-gold">Ver os meus relatórios</button>
                </div>
              </div>
            }
          </div>
        } @else {
          <!-- ---- Tabela dos relatórios do agente ---- -->
          <div class="gov-card overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-sm whitespace-nowrap">
                <thead class="bg-navy-800 text-slate-300 text-left">
                  <tr><th class="px-4 py-3">Entrada</th><th class="px-4 py-3">Tipo</th><th class="px-4 py-3">Zona</th><th class="px-4 py-3 hidden sm:table-cell">Acompanhado por</th><th class="px-4 py-3 text-right">Ações</th></tr>
                </thead>
                <tbody>
                  @for (r of myPatrols(); track r.id) {
                    <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                      <td class="px-4 py-3 text-slate-300">{{ fmt(r.entryAt) }}</td>
                      <td class="px-4 py-3"><span class="chip" [class]="r.patrolType === 'Normal' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'">{{ r.patrolType }}</span></td>
                      <td class="px-4 py-3 text-slate-400">{{ r.zone || '—' }}</td>
                      <td class="px-4 py-3 text-slate-400 hidden sm:table-cell">{{ r.accompaniedBy || '—' }}</td>
                      <td class="px-4 py-3 text-right">
                        <div class="flex items-center justify-end gap-1">
                          <button (click)="patrolView.set(r)" class="p-1.5 rounded hover:bg-white/10 text-slate-300" title="Ver relatório"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button>
                          @if (isMyReport(r)) {
                            <button (click)="editPatrol(r)" class="p-1.5 rounded hover:bg-white/10 text-slate-300" title="Editar"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
                            <button (click)="removePatrol(r)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Eliminar"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
                          } @else {
                            <span class="text-xs text-slate-500 whitespace-nowrap ml-1">de {{ r.officerName }}</span>
                          }
                        </div>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="5" class="px-4 py-10 text-center text-slate-500">Ainda não submeteste relatórios. Clica em "+ Novo Relatório".</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      }

      <!-- ===================== QUEIXAS ===================== -->
      @if (section() === 'complaints') {
        <div class="mb-4">
          <h2 class="font-display text-2xl text-white">Queixas de Cidadãos</h2>
          <p class="text-sm text-slate-400">
            {{ queixasEntregues().length }} entregue(s) · a queixa é escrita pelo cidadão, com o código que lhe ditas ao balcão.
          </p>
        </div>

        @if (codigoQueixa(); as c) {
          <!-- O código aparece uma vez, aqui, para ser ditado. -->
          <div class="gov-card p-5 mb-4 border-gold-500/40">
            <div class="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div class="gov-label text-gold-400/80">Código para {{ c.nome }}</div>
                <div class="font-mono text-4xl tracking-[0.35em] text-white mt-1">{{ c.code }}</div>
                <p class="text-[11px] text-slate-400 mt-2">
                  Dita-lhe estes seis dígitos. Válido até {{ fmt(c.expiresAt) }} — depois disso é preciso emitir outro.
                </p>
              </div>
              <button (click)="codigoQueixa.set(null)" class="btn-ghost !py-1.5 text-xs">Já ditei</button>
            </div>
          </div>
        }

        <!-- Balcão: quem está à espera de ser atendido para apresentar queixa. -->
        @if (queixasNoBalcao().length) {
          <div class="gov-card overflow-hidden mb-4 border-gold-500/25">
            <div class="px-5 py-3 bg-navy-800 font-display text-white text-sm">
              Atendimento ao balcão ({{ queixasNoBalcao().length }})
            </div>
            <div class="divide-y divide-white/5">
              @for (q of queixasNoBalcao(); track q.id) {
                <div class="px-5 py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div class="min-w-0">
                    <div class="text-sm text-white">{{ q.civilianName }} <span class="text-slate-500">· NSS {{ q.nss }}</span></div>
                    <div class="text-[11px] text-slate-500">
                      Pedido em {{ fmt(q.createdAt) }}
                      @if (q.status === 'Código emitido' && !q.codeUsedAt) {
                        <span class="text-amber-300"> · código emitido por {{ q.codeIssuedBy }}, ainda não usado</span>
                      }
                    </div>
                  </div>
                  <div class="flex gap-1.5 shrink-0">
                    <button (click)="emitirCodigoQueixa(q)" [disabled]="aEmitirQueixa()" class="btn-gold !py-1.5 text-xs">
                      {{ q.status === 'Código pedido' ? 'Confirmar atendimento e gerar código' : 'Gerar código novo' }}
                    </button>
                  </div>
                </div>
              }
            </div>
          </div>
        }
        @if (erroBalcao()) { <p class="text-sm text-red-300 mb-3">{{ erroBalcao() }}</p> }

        <div class="space-y-3">
          @for (q of pagedComplaints(); track q.id) {
            <article class="gov-card">
              <button (click)="toggle(q.id)" class="w-full text-left p-5 flex items-start justify-between gap-3 hover:bg-white/[0.02]">
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    @if (q.reference) { <span class="chip bg-navy-700 text-gold-400 border border-white/10 font-mono">{{ q.reference }}</span> }
                    <h3 class="font-semibold text-white">{{ q.subject }}</h3>
                    <span class="chip bg-navy-700 text-slate-300 border border-white/10">{{ q.category }}</span>
                    <span class="chip" [class]="compCls(q.status)">{{ q.status }}</span>
                  </div>
                  <div class="text-xs text-slate-400 mt-1">Por {{ q.civilianName }} · NSS {{ q.nss }} · {{ fmt(q.createdAt) }}{{ q.registeredBy ? ' · reg. ' + q.registeredBy : '' }}</div>
                </div>
                <svg width="18" height="18" class="text-slate-500 shrink-0 transition-transform" [class.rotate-180]="open().has(q.id)" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
              </button>
              @if (open().has(q.id)) {
                <div class="px-5 pb-5 border-t border-white/5 pt-4">
                  <!-- Escrita pelo cidadão com formatação; o servidor já a limpou. -->
                  <div class="texto-queixa text-sm text-slate-300 leading-relaxed" [innerHTML]="textoSeguro(q.description)"></div>
                  @if (q.response) {
                    <div class="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                      <div class="gov-label text-emerald-300/80 mb-1">O que o cidadão vê · {{ q.respondedBy }}</div>
                      <p class="text-sm text-slate-200">{{ q.response }}</p>
                    </div>
                  }
                  <!--
                    A resposta ao cidadão sai do estado: mudar de estado avisa-o
                    pelo nome, na ficha e na conversa. O que houver a dizer-lhe
                    de facto escreve-se no chat, aqui em baixo.
                  -->
                  <div class="mt-4 flex items-center gap-2 flex-wrap">
                    <span class="gov-label">Estado</span>
                    @for (e of estadosQueixa; track e) {
                      <button (click)="setStatus(q.id, e)"
                              class="chip !py-1 text-xs transition-colors"
                              [class]="q.status === e ? compCls(e) : 'bg-navy-800 text-slate-400 border border-white/10 hover:text-white hover:border-white/25'">
                        {{ e }}
                      </button>
                    }
                  </div>

                  <!-- Conversa com o cidadão: fica no fio da queixa. -->
                  <div class="mt-4 pt-3 border-t border-white/5">
                    <div class="gov-label mb-2">Conversa com o cidadão</div>
                    <app-chat-thread [messages]="q.messages ?? []" side="Agente" [altura]="300"
                                     (send)="data.messageComplaint(q.id, $event.body, $event.imageUrl)"
                                     placeholder="Escreve ao cidadão…"
                                     vazio="Ainda não falaram sobre esta queixa." />
                  </div>

                  @if (q.status === 'Resolvida') {
                    <div class="mt-4 pt-3 border-t border-white/5 flex items-center justify-between gap-2">
                      <span class="text-xs text-slate-500">Queixa resolvida — pode ser eliminada do registo.</span>
                      <button (click)="removeComplaint(q)" class="btn-ghost !py-1.5 text-xs !text-red-300 hover:!border-red-500/50">Eliminar queixa</button>
                    </div>
                  }
                </div>
              }
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Sem queixas registadas.</div>
          }
        </div>
        <app-paginator [total]="sortedComplaints().length" [page]="pgComp()" [pageSize]="pageSize" (pageChange)="pgComp.set($event)" />
      }

      <!-- ===================== VEÍCULOS APREENDIDOS ===================== -->
      @if (section() === 'impounds') {
        <div class="flex items-center justify-between mb-4">
          <div><h2 class="font-display text-2xl text-white">Veículos Apreendidos</h2><p class="text-sm text-slate-400">{{ data.impounds().length }} registados.</p></div>
          <button (click)="openImpound()" class="btn-gold text-sm">+ Registar Apreensão</button>
        </div>
        <div class="gov-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm whitespace-nowrap">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">Matrícula</th><th class="px-4 py-3">Marca / Modelo</th><th class="px-4 py-3">Cor</th><th class="px-4 py-3">Lot.</th><th class="px-4 py-3">Dono (Civil)</th><th class="px-4 py-3 min-w-[180px]">Motivo</th><th class="px-4 py-3">Agente</th><th class="px-4 py-3">Data / Hora</th><th class="px-4 py-3">Desaprende em</th><th class="px-4 py-3 text-right">Ações</th></tr>
              </thead>
              <tbody>
                @for (v of pagedImpounds(); track v.id) {
                  <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                    <td class="px-4 py-3 font-mono text-gold-400">{{ v.plate }}</td>
                    <td class="px-4 py-3 text-white">{{ v.make }} {{ v.model }}</td>
                    <td class="px-4 py-3 text-slate-300">{{ v.color }}</td>
                    <td class="px-4 py-3 text-slate-300">{{ v.seats }}</td>
                    <td class="px-4 py-3">@if (v.ownerName) { <span class="text-white">{{ v.ownerName }}</span><span class="block text-[11px] text-slate-500 font-mono">NSS {{ v.ownerNss }}</span> } @else { <span class="text-slate-500 italic">Desconhecido</span> }</td>
                    <td class="px-4 py-3 text-slate-300 whitespace-normal">{{ v.reason }}</td>
                    <td class="px-4 py-3 text-slate-300">{{ v.officer }}</td>
                    <td class="px-4 py-3 text-slate-400">{{ fmt(v.impoundedAt) }}</td>
                    <td class="px-4 py-3"><app-countdown [until]="v.releaseAt" /></td>
                    <td class="px-4 py-3 text-right"><button (click)="removeImpound(v)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Remover"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button></td>
                  </tr>
                } @empty {
                  <tr><td colspan="10" class="px-4 py-10 text-center text-slate-500">Nenhum veículo apreendido.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="data.impounds().length" [page]="pgImp()" [pageSize]="pageSize" (pageChange)="pgImp.set($event)" />
        </div>
      }

      <!-- ===================== MARCAÇÕES ===================== -->
      @if (section() === 'appointments') {
        <h2 class="font-display text-2xl text-white mb-1">Marcações de Levantamento</h2>
        <p class="text-sm text-slate-400 mb-5">{{ pendingAppts() }} por confirmar · {{ data.appointments().length }} no total.</p>
        <div class="gov-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm whitespace-nowrap">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">Matrícula</th><th class="px-4 py-3">Cidadão</th><th class="px-4 py-3">NSS</th><th class="px-4 py-3">Data/Hora Marcada</th><th class="px-4 py-3">Agente</th><th class="px-4 py-3">Estado</th><th class="px-4 py-3 text-right"></th></tr>
              </thead>
              <tbody>
                @for (a of pagedAppointments(); track a.id) {
                  <tr class="border-t border-white/5 hover:bg-white/[0.03] cursor-pointer" (click)="abrirMarcacao(a)">
                    <td class="px-4 py-3 font-mono text-gold-400">{{ a.plate }}</td>
                    <td class="px-4 py-3 text-white">{{ a.civilianName }}</td>
                    <td class="px-4 py-3 font-mono text-slate-400">{{ a.nss }}</td>
                    <td class="px-4 py-3 text-slate-300">{{ fmt(a.scheduledAt) }}</td>
                    <td class="px-4 py-3 text-slate-400">{{ a.officerName || '—' }}</td>
                    <td class="px-4 py-3"><span class="chip" [class]="apptCls(a.status)">{{ a.status }}</span></td>
                    <td class="px-4 py-3 text-right">
                      <span class="text-xs text-slate-500">
                        @if (a.messages.length) { <span class="text-gold-400">{{ a.messages.length }} msg</span> · }
                        Abrir
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="px-4 py-10 text-center text-slate-500">Sem marcações.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="sortedAppointments().length" [page]="pgAppt()" [pageSize]="pageSize" (pageChange)="pgAppt.set($event)" />
        </div>
      }

      <!-- ===================== APOIO JURÍDICO ===================== -->
      @if (section() === 'legal') {
        <div class="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 class="font-display text-2xl text-white">Apoio Jurídico</h2>
            <p class="text-sm text-slate-400">Chamar advogado ou procurador e acompanhar os pedidos.</p>
          </div>
          <button (click)="abrirFormJuridico()" class="btn-gold text-sm shrink-0">+ Novo Pedido</button>
        </div>

        <div class="space-y-3">
          @for (r of data.legalRequests(); track r.id) {
            <article class="gov-card p-5">
              <div class="flex items-start justify-between gap-3 flex-wrap">
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    @if (r.reference) { <span class="chip bg-navy-700 text-gold-400 border border-white/10 font-mono">{{ r.reference }}</span> }
                    <button (click)="abrirJuridico(r)" class="font-semibold text-white hover:text-gold-400 transition-colors text-left">
                      {{ r.subject }}
                    </button>
                    <span class="chip bg-navy-800 text-slate-300 border border-white/10">{{ r.typeNeeded }}</span>
                    <span class="chip" [class]="lgCls(r.status)">{{ r.status }}</span>
                  </div>
                  <div class="text-xs text-slate-400 mt-1">
                    por {{ r.officerName }}{{ r.handledBy ? ' · tratado por ' + r.handledBy : '' }}
                    @if (r.detaineeName) { <span> · detido: {{ r.detaineeName }}</span> }
                    @if (r.recordRef) { <span> · {{ r.recordKind }} {{ r.recordRef }}</span> }
                  </div>
                  @if (r.privateLawyerName) {
                    <div class="text-[11px] text-gold-400 mt-0.5">Advogado privado: {{ r.privateLawyerName }}</div>
                  }
                </div>
                <div class="flex gap-1.5 shrink-0">
                  <button (click)="abrirJuridico(r)" class="acao-icone" title="Abrir pedido">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M9 13h6M9 17h4" />
                    </svg>
                    @if (r.messages.length) { <span class="text-gold-400 text-[11px]">{{ r.messages.length }}</span> }
                  </button>
                </div>
              </div>
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Ainda não há pedidos de apoio jurídico.</div>
          }
        </div>
      }

      @if (section() === 'assets') {
        <div class="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 class="font-display text-2xl text-white">Meu Equipamento</h2>
            <p class="text-sm text-slate-400">As tuas viaturas, armas e equipamento. Qualquer item pode ser marcado como roubado ou perdido.</p>
          </div>
          <button (click)="formEquipamento.set(true)" class="btn-gold text-sm shrink-0">+ Registar Item</button>
        </div>

<div class="gov-card overflow-hidden">
            <div class="px-5 py-3 border-b border-white/10 flex items-center justify-between">
              <h3 class="font-display text-lg text-white">Inventário registado</h3>
              <span class="text-xs text-slate-400">{{ myAssets().length }} item(ns)</span>
            </div>
            <div class="overflow-x-auto">
              <table class="w-full text-sm whitespace-nowrap">
                <thead class="bg-navy-800 text-slate-300 text-left">
                  <tr><th class="px-4 py-3">Tipo</th><th class="px-4 py-3">Detalhes</th><th class="px-4 py-3">Comprador</th><th class="px-4 py-3">Compra</th><th class="px-4 py-3">Estado</th><th class="px-4 py-3 text-right">Ações</th></tr>
                </thead>
                <tbody>
                  @for (a of pagedAssets(); track a.id) {
                    <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                      <td class="px-4 py-3"><span class="chip bg-navy-700 text-slate-200 border border-white/10">{{ a.kind }}</span></td>
                      <td class="px-4 py-3 text-white">{{ assetLabel(a) }}@if (a.unit) { <span class="block text-[11px] text-slate-500">{{ a.unit }}</span> }</td>
                      <td class="px-4 py-3 text-slate-300">{{ a.buyer }}</td>
                      <td class="px-4 py-3 text-slate-400">{{ a.purchaseDate }}</td>
                      <td class="px-4 py-3"><span class="chip" [class]="assetCls(a.status)">{{ a.status }}</span></td>
                      <td class="px-4 py-3">
                        <div class="flex justify-end gap-1.5">
                          @if (a.status === 'Ativo') {
                            <button (click)="assetStatus(a.id, 'Roubado')" class="btn-ghost !py-1 !px-2 text-xs hover:!border-red-500/50 hover:!text-red-300">Roubado</button>
                            <button (click)="assetStatus(a.id, 'Perdido')" class="btn-ghost !py-1 !px-2 text-xs hover:!border-amber-500/50 hover:!text-amber-300">Perdido</button>
                          } @else {
                            <button (click)="assetStatus(a.id, 'Ativo')" class="btn-ghost !py-1 !px-2 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300">Repor ativo</button>
                          }
                          <button (click)="removeAsset(a)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Eliminar"><svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
                        </div>
                      </td>
                    </tr>
                  } @empty {
                    <tr><td colspan="6" class="px-4 py-10 text-center text-slate-500">Ainda não registaste equipamento.</td></tr>
                  }
                </tbody>
              </table>
            </div>
            <app-paginator [total]="myAssets().length" [page]="pgAsset()" [pageSize]="pageSize" (pageChange)="pgAsset.set($event)" />
          </div>
      }

      @if (section() === 'calendar') {
        <div class="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 class="font-display text-2xl text-white">Calendário, Formações e Ausências</h2>
            <p class="text-sm text-slate-400">Clica num evento para ver os detalhes, ou num dia para marcar uma ausência.</p>
          </div>
          <div class="flex flex-wrap gap-2 shrink-0">
            <button (click)="openInternalMeeting()" class="btn-ghost text-sm">+ Reunião c/ Agentes</button>
            @if (auth.canSuggestTraining()) {
              <button (click)="openEvent('Formação')" class="btn-ghost text-sm">+ Formação</button>
            }
            @if (auth.isSupervision()) {
              <button (click)="openEvent('Briefing')" class="btn-ghost text-sm">+ Briefing</button>
              <button (click)="openEvent('Reunião')" class="btn-gold text-sm">+ Reunião c/ Justiça</button>
            }
          </div>
        </div>

        <div class="gov-card p-4">
          <!-- Navegação do mês -->
          <div class="flex items-center justify-between mb-4">
            <button (click)="prevMonth()" class="btn-ghost !py-1.5 !px-3 text-sm">‹</button>
            <div class="font-display text-lg text-white capitalize">{{ monthLabel() }}</div>
            <button (click)="nextMonth()" class="btn-ghost !py-1.5 !px-3 text-sm">›</button>
          </div>
          <!-- Cabeçalho dos dias -->
          <div class="grid grid-cols-7 gap-1 mb-1 text-center text-[11px] text-slate-500 uppercase tracking-wide">
            @for (d of weekDays; track d) { <div>{{ d }}</div> }
          </div>
          <!-- Grelha -->
          <div class="grid grid-cols-7 gap-1">
            @for (week of calWeeks(); track $index) {
              @for (cell of week; track cell.iso) {
                <div (click)="pickDay(cell.iso, cell.past)"
                     class="min-h-[76px] rounded-lg border p-1.5 text-left transition-colors"
                     [class]="cellCls(cell)">
                  <div class="text-[11px] mb-1 flex items-center gap-1"
                       [class]="cell.iso === hojeIso ? 'text-gold-400 font-semibold' : (cell.inMonth ? 'text-slate-400' : 'text-slate-600')">
                    {{ cell.day }}
                    @if (cell.iso === hojeIso) { <span class="w-1.5 h-1.5 rounded-full bg-gold-400"></span> }
                  </div>
                  <div class="space-y-1">
                    @for (e of cell.events; track e.id) {
                      <button (click)="trainingView.set(e); $event.stopPropagation()" class="w-full text-left rounded px-1.5 py-1 text-[11px] leading-tight bg-navy-800 hover:bg-navy-700 flex items-center gap-1 overflow-hidden">
                        <span class="w-1.5 h-1.5 rounded-full shrink-0" [class]="dotCls(e.status)"></span>
                        <span class="truncate text-slate-200">{{ e.title }}</span>
                      </button>
                    }
                  </div>
                </div>
              }
            }
          </div>
          <div class="flex items-center gap-4 mt-4 text-[11px] text-slate-500">
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-amber-400"></span> Sugerida</span>
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-400"></span> Aceite</span>
            <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-red-400"></span> Recusada</span>
          </div>
        </div>

        <!-- Férias e ausências vivem no calendário: são a mesma leitura do tempo. -->
        <div class="mt-8 pt-8 border-t border-white/10">
        <div class="mb-5">
          <h2 class="font-display text-xl text-white">Férias / Ausências</h2>
          <p class="text-sm text-slate-400">Pede dias de ausência. O pedido é decidido pela Supervisão, no Painel de Comando.</p>
        </div>

        <div class="grid lg:grid-cols-[1fr,1.4fr] gap-6 items-start">
          <!-- Pedir ausência -->
          <div class="gov-card p-5">
            <h3 class="font-display text-base text-white mb-3">Novo pedido</h3>
            <div class="space-y-3">
              <div class="rounded-lg border border-white/10 bg-navy-950/40 px-3 py-2.5">
                @if (absStart()) {
                  <div class="flex items-center justify-between gap-2 flex-wrap text-xs">
                    <span class="text-slate-400">Selecionado:
                      <span class="text-gold-400 font-semibold">{{ fmtDay(absStart()) }}</span>
                      @if (absEnd()) {
                        <span> a <span class="text-gold-400 font-semibold">{{ fmtDay(absEnd()) }}</span> · {{ absDays() }} dia(s)</span>
                      } @else {
                        <span class="text-slate-500"> — clica no dia final</span>
                      }
                    </span>
                    <button type="button" (click)="limparDias()" class="btn-ghost !py-1 !px-2 text-[11px]">Limpar</button>
                  </div>
                } @else {
                  <p class="text-xs text-slate-400">Clica no calendário acima: primeiro o dia de início, depois o dia de fim.</p>
                }
              </div>
              <div><label class="gov-label">Motivo</label><textarea [value]="absReason()" (input)="absReason.set($any($event.target).value)" rows="3" class="field mt-1" placeholder="Ex: Férias, motivos pessoais, exames…"></textarea></div>
              @if (absErr()) { <p class="text-sm text-red-300">{{ absErr() }}</p> }
              <button (click)="submitAbsence()" class="btn-gold w-full justify-center">Submeter pedido</button>
            </div>
          </div>

          <!-- Lista -->
          <div class="space-y-4">
            <!-- Supervisão: pedidos a aprovar -->
            @if (auth.isSupervision() && pendingAbsenceList().length) {
              <div class="gov-card p-4 border-gold-500/25 flex items-center justify-between gap-3 flex-wrap">
                <p class="text-sm text-slate-300">
                  Há {{ pendingAbsenceList().length }} pedido(s) de ausência por decidir. As ausências aprovam-se
                  no Painel de Comando.
                </p>
                <a routerLink="/admin" [queryParams]="{ t: 'absences' }" class="btn-ghost !py-1.5 text-xs shrink-0">Abrir no Painel</a>
              </div>
            }

            <!-- Os meus pedidos -->
            <div class="gov-card overflow-hidden">
              <div class="px-5 py-3 bg-navy-800 font-display text-white text-sm">Os meus pedidos</div>
              <div class="divide-y divide-white/5">
                @for (a of myAbsences(); track a.id) {
                  <div class="px-5 py-3 flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <div class="flex items-center gap-2"><span class="text-white font-medium">{{ fmtDay(a.startDate) }} a {{ fmtDay(a.endDate) }}</span><span class="chip" [class]="absCls(a.status)">{{ a.status }}</span></div>
                      <div class="text-xs text-slate-400 mt-0.5">{{ a.reason || 'Sem motivo indicado' }}{{ a.handledBy ? ' · tratado por ' + a.handledBy : '' }}</div>
                    </div>
                    @if (a.status === 'Pendente') {
                      <button (click)="removeAbsence(a)" class="btn-ghost !py-1 !px-2 text-xs !text-red-300 hover:!border-red-500/40 shrink-0">Cancelar</button>
                    }
                  </div>
                } @empty {
                  <div class="px-5 py-8 text-center text-slate-500">Ainda não fizeste pedidos de ausência.</div>
                }
              </div>
            </div>
          </div>
        </div>
        </div>
      }
      <!-- ===================== PEDIDOS DE MANDADO ===================== -->
      @if (section() === 'mandados') {
        <div class="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 class="font-display text-2xl text-white">Pedidos de Mandado</h2>
            <p class="text-sm text-slate-400">
              {{ auth.isSupervision()
                ? 'Pedidos de todo o efetivo. Assina os que estiverem em ordem.'
                : 'Instrui o pedido; a supervisão assina. Depois de assinado podes descarregar o documento.' }}
            </p>
          </div>
          <button (click)="mandadoForm.set(true)" class="btn-gold text-sm shrink-0">+ Novo Pedido</button>
        </div>

        <div class="space-y-3">
          @for (w of data.warrants(); track w.id) {
            <article class="gov-card p-5">
              <div class="flex items-start justify-between gap-3 flex-wrap">
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="font-mono text-gold-400 text-sm">{{ w.reference }}</span>
                    <h3 class="font-semibold text-white">{{ w.subjectName }}</h3>
                    <span class="chip !py-0.5 text-[10px] bg-navy-700 text-slate-300 border border-white/10">{{ w.kind }}</span>
                    <span class="chip" [class]="mandadoCls(w.status)">{{ w.status }}</span>
                  </div>
                  <div class="text-xs text-slate-400 mt-1">
                    {{ fmt(w.occurredAt) }}{{ w.location ? ' · ' + w.location : '' }} · pedido por {{ w.officerName }}
                  </div>
                  @if (w.reviewedBy) {
                    <div class="text-[11px] mt-0.5" [class]="w.status === 'Recusado' ? 'text-red-300' : 'text-emerald-300'">
                      {{ w.status === 'Recusado' ? 'Recusado' : 'Assinado' }} por {{ w.reviewedBy }}
                      @if (w.status === 'Recusado' && w.reviewNote) { <span class="text-slate-400"> — {{ w.reviewNote }}</span> }
                    </div>
                  }
                  @if (w.articles.length) {
                    <div class="flex flex-wrap gap-1 mt-2">
                      @for (a of w.articles; track a.code) {
                        <span class="chip !py-0.5 text-[10px] bg-navy-800 text-slate-400 border border-white/10">{{ a.code }}</span>
                      }
                    </div>
                  }
                </div>
                <div class="text-right shrink-0">
                  @if (w.evidence.length) { <div class="text-[11px] text-slate-500">{{ w.evidence.length }} prova(s)</div> }
                </div>
              </div>

<!-- Ações em ícone: a linha do mandado tem cinco e os rótulos comiam-na.
                   Cada botão leva title/aria-label, para se saber o que faz. -->
              <div class="flex gap-1.5 mt-4 flex-wrap">
                <button (click)="abrirMandado(w)" class="acao-icone" title="Ver documento" aria-label="Ver documento">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M9 13h6M9 17h4" />
                  </svg>
                  @if (w.messages.length) { <span class="text-gold-400 text-[11px]">{{ w.messages.length }}</span> }
                </button>

                @if (auth.isSupervision() && (w.status === 'Pendente' || w.status === 'Em Análise')) {
                  <button (click)="assinarMandado(w)" class="acao-icone !border-gold-500/50 !text-gold-400 hover:!bg-gold-500/10" title="Assinar" aria-label="Assinar">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 19c3-1 4-6 7-6s2 4 4 4 3-3 7-3" /><path d="M12 3v6" />
                    </svg>
                  </button>
                  <button (click)="recusarMandado(w)" class="acao-icone hover:!border-red-500/50 hover:!text-red-300" title="Recusar" aria-label="Recusar">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="9" /><path d="m15 9-6 6M9 9l6 6" />
                    </svg>
                  </button>
                }
                @if (w.status === 'Aprovado') {
                  <button (click)="concluirMandado(w)" class="acao-icone hover:!border-emerald-500/50 hover:!text-emerald-300" title="Dar como executado" aria-label="Dar como executado">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  </button>
                }
                <!-- Decidido o pedido, o arquivo é da supervisão: só ela apaga. -->
                @if (auth.isSupervision() && (w.status === 'Aprovado' || w.status === 'Recusado' || w.status === 'Concluído')) {
                  <!-- Com rótulo: apagar do arquivo é raro e não se procura por ícone. -->
                  <button (click)="apagarMandado(w)" class="acao-icone text-xs hover:!border-red-500/50 hover:!text-red-300" title="Eliminar do registo">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6" />
                    </svg>
                    Eliminar
                  </button>
                }
              </div>
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Não há pedidos de mandado.</div>
          }
        </div>
      }

      <!-- ===================== REUNIÕES COM CIDADÃOS ===================== -->
      @if (section() === 'reunioes') {
        <div class="mb-5">
          <h2 class="font-display text-2xl text-white">Reuniões com Cidadãos</h2>
          <p class="text-sm text-slate-400">
            Pedidas no Portal do Cidadão. Uma reunião só fica marcada com duas presenças confirmadas da supervisão.
          </p>
        </div>

        <div class="space-y-3">
          @for (r of data.civilianMeetings(); track r.id) {
            <article class="gov-card p-5">
              <div class="flex items-start justify-between gap-3 flex-wrap">
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <h3 class="font-semibold text-white">{{ r.subject }}</h3>
                    <span class="chip" [class]="reuniaoCls(r.status)">{{ r.status }}</span>
                  </div>
                  <div class="text-xs text-slate-400 mt-1">
                    {{ r.civilianName }} · NSS {{ r.nss }} · {{ fmt(r.preferredAt) }}{{ r.location ? ' · ' + r.location : '' }}
                  </div>
                </div>
                <!-- Duas presenças: o estado lê-se antes de se ler o texto. -->
                <div class="flex items-center gap-2 shrink-0">
                  <div class="flex gap-1">
                    @for (i of [0, 1]; track i) {
                      <span class="w-7 h-1.5 rounded-full" [class]="r.attendees.length > i ? 'bg-emerald-400' : 'bg-white/15'"></span>
                    }
                  </div>
                  <span class="text-xs" [class]="r.attendees.length >= 2 ? 'text-emerald-300' : 'text-slate-400'">{{ r.attendees.length }}/2</span>
                </div>
              </div>

              @if (r.reason) { <p class="text-sm text-slate-300 mt-3 leading-relaxed">{{ r.reason }}</p> }
              @if (r.attendees.length) {
                <div class="text-xs text-slate-400 mt-2">Vão: {{ presencasTexto(r) }}</div>
              }
              @if (r.decisionNote) {
                <p class="text-xs text-slate-300 mt-2 rounded-md border border-white/10 bg-navy-950/60 p-2">
                  <span class="text-slate-500">{{ r.closedBy }}:</span> {{ r.decisionNote }}
                </p>
              }

              <!-- Ponto de encontro: só faz sentido depois de a reunião estar de pé. -->
              @if (r.status === 'Confirmada') {
                <div class="mt-3 rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2.5">
                  <div class="gov-label mb-1">Ponto de encontro</div>
                  @if (auth.isSupervision()) {
                    <div class="flex gap-2">
                      <input [value]="pontoTexto(r)" (input)="pontos[r.id] = $any($event.target).value"
                             class="field !py-1.5 text-sm flex-1" placeholder="Ex: Receção do departamento, piso 0" />
                      <button (click)="guardarPonto(r)" class="btn-ghost !py-1.5 text-xs">Guardar</button>
                    </div>
                  } @else {
                    <div class="text-sm text-slate-200">{{ r.location || 'Por definir pela supervisão.' }}</div>
                  }
                </div>
              }

              <!-- Hora proposta em alternativa -->
              @if (r.proposedAt) {
                <div class="mt-3 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-2.5">
                  <div class="text-xs text-sky-300 font-semibold">
                    {{ r.proposedBy === 'Supervisão' ? 'Propuseram' : 'O cidadão propôs' }} {{ fmt(r.proposedAt) }}
                    <span class="text-slate-400 font-normal">· {{ r.proposedByName }}</span>
                  </div>
                  @if (r.proposalNote) { <p class="text-[11px] text-slate-300 mt-1">{{ r.proposalNote }}</p> }
                  @if (auth.isSupervision() && r.proposedBy === 'Cidadão') {
                    <div class="flex gap-1.5 mt-2">
                      <button (click)="data.responderHoraReuniao(r.id, true)" class="btn-gold !py-1 !px-2 text-xs">Aceitar hora</button>
                      <button (click)="data.responderHoraReuniao(r.id, false)" class="btn-ghost !py-1 !px-2 text-xs">Recusar</button>
                    </div>
                  }
                </div>
              }

              @if (auth.isSupervision() && r.status !== 'Recusada' && r.status !== 'Concluída') {
                <div class="flex gap-1.5 mt-4 flex-wrap">
                  <button (click)="data.confirmarPresencaReuniao(r.id)"
                          class="!py-1.5 text-xs"
                          [class]="vouAReuniao(r) ? 'btn-gold' : 'btn-ghost'">
                    {{ vouAReuniao(r) ? 'Vou — desmarcar' : 'Vou a esta reunião' }}
                  </button>
                  <button (click)="abrirProposta(r)" class="btn-ghost !py-1.5 text-xs">Propor outra hora</button>
                  @if (r.status === 'Confirmada') {
                    <button (click)="fecharReuniao(r, 'Concluída')" class="btn-ghost !py-1.5 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300">Dar como realizada</button>
                  }
                  <button (click)="fecharReuniao(r, 'Recusada')" class="btn-ghost !py-1.5 text-xs !text-red-300 hover:!border-red-500/40">Recusar</button>
                </div>
              }

              <!-- Conversa com o cidadão -->
              <div class="mt-4 pt-3 border-t border-white/10">
                <button (click)="alternarConversaReuniao(r.id)" class="text-xs text-slate-400 hover:text-gold-400">
                  {{ conversaReuniao() === r.id ? 'Fechar conversa' : 'Falar com o cidadão' }} ({{ r.messages.length }})
                </button>
                @if (conversaReuniao() === r.id) {
                  <div class="mt-2">
                    <app-chat-thread [messages]="r.messages" side="Supervisão" [altura]="280"
                                     (send)="data.mensagemReuniao(r.id, $event.body, $event.imageUrl)"
                                     placeholder="Escreve ao cidadão…"
                                     vazio="Ainda não falaram sobre esta reunião." />
                  </div>
                }
              </div>
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Sem pedidos de reunião.</div>
          }
        </div>
      }

      <!-- ===================== APOIO A EVENTOS ===================== -->
      @if (section() === 'eventos') {
        <div class="mb-5">
          <h2 class="font-display text-2xl text-white">Apoio Policial a Eventos</h2>
          <p class="text-sm text-slate-400">
            O cidadão pede o código no portal e vem buscá-lo ao balcão. Confirma o atendimento e dita-lhe o código;
            o formulário do evento só abre com ele.
          </p>
        </div>

        @if (codigoEmitido(); as c) {
          <!-- O código aparece uma vez, aqui, para ser ditado. -->
          <div class="gov-card p-5 mb-4 border-gold-500/40">
            <div class="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div class="gov-label text-gold-400/80">Código para {{ c.nome }}</div>
                <div class="font-mono text-4xl tracking-[0.35em] text-white mt-1">{{ c.code }}</div>
                <p class="text-[11px] text-slate-400 mt-2">
                  Dita-lhe estes seis dígitos. Válido até {{ fmt(c.expiresAt) }} — depois disso é preciso emitir outro.
                </p>
              </div>
              <button (click)="codigoEmitido.set(null)" class="btn-ghost !py-1.5 text-xs">Já ditei</button>
            </div>
          </div>
        }

        <div class="space-y-3">
          @for (e of data.eventRequests(); track e.id) {
            <article class="gov-card p-5">
              <div class="flex items-start justify-between gap-3 flex-wrap">
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    @if (e.reference) { <span class="chip bg-navy-700 text-gold-400 border border-white/10 font-mono">{{ e.reference }}</span> }
                    <h3 class="font-semibold text-white">{{ e.title || 'Pedido de código — sem formulário ainda' }}</h3>
                    <span class="chip" [class]="eventoCls(e.status)">{{ e.status }}</span>
                  </div>
                  <div class="text-xs text-slate-400 mt-1">
                    {{ e.civilianName }} · NSS {{ e.nss }}
                    @if (e.startsAt) { <span> · {{ fmt(e.startsAt) }} · {{ e.location }}</span> }
                  </div>
                  @if (e.codeIssuedBy && !e.codeUsedAt && e.status === 'Código emitido') {
                    <div class="text-[11px] text-amber-300 mt-1">Código emitido por {{ e.codeIssuedBy }} — o cidadão ainda não o usou.</div>
                  }
                </div>
                @if (e.photos.length) { <div class="text-[11px] text-slate-500 shrink-0">{{ e.photos.length }} foto(s)</div> }
              </div>

              <div class="flex gap-1.5 mt-4 flex-wrap">
                @if (e.status === 'Código pedido' || (e.status === 'Código emitido' && !e.codeUsedAt)) {
                  <button (click)="emitirCodigo(e)" [disabled]="aEmitir()" class="btn-gold !py-1.5 text-xs">
                    {{ e.status === 'Código pedido' ? 'Confirmar atendimento e gerar código' : 'Gerar código novo' }}
                  </button>
                }
                @if (e.title) {
                  <button (click)="abrirEvento(e)" class="btn-ghost !py-1.5 text-xs">
                    Ver pedido
                    @if (e.messages.length) { <span class="text-gold-400 ml-1">· {{ e.messages.length }} msg</span> }
                  </button>
                }
                @if (e.status === 'Aprovado') {
                  <button (click)="autorizacao(e)" class="btn-ghost !py-1.5 text-xs">Autorização</button>
                }
                @if (auth.isSupervision()) {
                  <button (click)="apagarEvento(e)" class="btn-ghost !py-1.5 text-xs !text-red-300 hover:!border-red-500/40">Eliminar</button>
                }
              </div>
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Sem pedidos de apoio a eventos.</div>
          }
        </div>
      }

      <!-- ===================== MEDIDAS DE COAÇÃO ===================== -->
      @if (section() === 'coacao') {
        <div class="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 class="font-display text-2xl text-white">Medidas de Coação</h2>
            <p class="text-sm text-slate-400">Cidadãos obrigados a apresentar-se no departamento. O Departamento de Justiça acompanha o mesmo registo.</p>
          </div>
          <button (click)="abrirCoacao()" class="btn-gold text-sm shrink-0">+ Aplicar Medida</button>
        </div>

        <div class="flex gap-1.5 mb-4 flex-wrap">
          @for (f of ['Ativas', 'Todas']; track f) {
            <button (click)="coacaoFiltro.set(f)" class="chip"
                    [class]="coacaoFiltro() === f ? 'bg-gold-500/15 text-gold-300 border border-gold-500/40' : 'bg-navy-800 text-slate-400 border border-white/10'">{{ f }}</button>
          }
        </div>

        <div class="space-y-3">
          @for (m of coacaoVisiveis(); track m.id) {
            <article class="gov-card p-5">
              <div class="flex items-start justify-between gap-3 flex-wrap">
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <button (click)="coacaoAberta.set(m.id)" class="font-semibold text-white hover:text-gold-400 transition-colors text-left">
                      {{ m.civilianName }}
                    </button>
                    <span class="chip bg-navy-700 text-slate-300 border border-white/10">NSS {{ m.nss }}</span>
                    <span class="chip" [class]="coacaoCls(m.status)">{{ m.status }}</span>
                    @if (m.status === 'Ativa' && !apresentouHoje(m)) {
                      <span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30">Falta hoje</span>
                    }
                  </div>
                  <div class="text-xs text-slate-400 mt-1">
                    {{ m.kind }} · {{ m.frequency }} · {{ fmtDia(m.startDate) }} a {{ fmtDia(m.endDate) }}
                    @if (m.process) { <span> · Processo {{ m.process }}</span> }
                  </div>
                  <div class="text-[11px] text-slate-500 mt-0.5">Aplicada por {{ m.createdBy }}{{ m.closedBy ? ' · encerrada por ' + m.closedBy : '' }}</div>
                  @if (m.notes) { <p class="text-sm text-slate-400 mt-2 whitespace-pre-line">{{ m.notes }}</p> }
                </div>
                <div class="text-right shrink-0">
                  <div class="font-display text-2xl text-white">{{ m.checkins.length }}<span class="text-slate-500 text-base">/{{ diasTotais(m) }}</span></div>
                  <div class="text-[11px] text-slate-500">apresentações</div>
                </div>
              </div>

              @if (m.checkins.length) {
                <div class="flex flex-wrap gap-1.5 mt-3">
                  @for (c of m.checkins; track c.id) {
                    <button (click)="removerApresentacao(m, c.day)"
                            class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:!border-red-500/50"
                            [title]="'Registada por ' + c.registeredBy + ' — clica para remover'">{{ fmtDia(c.day) }}</button>
                  }
                </div>
              }

              @if (m.status === 'Ativa') {
                <div class="flex gap-1.5 mt-4 flex-wrap">
                  <button (click)="registarApresentacao(m)" [disabled]="apresentouHoje(m)"
                          class="btn-gold !py-1.5 text-xs disabled:opacity-40 disabled:cursor-not-allowed">
                    {{ apresentouHoje(m) ? 'Já se apresentou hoje' : 'Registar apresentação de hoje' }}
                  </button>
                  <button (click)="encerrarCoacao(m, 'Concluída')" class="btn-ghost !py-1.5 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300">Concluir</button>
                  @if (auth.isSupervision()) {
                    <button (click)="encerrarCoacao(m, 'Revogada')" class="btn-ghost !py-1.5 text-xs !text-red-300 hover:!border-red-500/40">Revogar</button>
                  }
                </div>
              }
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Não há medidas de coação registadas.</div>
          }
        </div>
      }

      <!-- ===================== NOTÍCIAS ===================== -->
      @if (section() === 'noticias') {
        <div class="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 class="font-display text-2xl text-white">Notícias</h2>
            <p class="text-sm text-slate-400">
              {{ auth.isSupervision()
                ? 'Comunicados da página inicial. O que escreves sai publicado de imediato.'
                : 'Escreve comunicados para a página inicial. A supervisão confirma antes de serem publicados.' }}
            </p>
          </div>
          <button (click)="abrirNoticia()" class="btn-gold text-sm shrink-0">+ Nova Notícia</button>
        </div>

        <div class="space-y-3">
          @for (n of asMinhasNoticias(); track n.id) {
            <article class="gov-card overflow-hidden">
              <div class="flex gap-4 items-start p-5">
                @if (n.imageUrl) {
                  <img [src]="n.imageUrl" alt="" class="w-24 h-24 rounded-lg object-cover border border-white/10 shrink-0" />
                }
                <div class="min-w-0 flex-1">
                  <div class="flex items-start justify-between gap-3 flex-wrap">
                    <h3 class="font-display text-lg text-white">{{ n.title }}</h3>
                    <span class="chip shrink-0" [class]="noticiaCls(n.status)">{{ n.status }}</span>
                  </div>
                  <div class="text-[11px] text-slate-500 mt-1">{{ fmt(n.createdAt) }} · {{ n.author }}</div>
                  <p class="text-sm text-slate-300 leading-relaxed mt-2 whitespace-pre-line line-clamp-2">{{ n.body }}</p>
                  @if (n.status === 'Recusada' && n.reviewNote) {
                    <p class="text-xs text-red-300 mt-2">Motivo da recusa: {{ n.reviewNote }}</p>
                  }
                  <div class="flex gap-2 mt-3">
                    <button (click)="noticiaPreview.set(n)" class="btn-ghost !py-1 !px-2 text-xs">Ver</button>
                    @if (podeEditarNoticia(n)) {
                      <button (click)="abrirNoticia(n)" class="btn-ghost !py-1 !px-2 text-xs">Editar</button>
                      <button (click)="apagarNoticia(n)" class="btn-ghost !py-1 !px-2 text-xs !text-red-300 hover:!border-red-500/40">Eliminar</button>
                    }
                  </div>
                </div>
              </div>
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Ainda não escreveste nenhuma notícia.</div>
          }
        </div>
      }

      <!-- ===================== EXAME PARA AGENTE I ===================== -->
      @if (section() === 'exam') {
        <div class="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2 class="font-display text-2xl text-white">Exames de Progressão</h2>
            <p class="text-sm text-slate-400">
              {{ auth.currentUser()?.isProvisional
                ? 'Marca o teu exame de progressão. A supervisão confirma a data e designa o examinador.'
                : 'Pedidos de exame do efetivo provisório.' }}
            </p>
          </div>
          @if (auth.currentUser()?.isProvisional && !hasOpenExam()) {
            <button (click)="openExam()" class="btn-gold text-sm shrink-0">+ Marcar Exame</button>
          }
        </div>

        @if (!auth.currentUser()?.isProvisional && auth.isSupervision()) {
          <!-- A marcação é dos provisórios; aqui a supervisão acompanha o estado. -->
          <div class="space-y-3">
            @for (x of data.examRequests(); track x.id) {
              <article class="gov-card p-5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <h3 class="font-semibold text-white">{{ x.officerName }}</h3>
                  <span class="chip" [class]="examCls(x.status)">{{ x.status }}</span>
                </div>
                <div class="grid sm:grid-cols-2 gap-3 mt-3 text-sm">
                  <div><div class="gov-label">Data proposta</div><div class="text-slate-300 mt-1">{{ x.preferredAt ? fmt(x.preferredAt) : '—' }}</div></div>
                  <div><div class="gov-label">Data confirmada</div><div class="text-slate-300 mt-1">{{ x.scheduledAt ? fmt(x.scheduledAt) : '— (por agendar)' }}</div></div>
                  <div><div class="gov-label">Examinador</div><div class="text-slate-300 mt-1">{{ x.examiner || '—' }}</div></div>
                  <div><div class="gov-label">Tratado por</div><div class="text-slate-300 mt-1">{{ x.handledBy || '—' }}</div></div>
                </div>
                @if (x.status === 'Contraproposta' && x.counterAt) {
                  <div class="mt-3 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-3">
                    <div class="text-sm text-sky-300 font-semibold">A supervisão propôs {{ fmt(x.counterAt) }}</div>
                    <div class="text-xs text-slate-400 mt-0.5">Proposto por {{ x.counterBy }}.</div>
                    @if (x.counterNote) { <p class="text-xs text-slate-300 mt-1">{{ x.counterNote }}</p> }
                    <div class="flex gap-1.5 mt-3 flex-wrap items-end">
                      <button (click)="aceitarData(x)" class="btn-gold !py-1.5 text-xs">Aceitar esta data</button>
                      <div>
                        <label class="gov-label">Propor outra</label>
                        <input type="datetime-local" [value]="novaData()" (input)="novaData.set($any($event.target).value)" class="field mt-1 !py-1.5 text-sm" />
                      </div>
                      <button (click)="proporOutraData(x)" class="btn-ghost !py-1.5 text-xs">Propor</button>
                    </div>
                  </div>
                }
                @if (x.result) {
                  <div class="mt-3 rounded-lg border px-3 py-2.5"
                       [class]="x.result === 'Aprovado' ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'">
                    <div class="text-sm font-semibold" [class]="x.result === 'Aprovado' ? 'text-emerald-300' : 'text-red-300'">{{ x.result }}</div>
                    @if (x.resultNote) { <p class="text-xs text-slate-300 mt-1 whitespace-pre-line">{{ x.resultNote }}</p> }
                  </div>
                }
                @if (x.notes) { <p class="text-sm text-slate-400 mt-3">Notas: {{ x.notes }}</p> }
              </article>
            } @empty {
              <div class="gov-card p-10 text-center text-slate-500">Não há pedidos de exame.</div>
            }
            <p class="text-[11px] text-slate-500">Para agendar ou recusar um exame, usa o Painel de Comando.</p>
          </div>
        } @else if (!auth.currentUser()?.isProvisional) {
          <div class="gov-card p-10 text-center text-slate-500">Esta área é apenas para agentes provisórios.</div>
        } @else {
          <div class="space-y-3">
            @for (x of myExams(); track x.id) {
              <article class="gov-card p-5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-2"><h3 class="font-semibold text-white">Exame de Progressão para Agente I</h3><span class="chip" [class]="examCls(x.status)">{{ x.status }}</span></div>
                </div>
                <div class="grid sm:grid-cols-2 gap-3 mt-3 text-sm">
                  <div><div class="gov-label">Data proposta</div><div class="text-slate-300 mt-1">{{ x.preferredAt ? fmt(x.preferredAt) : '—' }}</div></div>
                  <div><div class="gov-label">Data confirmada</div><div class="text-slate-300 mt-1">{{ x.scheduledAt ? fmt(x.scheduledAt) : '— (a aguardar supervisão)' }}</div></div>
                  <div><div class="gov-label">Examinador</div><div class="text-slate-300 mt-1">{{ x.examiner || '—' }}</div></div>
                  <div><div class="gov-label">Tratado por</div><div class="text-slate-300 mt-1">{{ x.handledBy || '—' }}</div></div>
                </div>
                @if (x.status === 'Contraproposta' && x.counterAt) {
                  <div class="mt-3 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-3">
                    <div class="text-sm text-sky-300 font-semibold">A supervisão propôs {{ fmt(x.counterAt) }}</div>
                    <div class="text-xs text-slate-400 mt-0.5">Proposto por {{ x.counterBy }}.</div>
                    @if (x.counterNote) { <p class="text-xs text-slate-300 mt-1">{{ x.counterNote }}</p> }
                    <div class="flex gap-1.5 mt-3 flex-wrap items-end">
                      <button (click)="aceitarData(x)" class="btn-gold !py-1.5 text-xs">Aceitar esta data</button>
                      <div>
                        <label class="gov-label">Propor outra</label>
                        <input type="datetime-local" [value]="novaData()" (input)="novaData.set($any($event.target).value)" class="field mt-1 !py-1.5 text-sm" />
                      </div>
                      <button (click)="proporOutraData(x)" class="btn-ghost !py-1.5 text-xs">Propor</button>
                    </div>
                  </div>
                }
                @if (x.result) {
                  <div class="mt-3 rounded-lg border px-3 py-2.5"
                       [class]="x.result === 'Aprovado' ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'">
                    <div class="text-sm font-semibold" [class]="x.result === 'Aprovado' ? 'text-emerald-300' : 'text-red-300'">{{ x.result }}</div>
                    @if (x.resultNote) { <p class="text-xs text-slate-300 mt-1 whitespace-pre-line">{{ x.resultNote }}</p> }
                  </div>
                }
                @if (x.notes) { <p class="text-sm text-slate-400 mt-3">Notas: {{ x.notes }}</p> }
              </article>
            } @empty {
              <div class="gov-card p-10 text-center text-slate-500">Ainda não marcaste o teu exame. Clica em "+ Marcar Exame".</div>
            }
          </div>
        }
      }

      <!-- ===================== MANUAL DE OPERAÇÕES (MOP) ===================== -->
      @if (section() === 'mop') {
        <div class="flex items-center justify-between gap-3 mb-4 flex-wrap">
          <div>
            <h2 class="font-display text-2xl text-white">Manual de Operações</h2>
            <p class="text-sm text-slate-400">
              Os manuais vivem no Google Docs: o que for alterado lá aparece aqui, sem ter de se mudar em dois sítios.
            </p>
          </div>
          <div class="flex gap-2 shrink-0">
            @if (manualAtual(); as m) {
              <a [href]="m.url" target="_blank" rel="noopener" class="btn-ghost text-sm">Abrir no Docs ↗</a>
            }
            @if (auth.isSupervision()) {
              <button (click)="abrirManuais()" class="btn-ghost text-sm">Gerir manuais</button>
            }
          </div>
        </div>

        <!-- Separadores: um por manual, mais as secções escritas no portal. -->
        <div class="flex gap-1 border-b border-white/10 mb-5 overflow-x-auto">
          @for (m of data.mopDocs(); track m.url; let i = $index) {
            <button (click)="manual.set(i)"
                    class="px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors"
                    [class]="manual() === i ? 'border-gold-500 text-gold-400' : 'border-transparent text-slate-400 hover:text-white'">
              {{ m.name }}
            </button>
          }
          @if (data.mopSections().length) {
            <button (click)="manual.set(-1)"
                    class="px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors"
                    [class]="manual() === -1 ? 'border-gold-500 text-gold-400' : 'border-transparent text-slate-400 hover:text-white'">
              Secções do portal
              <span class="text-[11px] text-slate-500 ml-1">{{ data.mopSections().length }}</span>
            </button>
          }
        </div>

        <!-- Documento embutido -->
        @if (manual() >= 0) {
          @if (manualAtual(); as m) {
            <div class="gov-card overflow-hidden">
              <iframe [src]="manualSrc()" class="w-full bg-white" style="height: 78vh; border: 0"
                      [title]="m.name" loading="lazy"></iframe>
            </div>
            <p class="text-[11px] text-slate-500 mt-2">
              Se o documento não abrir, confirma que está partilhado com "qualquer pessoa com o link".
            </p>
          } @else {
            <div class="gov-card p-10 text-center text-slate-500">
              Ainda não há manuais ligados.
              @if (auth.isSupervision()) { Usa "Gerir manuais" para acrescentar o link do Google Docs. }
            </div>
          }
        } @else {
          <div class="grid lg:grid-cols-[250px_1fr] gap-6 items-start">
          <!-- Índice automático -->
          <nav class="gov-card p-4 lg:sticky lg:top-4">
            <div class="gov-label mb-2">Índice</div>
            @if (mopBusca()) {
              <p class="text-[11px] text-slate-500 mb-2">{{ mopFiltrado().length }} de {{ data.mopSections().length }} secções</p>
            }
            <ol class="space-y-0.5">
              @for (s of mopFiltrado(); track s.id; let i = $index) {
                <li>
                  <button (click)="scrollToMop(s.id)" class="w-full text-left text-sm text-slate-300 hover:text-gold-400 rounded px-2 py-1.5 hover:bg-white/[0.04] transition-colors flex gap-2">
                    <span class="text-slate-500 shrink-0">{{ mopNumero(s.id) }}.</span><span class="truncate">{{ s.title }}</span>
                  </button>
                </li>
              } @empty {
                <li class="text-sm text-slate-500 px-2 py-1.5">{{ mopBusca() ? 'Nada encontrado.' : 'Sem conteúdo.' }}</li>
              }
            </ol>
          </nav>

          <!-- Conteúdo -->
          <div class="space-y-4 min-w-0">
            @for (s of mopFiltrado(); track s.id; let i = $index; let first = $first; let last = $last) {
              <article [id]="'mop-' + s.id" class="gov-card p-6" style="scroll-margin-top: 90px">
                <div class="flex items-start justify-between gap-3">
                  <h3 class="font-display text-xl text-gold-400">{{ mopNumero(s.id) }}. {{ s.title }}</h3>
                  @if (mopEdit()) {
                    <div class="flex gap-1 shrink-0">
                      <button (click)="data.moveMopSection(s.id, -1)" [disabled]="first" class="btn-ghost !py-1 !px-2 text-xs disabled:opacity-30" title="Subir">↑</button>
                      <button (click)="data.moveMopSection(s.id, 1)" [disabled]="last" class="btn-ghost !py-1 !px-2 text-xs disabled:opacity-30" title="Descer">↓</button>
                      <button (click)="openMopSection(s)" class="btn-ghost !py-1 !px-2 text-xs">Editar</button>
                      <button (click)="removeMopSection(s)" class="btn-ghost !py-1 !px-2 text-xs !text-red-300 hover:!border-red-500/40">Eliminar</button>
                    </div>
                  }
                </div>
                <div class="mop-body text-slate-300 text-sm leading-relaxed mt-3" [innerHTML]="mopHtml(s.body)"></div>
              </article>
            } @empty {
              <div class="gov-card p-10 text-center text-slate-500">
                {{ mopBusca() ? 'Nenhuma secção do manual fala em "' + mopBusca() + '".' : 'O Manual de Operações ainda não tem conteúdo.' }}
              </div>
            }
          </div>
        </div>
        }
      }

      @if (section() === 'fardamento') {
        <div class="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 class="font-display text-2xl text-white">Fardamento</h2>
            <p class="text-sm text-slate-400">Número dos cabides do fardamento, unidade e certificado.</p>
          </div>
          <div class="flex gap-2 shrink-0">
            @if (!auth.isSupervision()) {
              <button (click)="uniformShowAll.set(!uniformShowAll())" class="btn-ghost text-sm">{{ uniformShowAll() ? 'Só o meu' : 'Ver tudo' }}</button>
            }
            @if (auth.isSupervision()) {
              <button (click)="openUniform()" class="btn-gold text-sm">+ Adicionar fardamento</button>
            }
          </div>
        </div>

        <div class="space-y-3">
          @for (u of visibleUniforms(); track u.id) {
            <div class="gov-card overflow-hidden">
              <!-- Cabeçalho do tópico (colapsável) -->
              <div class="flex items-center gap-3 px-5 py-4">
                <button (click)="toggle(u.id)" class="flex items-center gap-3 flex-1 min-w-0 text-left">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="shrink-0 text-slate-400 transition-transform" [style.transform]="open().has(u.id) ? 'rotate(90deg)' : 'none'"><path d="m9 18 6-6-6-6"/></svg>
                  <div class="min-w-0">
                    <div class="font-semibold text-white truncate">{{ u.title }}</div>
                    <div class="flex flex-wrap gap-1 mt-1">
                      @if (u.targets.length) {
                        @for (t of u.targets; track t) { <span class="chip bg-navy-700 text-slate-300 border border-white/10 !py-0.5 text-[10px]">{{ t }}</span> }
                      } @else {
                        <span class="chip bg-navy-700 text-slate-400 border border-white/10 !py-0.5 text-[10px]">Todos</span>
                      }
                    </div>
                  </div>
                </button>
                @if (auth.isSupervision()) {
                  <div class="flex gap-1 shrink-0">
                    <button (click)="openUniform(u)" class="btn-ghost !py-1 !px-2 text-xs">Editar</button>
                    <button (click)="removeUniform(u)" class="btn-ghost !py-1 !px-2 text-xs !text-red-300 hover:!border-red-500/40">Eliminar</button>
                  </div>
                }
              </div>
              <!-- Detalhes -->
              @if (open().has(u.id)) {
                <div class="border-t border-white/10 p-5 space-y-5">
                  @if (u.imageUrl) {
                    <div>
                      <div class="gov-label mb-2">Imagem da farda</div>
                      <button type="button" (click)="uniformImageView.set(u.imageUrl ?? null)" class="block">
                        <img [src]="u.imageUrl" class="max-h-64 rounded-lg border border-white/10 hover:border-gold-500/50 transition-colors" />
                      </button>
                      <p class="text-xs text-slate-500 mt-1">Clica para ampliar.</p>
                    </div>
                  }
                  <div class="grid md:grid-cols-2 gap-5">
                    @for (g of ['Masculino', 'Feminino']; track g) {
                      <div>
                        <div class="gov-label mb-2">Fardamento {{ g }}</div>
                        <div class="overflow-x-auto rounded-lg border border-white/10">
                          <table class="w-full text-sm">
                            <thead class="bg-navy-800 text-slate-300 text-left">
                              <tr><th class="px-3 py-2 font-semibold">Categoria</th><th class="px-3 py-2 font-semibold">Modelo</th><th class="px-3 py-2 font-semibold">Textura</th></tr>
                            </thead>
                            <tbody>
                              @for (it of u.items; track $index) {
                                <tr class="border-t border-white/5">
                                  <td class="px-3 py-2 text-gold-400">{{ it.category }}</td>
                                  <td class="px-3 py-2 text-slate-200 font-mono">{{ (g === 'Masculino' ? it.maleModel : it.femaleModel) || '—' }}</td>
                                  <td class="px-3 py-2 text-slate-200 font-mono">{{ (g === 'Masculino' ? it.maleTexture : it.femaleTexture) || '—' }}</td>
                                </tr>
                              } @empty {
                                <tr><td colspan="3" class="px-3 py-4 text-center text-slate-500">Sem itens.</td></tr>
                              }
                            </tbody>
                          </table>
                        </div>
                      </div>
                    }
                  </div>
                  @if (u.notes) {
                    <div class="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                      <div class="gov-label mb-1">Observações</div>
                      <div class="text-slate-300 text-sm whitespace-pre-line">{{ u.notes }}</div>
                    </div>
                  }
                </div>
              }
            </div>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">
              @if (auth.isSupervision()) { Ainda não há fardamento registado. Clica em "+ Adicionar fardamento". }
              @else { Não há fardamento associado à tua patente ou unidades. Usa "Ver tudo" para consultar o resto. }
            </div>
          }
        </div>
      }

      <!-- ===================== CÓDIGOS DE COMUNICAÇÃO ===================== -->
      @if (section() === 'codigos') {
        <div class="flex items-center justify-between gap-3 mb-5 flex-wrap">
          <div>
            <h2 class="font-display text-2xl text-white">Códigos de Comunicação</h2>
            <p class="text-sm text-slate-400">Códigos utilizados nas comunicações do departamento.</p>
          </div>
          @if (auth.isSupervision()) {
            <button (click)="openCode()" class="btn-gold text-sm shrink-0">+ Adicionar código</button>
          }
        </div>

        @if (codeLayout().main; as main) {
          <!-- Códigos 10 — uma tabela, várias colunas internas -->
          <div class="gov-card overflow-hidden mb-4">
            <div class="px-4 py-2 bg-navy-800 font-display text-white text-sm">{{ main.category }}</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-5 p-2">
              @for (c of main.items; track c.id) {
                <div class="group flex items-baseline gap-2 px-2 py-[3px] rounded hover:bg-white/[0.04] text-[12px] leading-tight">
                  <span class="font-mono text-gold-400 shrink-0 w-14">{{ c.code }}</span>
                  <span class="text-slate-200 flex-1 min-w-0">{{ c.meaning }}</span>
                  @if (auth.isSupervision()) {
                    <span class="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                      <button (click)="openCode(c)" class="text-slate-400 hover:text-gold-400" title="Editar"><svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
                      <button (click)="removeCode(c)" class="text-slate-400 hover:text-red-300 ml-1" title="Eliminar"><svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
                    </span>
                  }
                </div>
              }
            </div>
          </div>

          <!-- Restantes categorias, lado a lado -->
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
            @for (g of codeLayout().others; track g.category) {
              <div class="gov-card overflow-hidden">
                <div class="px-4 py-2 bg-navy-800 font-display text-white text-sm">{{ g.category }}</div>
                <div class="grid gap-x-5 p-2" [class]="g.items.length > 12 ? 'grid-cols-2' : 'grid-cols-1'">
                  @for (c of g.items; track c.id) {
                    <div class="group flex items-baseline gap-2 px-2 py-[3px] rounded hover:bg-white/[0.04] text-[12px] leading-tight">
                      <span class="font-mono text-gold-400 shrink-0" [class]="g.items.length > 12 ? 'w-6' : 'w-20'">{{ c.code }}</span>
                      <span class="text-slate-200 flex-1 min-w-0">{{ c.meaning }}</span>
                      @if (auth.isSupervision()) {
                        <span class="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                          <button (click)="openCode(c)" class="text-slate-400 hover:text-gold-400" title="Editar"><svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
                          <button (click)="removeCode(c)" class="text-slate-400 hover:text-red-300 ml-1" title="Eliminar"><svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
                        </span>
                      }
                    </div>
                  }
                </div>
              </div>
            }
          </div>
        } @else {
          <div class="gov-card p-10 text-center text-slate-500">Ainda não há códigos registados.</div>
        }
      }

      <!-- ===================== CIVIS ===================== -->
      @if (section() === 'civis') {
        <div class="mb-5">
          <h2 class="font-display text-2xl text-white">Civis</h2>
          <p class="text-sm text-slate-400">
            {{ auth.isSupervision()
              ? 'Regista novos cidadãos e consulta os já existentes.'
              : 'Regista novos cidadãos e consulta os já existentes. O que registares fica a aguardar validação da supervisão.' }}
          </p>
        </div>

        <div class="gov-card overflow-hidden">
          <div class="px-5 py-3 border-b border-white/10 flex items-center justify-between gap-2 flex-wrap">
            <h3 class="font-display text-base text-white">Cidadãos ({{ filteredCivilians().length }})</h3>
            <div class="flex items-center gap-2 flex-wrap">
              <input [value]="civQuery()" (input)="civQuery.set($any($event.target).value); pgCiv.set(1)" placeholder="Procurar por nome ou NSS…" class="field !py-1.5 text-sm w-full sm:w-56" />
              @if (auth.podeRegistarCivis()) {
                <button (click)="openCivilForm()" class="btn-gold text-sm shrink-0">+ Registar Civil</button>
              }
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm whitespace-nowrap">
              <thead class="bg-navy-800 text-slate-300 text-left"><tr><th class="px-4 py-3">Nome</th><th class="px-4 py-3">NSS</th><th class="px-4 py-3">Telemóvel</th><th class="px-4 py-3">Estado</th></tr></thead>
              <tbody>
                @for (c of pagedCivilians(); track c.id) {
                  <tr (click)="civDetails.set(c)" class="border-t border-white/5 hover:bg-white/[0.04] cursor-pointer" title="Ver detalhes do civil">
                    <td class="px-4 py-3 text-white">{{ c.fullName }}</td>
                    <td class="px-4 py-3 font-mono text-gold-400">{{ c.nss }}</td>
                    <td class="px-4 py-3 text-slate-400">{{ c.phone || '—' }}</td>
                    <td class="px-4 py-3"><span class="chip" [class]="civCls(c.status)">{{ c.status }}</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="px-4 py-10 text-center text-slate-500">Nenhum cidadão corresponde à pesquisa.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="filteredCivilians().length" [page]="pgCiv()" [pageSize]="pageSize" (pageChange)="pgCiv.set($event)" />
        </div>

        <!--
          Validação sem supervisão de serviço: o cidadão gera um código no
          portal dele e dita-o ao agente que o está a atender. É a alternativa
          presencial a esperar que alguém do comando apareça.
        -->
        @if (civisPendentes().length) {
          <div class="gov-card p-5 mt-4">
            <h3 class="font-display text-base text-white">Validar cidadão ao balcão</h3>
            <p class="text-sm text-slate-400 mt-0.5 mb-3">
              Não havendo supervisão de serviço, o cidadão gera um código no portal dele e dita-to. Vale
              {{ minutosCodigo }} minutos.
            </p>

            <div class="grid sm:grid-cols-[1fr_auto_auto] gap-2 items-start">
              <select [value]="civAValidar()" (change)="escolherCivAValidar($any($event.target).value)" class="field">
                <option value="">— Cidadão a validar —</option>
                @for (c of civisPendentes(); track c.id) {
                  <option [value]="c.id">{{ c.fullName }} · NSS {{ c.nss }}</option>
                }
              </select>
              <input [value]="codigoValidacao()" (input)="codigoValidacao.set($any($event.target).value)"
                     inputmode="numeric" maxlength="6"
                     class="field text-center font-mono tracking-[0.35em] sm:w-40" placeholder="000000" />
              <button (click)="validarCivilEscolhido()" [disabled]="aValidar() || !civAValidar()"
                      class="btn-gold disabled:opacity-40 disabled:cursor-not-allowed">
                {{ aValidar() ? 'A validar…' : 'Validar' }}
              </button>
            </div>

            @if (validacaoErro()) { <p class="text-sm text-red-300 mt-2">{{ validacaoErro() }}</p> }
            @if (validadoAgora()) { <p class="text-sm text-emerald-300 mt-2">Cidadão validado. Já pode usar o portal.</p> }
          </div>
        }
      }

      <!-- ===================== FÉRIAS / AUSÊNCIAS ===================== -->


      <!-- ===================== BODYCAMS ===================== -->
      @if (section() === 'bodycams') {
        <div class="mb-5">
          <h2 class="font-display text-2xl text-white">Bodycams</h2>
          <p class="text-sm text-slate-400">
            {{ auth.isSupervision()
              ? 'Gravações submetidas por todo o efetivo.'
              : 'Submete aqui as tuas gravações. Vês as tuas e, se és da Investigação, as marcadas como investigação.' }}
          </p>
        </div>

        <div>
          <!-- Lista -->
          <div class="gov-card overflow-hidden">
            <div class="px-5 py-3 border-b border-white/10 flex items-center justify-between gap-2 flex-wrap">
              <h3 class="font-display text-base text-white">
                {{ auth.isSupervision() ? 'Todas as gravações' : 'As minhas gravações' }}
              </h3>
              <button (click)="abrirBodycamForm()" class="btn-gold text-sm shrink-0">+ Submeter Gravação</button>
            </div>
            <div class="divide-y divide-white/5">
              @for (g of bodycamsPorAgente(); track g.nome) {
                <div>
                  <button (click)="alternarAgente(g.nome)"
                          class="w-full flex items-center justify-between gap-3 px-5 py-3 hover:bg-white/[0.03] transition-colors text-left">
                    <div class="flex items-center gap-2 min-w-0">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                           class="text-slate-500 shrink-0 transition-transform"
                           [class.rotate-90]="agenteAberto(g.nome)"><path d="m9 18 6-6-6-6"/></svg>
                      <span class="text-white truncate">{{ g.nome }}</span>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      @if (g.comOcorrencia) {
                        <span class="chip !py-0.5 text-[10px] bg-amber-500/15 text-amber-300 border border-amber-500/30"
                              [title]="g.comOcorrencia + ' com ocorrência associada'">{{ g.comOcorrencia }} c/ ocorrência</span>
                      }
                      <span class="chip !py-0.5 text-[10px] bg-navy-700 text-slate-300 border border-white/10">{{ g.itens.length }}</span>
                    </div>
                  </button>

                  @if (agenteAberto(g.nome)) {
                    <div class="overflow-x-auto border-t border-white/5 bg-navy-950/30">
                      <table class="w-full text-sm">
                        <thead class="bg-navy-800/60 text-slate-400 text-left text-[11px]">
                          <tr>
                            <th class="px-5 py-2">Gravação</th><th class="px-4 py-2">Tipo</th><th class="px-4 py-2">Ocorrência</th>
                            <th class="px-4 py-2 hidden sm:table-cell">Data</th><th class="px-4 py-2 text-right"></th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (b of g.itens; track b.id) {
                            <tr class="border-t border-white/5 hover:bg-white/[0.03] align-top">
                              <td class="px-5 py-3">
                                <button (click)="verBodycam(b)" class="text-left group/bc">
                                  <div class="flex items-center gap-1.5 text-white font-medium group-hover/bc:text-gold-400 transition-colors">
                                    <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" class="shrink-0 text-gold-400"><path d="m23 7-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
                                    {{ b.title || b.fileName || 'Gravação sem título' }}
                                  </div>
                                  <div class="text-[11px] text-slate-500 mt-0.5 truncate max-w-xs">
                                    {{ b.fileUrl ? tamanho(b.fileSize) : b.url }}
                                  </div>
                                </button>
                              </td>
                              <td class="px-4 py-3">
                                <span class="chip !py-0.5 text-[10px]" [class]="tipoBodycamCls(b.kind)">{{ b.kind }}</span>
                              </td>
                              <td class="px-4 py-3">
                                @if (b.hasIncident) {
                                  <span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30">Sim</span>
                                  @if (b.incidentNote) { <div class="text-slate-400 text-xs mt-1 max-w-xs">{{ b.incidentNote }}</div> }
                                } @else {
                                  <span class="text-slate-500">—</span>
                                }
                              </td>
                              <td class="px-4 py-3 text-slate-400 hidden sm:table-cell whitespace-nowrap">{{ b.createdAt ? fmt(b.createdAt) : '—' }}</td>
                              <td class="px-4 py-3 text-right whitespace-nowrap">
                                @if (podeEditarBodycam(b)) {
                                  <button (click)="editarBodycam(b)" class="btn-ghost !py-1 !px-2 text-xs mr-1" title="Editar">Editar</button>
                                }
                                <button (click)="removeBodycam(b)" class="btn-ghost !py-1 !px-2 text-xs hover:!border-red-500/50 hover:!text-red-300" title="Remover">✕</button>
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                </div>
              } @empty {
                <div class="px-4 py-10 text-center text-slate-500">Ainda não há gravações submetidas.</div>
              }
            </div>
          </div>
        </div>
      }

      <!-- ===================== VEÍCULOS ===================== -->
      @if (section() === 'veiculos') {
        <div class="mb-5">
          <h2 class="font-display text-2xl text-white">Veículos</h2>
          <p class="text-sm text-slate-400">Registo automóvel civil. Clica num carro para ver os detalhes e o dono.</p>
        </div>

        <div class="gov-card overflow-hidden">
          <div class="px-5 py-3 border-b border-white/10 flex items-center justify-between gap-2 flex-wrap">
            <h3 class="font-display text-base text-white">Carros ({{ filteredVehicles().length }})</h3>
            <div class="flex items-center gap-2 flex-wrap">
              <input [value]="vehQuery()" (input)="vehQuery.set($any($event.target).value); pgVeh.set(1)" placeholder="Matrícula, viatura ou dono…" class="field !py-1.5 text-sm w-full sm:w-60" />
              <button (click)="openVehicleForm()" class="btn-gold text-sm shrink-0">+ Registar Veículo</button>
            </div>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm whitespace-nowrap">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">Matrícula</th><th class="px-4 py-3">Viatura</th><th class="px-4 py-3">Cor</th><th class="px-4 py-3">Dono</th><th class="px-4 py-3 text-right">Apreensões</th></tr>
              </thead>
              <tbody>
                @for (v of pagedVehicles(); track v.id) {
                  <tr (click)="openVehicle(v)" class="border-t border-white/5 hover:bg-white/[0.04] cursor-pointer" title="Ver detalhes do veículo">
                    <td class="px-4 py-3 font-mono text-gold-400">{{ v.plate }}</td>
                    <td class="px-4 py-3 text-white">{{ vehLabel(v) }}</td>
                    <td class="px-4 py-3 text-slate-400">{{ v.color || '—' }}</td>
                    <td class="px-4 py-3">
                      @if (ownerOf(v); as dono) {
                        <span class="text-white">{{ dono }}</span>
                      } @else {
                        <span class="text-slate-500 italic">Sem dono</span>
                      }
                    </td>
                    <td class="px-4 py-3 text-right">
                      <span class="chip" [class]="v.impoundCount ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' : 'bg-navy-700 text-slate-400 border border-white/10'">{{ v.impoundCount }}</span>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="px-4 py-10 text-center text-slate-500">Nenhum veículo corresponde à pesquisa.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="filteredVehicles().length" [page]="pgVeh()" [pageSize]="pageSize" (pageChange)="pgVeh.set($event)" />
        </div>
      }

      <!-- ============ CONSULTA (páginas públicas embutidas) ============ -->
      @if (section() === 'frota') { <app-fleet /> }
      @if (section() === 'efetivo') { <app-roster-matrix /> }
      @if (section() === 'codigo-penal') { <app-penal-code /> }
    </section>

    <!-- IMAGEM DA FARDA EM GRANDE -->
    @if (uniformImageView(); as img) {
      <div class="fixed inset-0 z-[55] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4" (click)="uniformImageView.set(null)">
        <img [src]="img" class="max-h-[90vh] max-w-full rounded-lg border border-white/10" (click)="$event.stopPropagation()" />
        <button (click)="uniformImageView.set(null)" class="absolute top-4 right-5 text-white text-3xl leading-none">×</button>
      </div>
    }

    <!-- CRIAR CIVIL (modal) -->
    @if (civForm(); as f) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="civForm.set(null)">
        <div class="gov-card w-full max-w-md my-8" (click)="$event.stopPropagation()">
          <div class="p-5 border-b border-white/10 flex items-center justify-between">
            <h3 class="font-display text-lg text-white">Registar novo civil</h3>
            <button (click)="civForm.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-5 space-y-3">
            <div><label class="gov-label">Nome completo</label><input [value]="f.fullName" (input)="f.fullName = $any($event.target).value" class="field mt-1" placeholder="Ex: Carlos Mendes" /></div>
            <div><label class="gov-label">NSS</label><input [value]="f.nss" (input)="f.nss = $any($event.target).value" class="field mt-1" placeholder="Ex: 10023456" /></div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div><label class="gov-label">Data de nascimento <span class="text-slate-500">(opcional)</span></label><input type="date" [value]="f.birthDate" (input)="f.birthDate = $any($event.target).value" class="field mt-1" /></div>
              <div><label class="gov-label">Telemóvel <span class="text-slate-500">(opcional)</span></label><input [value]="f.phone" (input)="f.phone = $any($event.target).value" class="field mt-1" placeholder="Ex: 912 345 678" /></div>
            </div>
            @if (civErr()) { <p class="text-sm text-red-300">{{ civErr() }}</p> }
            <div class="rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2.5 text-xs text-slate-400">
              Password inicial <span class="text-gold-400 font-mono">civil123</span>, de mudança obrigatória no 1.º acesso ao Portal do Cidadão.
              @if (!auth.isSupervision()) {
                <span class="block mt-1 text-amber-300/90">O registo fica a aguardar validação da supervisão — o cidadão só entra no portal depois de validado.</span>
              }
            </div>
          </div>
          <div class="p-5 border-t border-white/10 flex gap-2 justify-end">
            <button (click)="civForm.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="registerCivil()" class="btn-gold">Registar Civil</button>
          </div>
        </div>
      </div>
    }

    <!-- APOIO JURÍDICO (formulário por passos) -->
    @if (formJuridico()) {
      <app-legal-form [pedido]="juridicoEmEdicao()" (fechar)="fecharFormJuridico()" />
    }

    <!-- APOIO JURÍDICO (detalhes) -->
    @if (juridicoAberto(); as r) {
      <div class="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
           (mousedown)="fecharJuridico()">
        <div class="gov-card w-full max-w-2xl my-8" (mousedown)="$event.stopPropagation()">
          <div class="flex items-start justify-between gap-3 px-6 py-4 border-b border-white/10">
            <div class="min-w-0">
              <div class="font-mono text-gold-400 text-sm">{{ r.reference }}</div>
              <h3 class="font-display text-lg text-white truncate">{{ r.subject }}</h3>
              <div class="text-xs text-slate-400 mt-0.5">{{ r.typeNeeded }} · pedido por {{ r.officerName }}</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="chip" [class]="lgCls(r.status)">{{ r.status }}</span>
              <button (click)="fecharJuridico()" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
            </div>
          </div>

          <div class="p-6 space-y-4">
            <div class="grid sm:grid-cols-2 gap-4 text-sm">
              <div><div class="gov-label">Detido</div><div class="text-slate-200 mt-0.5">{{ r.detaineeName || '—' }}{{ r.detaineeNss ? ' · NSS ' + r.detaineeNss : '' }}</div></div>
              <div><div class="gov-label">{{ r.recordKind || 'Processo' }}</div><div class="text-slate-200 mt-0.5">{{ r.recordRef || '—' }}</div></div>
              @if (r.privateLawyerName) {
                <div class="sm:col-span-2"><div class="gov-label">Advogado privado</div><div class="text-gold-400 mt-0.5">{{ r.privateLawyerName }}</div></div>
              }
              @if (r.handledBy) {
                <div class="sm:col-span-2"><div class="gov-label">Tratado por</div><div class="text-slate-200 mt-0.5">{{ r.handledBy }}</div></div>
              }
            </div>

            @if (r.articles.length) {
              <div>
                <div class="gov-label mb-1.5">Crimes imputados</div>
                <div class="flex flex-wrap gap-1">
                  @for (a of r.articles; track a.code) {
                    <span class="chip !py-0.5 text-[10px] bg-navy-800 text-slate-300 border border-white/10">{{ a.code }} · {{ a.title }}</span>
                  }
                </div>
              </div>
            }

            @if (r.details) {
              <div>
                <div class="gov-label mb-1">Detalhes</div>
                <p class="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{{ r.details }}</p>
              </div>
            }

            <!-- Conversa: agente, supervisão e foro no mesmo sítio -->
            <div class="border-t border-white/10 pt-4">
              <div class="gov-label mb-2">Conversa com o foro</div>
              <app-chat-thread [messages]="r.messages" [side]="meuLadoJuridico()" [altura]="280"
                               (send)="data.mensagemJuridico(r.id, $event.body, $event.imageUrl)"
                               placeholder="Escreve ao advogado ou procurador…"
                               vazio="Ainda não falaram sobre este pedido." />
            </div>
          </div>

          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10 flex-wrap">
            @if (podeMexerNoJuridico(r)) {
              <button (click)="editarJuridico(r)" class="btn-ghost">Editar</button>
              <button (click)="apagarJuridico(r)" class="btn-ghost !text-red-300 hover:!border-red-500/40">Eliminar</button>
            }
            <button (click)="fecharJuridico()" class="btn-ghost">Fechar</button>
          </div>
        </div>
      </div>
    }

    <!-- EQUIPAMENTO (formulário por passos) -->
    @if (formEquipamento()) {
      <app-asset-form (fechar)="formEquipamento.set(false)" />
    }

    <!-- MANUAIS (modal, supervisão) -->
    @if (manuais(); as lista) {
      <div class="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto"
           (mousedown)="manuais.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (mousedown)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div>
              <h3 class="font-display text-lg text-white">Manuais do departamento</h3>
              <p class="text-[11px] text-slate-500">Links de Google Docs partilhados com "qualquer pessoa com o link".</p>
            </div>
            <button (click)="manuais.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
          </div>

          <div class="p-6 space-y-4">
            @for (m of lista; track $index) {
              <div class="rounded-lg border border-white/10 p-3 space-y-2">
                <div class="flex items-center gap-2">
                  <input [value]="m.name" (input)="mudarManual($index, 'name', $any($event.target).value)"
                         class="field !py-1.5 text-sm flex-1" placeholder="Nome do manual" />
                  <button (click)="tirarManual($index)" class="acao-icone hover:!border-red-500/50 hover:!text-red-300" title="Remover">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
                    </svg>
                  </button>
                </div>
                <input [value]="m.url" (input)="mudarManual($index, 'url', $any($event.target).value)"
                       class="field !py-1.5 text-xs font-mono" placeholder="https://docs.google.com/document/d/…" />
              </div>
            }

            <button (click)="juntarManual()" class="btn-ghost !py-1.5 text-xs w-full justify-center">+ Novo manual</button>
            @if (erroManuais()) { <p class="text-sm text-red-300">{{ erroManuais() }}</p> }
          </div>

          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="manuais.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="guardarManuais()" [disabled]="aGuardarManuais()" class="btn-gold">
              {{ aGuardarManuais() ? 'A guardar…' : 'Guardar' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- MEDIDA DE COAÇÃO (modal) -->
    @if (coacaoDetalhe(); as m) {
      <div class="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
           (mousedown)="coacaoAberta.set(null)">
        <div class="gov-card w-full max-w-2xl my-8" (mousedown)="$event.stopPropagation()">
          <div class="flex items-start justify-between gap-3 px-6 py-4 border-b border-white/10">
            <div class="min-w-0">
              <div class="gov-label">Medida de coação</div>
              <h3 class="font-display text-lg text-white mt-0.5">{{ m.civilianName }}</h3>
              <div class="text-xs text-slate-400 mt-0.5">NSS {{ m.nss }} · {{ m.kind }}</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="chip" [class]="coacaoCls(m.status)">{{ m.status }}</span>
              <button (click)="coacaoAberta.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
            </div>
          </div>

          <div class="p-6 space-y-4">
            <div class="grid sm:grid-cols-2 gap-4 text-sm">
              <div><div class="gov-label">Período</div><div class="text-slate-200 mt-0.5">{{ fmtDia(m.startDate) }} a {{ fmtDia(m.endDate) }}</div></div>
              <div><div class="gov-label">Frequência</div><div class="text-slate-200 mt-0.5">{{ m.frequency }}</div></div>
              <div><div class="gov-label">Processo</div><div class="text-slate-200 mt-0.5">{{ m.process || '—' }}</div></div>
              <div><div class="gov-label">Aplicada por</div><div class="text-slate-200 mt-0.5">{{ m.createdBy }}</div></div>
              @if (m.closedBy) {
                <div class="sm:col-span-2"><div class="gov-label">Encerrada por</div><div class="text-slate-200 mt-0.5">{{ m.closedBy }}</div></div>
              }
            </div>

            @if (m.notes) {
              <div>
                <div class="gov-label mb-1">Observações</div>
                <p class="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{{ m.notes }}</p>
              </div>
            }

            <app-coercion-calendar [measure]="m" />

            @if (m.checkins.length) {
              <div>
                <div class="gov-label mb-2">Apresentações registadas</div>
                <div class="flex flex-wrap gap-1.5">
                  @for (c of m.checkins; track c.id) {
                    <button (click)="removerApresentacao(m, c.day)"
                            class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:!border-red-500/50"
                            [title]="'Registada por ' + c.registeredBy + ' — clica para remover'">{{ fmtDia(c.day) }}</button>
                  }
                </div>
              </div>
            }
          </div>

          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10 flex-wrap">
            @if (m.status === 'Ativa') {
              <button (click)="registarApresentacao(m)" [disabled]="apresentouHoje(m)"
                      class="btn-gold disabled:opacity-40 disabled:cursor-not-allowed">
                {{ apresentouHoje(m) ? 'Já se apresentou hoje' : 'Registar apresentação de hoje' }}
              </button>
              <button (click)="encerrarCoacao(m, 'Concluída')" class="btn-ghost hover:!border-emerald-500/50 hover:!text-emerald-300">Concluir</button>
            }
            <button (click)="coacaoAberta.set(null)" class="btn-ghost">Fechar</button>
          </div>
        </div>
      </div>
    }

    <!-- PEDIDO DE APOIO A EVENTO (modal) -->
    @if (eventoAberto(); as e) {
      <div class="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
           (mousedown)="fecharEvento()">
        <div class="gov-card w-full max-w-3xl my-8" (mousedown)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div class="min-w-0">
              <div class="font-mono text-gold-400 text-sm">{{ e.reference }}</div>
              <h3 class="font-display text-lg text-white truncate">{{ e.title }}</h3>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="chip" [class]="eventoCls(e.status)">{{ e.status }}</span>
              <button (click)="fecharEvento()" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
            </div>
          </div>

          <div class="p-6 space-y-4">
            <div class="grid sm:grid-cols-2 gap-3 text-sm">
              <div><div class="gov-label">Requerente</div><div class="text-slate-200 mt-0.5">{{ e.civilianName }} · NSS {{ e.nss }}</div></div>
              <div><div class="gov-label">Contacto</div><div class="text-slate-200 mt-0.5">{{ e.contact || '—' }}</div></div>
              <div><div class="gov-label">Tipo</div><div class="text-slate-200 mt-0.5">{{ e.kind }}</div></div>
              <div><div class="gov-label">Pessoas esperadas</div><div class="text-slate-200 mt-0.5">{{ e.expectedPeople ?? '—' }}</div></div>
              <div><div class="gov-label">Início</div><div class="text-slate-200 mt-0.5">{{ fmt(e.startsAt) }}</div></div>
              <div><div class="gov-label">Fim</div><div class="text-slate-200 mt-0.5">{{ e.endsAt ? fmt(e.endsAt) : '—' }}</div></div>
              <div class="sm:col-span-2"><div class="gov-label">Local</div><div class="text-slate-200 mt-0.5">{{ e.location }}</div></div>
            </div>

            <div>
              <div class="gov-label mb-1">Plano do evento</div>
              <p class="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{{ e.plan }}</p>
            </div>

            @if (e.needs) {
              <div>
                <div class="gov-label mb-1">Apoio pedido</div>
                <p class="text-sm text-slate-200 leading-relaxed whitespace-pre-line">{{ e.needs }}</p>
              </div>
            }

            @if (e.photos.length) {
              <div>
                <div class="gov-label mb-2">Fotografias</div>
                <div class="flex flex-wrap gap-2">
                  @for (foto of e.photos; track $index) {
                    <button (click)="fotoAmpliada.set(foto)" class="block">
                      <img [src]="foto" alt="" class="w-32 h-24 object-cover rounded-lg border border-white/10 hover:opacity-90 transition-opacity" />
                    </button>
                  }
                </div>
              </div>
            }

            @if (e.decisionNote) {
              <div class="rounded-lg border border-white/10 bg-navy-950/60 p-3">
                <div class="gov-label mb-1">Decisão · {{ e.reviewedBy }}</div>
                <p class="text-sm text-slate-200">{{ e.decisionNote }}</p>
              </div>
            }

            <!-- Conversa com o requerente -->
            <div class="border-t border-white/10 pt-4">
              <div class="gov-label mb-2">Conversa com o requerente</div>
              <app-chat-thread [messages]="e.messages" side="Supervisão" [altura]="300"
                               (send)="data.mensagemEvento(e.id, $event.body, $event.imageUrl)"
                               placeholder="Escreve ao requerente…"
                               vazio="Ainda não falaram sobre este pedido." />
            </div>
          </div>

          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10 flex-wrap">
            @if (e.status === 'Aprovado') {
              <button (click)="autorizacao(e)" class="btn-ghost">Descarregar autorização</button>
            }
            @if (auth.isSupervision() && e.status === 'Pendente') {
              <button (click)="decidirEvento(e, 'Recusado')" class="btn-ghost !text-red-300 hover:!border-red-500/40">Recusar</button>
              <button (click)="decidirEvento(e, 'Aprovado')" class="btn-gold">Aprovar e pôr no calendário</button>
            }
            <button (click)="fecharEvento()" class="btn-ghost">Fechar</button>
          </div>
        </div>
      </div>
    }

    @if (fotoAmpliada(); as img) {
      <div class="fixed inset-0 z-[70] bg-black/85 grid place-items-center p-4" (click)="fotoAmpliada.set(null)">
        <img [src]="img" alt="" class="max-h-[90vh] max-w-full rounded-lg border border-white/10" (click)="$event.stopPropagation()" />
      </div>
    }

    <!-- SUBMETER BODYCAM (modal) -->
    @if (bcForm()) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="bcForm.set(false)">
        <div class="gov-card w-full max-w-md my-8" (click)="$event.stopPropagation()">
          <div class="p-5 border-b border-white/10 flex items-center justify-between">
            <h3 class="font-display text-lg text-white">{{ bcEditar() ? 'Editar gravação' : 'Submeter gravação' }}</h3>
            <button (click)="bcForm.set(false)" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
          </div>
          <div class="p-5 space-y-4">
            <div>
              <label class="gov-label">Tipo de gravação</label>
              <div class="grid grid-cols-3 gap-1.5 mt-1">
                @for (k of tiposBodycam; track k) {
                  <button type="button" (click)="bcKind.set(k)" class="chip cursor-pointer justify-center text-center leading-tight !py-1.5"
                          [class]="bcKind() === k ? 'bg-gold-500 text-navy-950 border border-gold-500' : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">{{ k }}</button>
                }
              </div>
              <p class="text-[11px] text-slate-500 mt-1.5">
                {{ bcKind() === 'Investigação'
                  ? 'Fica visível para os agentes da Unidade de Investigação.'
                  : bcKind() === 'Assuntos Internos'
                    ? 'Só a supervisão a vê.'
                    : 'Vês tu e a supervisão.' }}
              </p>
            </div>

            <div>
              <label class="gov-label">Título</label>
              <input [value]="bcTitle()" (input)="bcTitle.set($any($event.target).value)" class="field mt-1"
                     placeholder="Ex.: Perseguição na Route 68" />
            </div>

            <!-- Link ou ficheiro -->
            <div class="flex gap-2">
              <button type="button" (click)="bcModo.set('link')" class="chip cursor-pointer flex-1 justify-center"
                      [class]="bcModo() === 'link' ? 'bg-gold-500 text-navy-950 border border-gold-500' : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">Link</button>
              <button type="button" (click)="bcModo.set('ficheiro')" class="chip cursor-pointer flex-1 justify-center"
                      [class]="bcModo() === 'ficheiro' ? 'bg-gold-500 text-navy-950 border border-gold-500' : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">Ficheiro de vídeo</button>
            </div>

            @if (bcModo() === 'link') {
              <div>
                <label class="gov-label">Link da gravação</label>
                <input [value]="bcUrl()" (input)="bcUrl.set($any($event.target).value)" class="field mt-1"
                       placeholder="https://medal.tv/… ou https://outplayed.tv/…" />
              </div>
            } @else {
              <div>
                <label class="gov-label">Ficheiro de vídeo <span class="text-slate-500">(MP4, WebM ou MOV · máx. 128 MB)</span></label>
                <input type="file" accept="video/mp4,video/webm,video/quicktime" (change)="escolherVideo($event)"
                       class="field mt-1 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-navy-700 file:text-slate-200 file:text-xs" />
                @if (bcUploading()) { <p class="text-xs text-slate-400 mt-1">A enviar… isto pode demorar em ficheiros grandes.</p> }
                @if (bcFile(); as f) { <p class="text-xs text-emerald-300 mt-1">{{ f.name }} · {{ tamanho(f.size) }}</p> }
              </div>
            }

            <div>
              <label class="gov-label">Existe algum incidente ou relatório associado?</label>
              <div class="flex gap-2 mt-1">
                <button type="button" (click)="bcHasInc.set(false)" class="chip cursor-pointer"
                        [class]="!bcHasInc() ? 'bg-gold-500 text-navy-950 border border-gold-500' : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">Não</button>
                <button type="button" (click)="bcHasInc.set(true)" class="chip cursor-pointer"
                        [class]="bcHasInc() ? 'bg-gold-500 text-navy-950 border border-gold-500' : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">Sim</button>
              </div>
            </div>
            @if (bcHasInc()) {
              <div>
                <label class="gov-label">Qual? Referência ou descrição</label>
                <textarea [value]="bcNote()" (input)="bcNote.set($any($event.target).value)" rows="3" class="field mt-1"
                          placeholder="Ex: perseguição na Route 68, queixa #123…"></textarea>
              </div>
            }
            @if (bcErr()) { <p class="text-sm text-red-300">{{ bcErr() }}</p> }
          </div>
          <div class="p-5 border-t border-white/10 flex gap-2 justify-end">
            <button (click)="bcForm.set(false)" class="btn-ghost">Cancelar</button>
            <button (click)="submitBodycam()" [disabled]="bcUploading()" class="btn-gold">{{ bcEditar() ? 'Guardar' : 'Submeter' }}</button>
          </div>
        </div>
      </div>
    }

    <!-- VER GRAVAÇÃO (modal) -->
    @if (bcView(); as b) {
      <div class="fixed inset-0 z-[55] bg-black/80 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto" (click)="bcView.set(null)">
        <div class="gov-card w-full max-w-3xl my-8" (click)="$event.stopPropagation()">
          <div class="p-5 border-b border-white/10 flex items-start justify-between gap-4">
            <div class="min-w-0">
              <h3 class="font-display text-lg text-white truncate">{{ b.title || b.fileName || 'Gravação de bodycam' }}</h3>
              <div class="text-sm text-gold-400 mt-0.5">
                {{ b.officerName }}
                <span class="chip !py-0.5 text-[10px] ml-2" [class]="tipoBodycamCls(b.kind)">{{ b.kind }}</span>
              </div>
            </div>
            <button (click)="bcView.set(null)" class="text-slate-400 hover:text-white text-2xl leading-none">&times;</button>
          </div>

          <div class="p-5 space-y-4">
            @if (b.fileUrl) {
              <video [src]="b.fileUrl" controls preload="metadata" class="w-full rounded-lg bg-black max-h-[60vh]"></video>
            } @else {
              @if (embedUrl(b); as emb) {
                <div class="relative w-full rounded-lg overflow-hidden bg-black" style="padding-top:56.25%">
                  <iframe [src]="emb" class="absolute inset-0 w-full h-full" frameborder="0" allowfullscreen
                          referrerpolicy="no-referrer"></iframe>
                </div>
              } @else {
                <p class="text-sm text-slate-400">Esta gravação está alojada fora do portal e não permite pré-visualização aqui.</p>
              }
            }

            @if (b.url) {
              <a [href]="b.url" target="_blank" rel="noopener noreferrer" class="text-xs text-slate-400 hover:text-gold-400 break-all">Abrir no site original ↗</a>
            }

            <div class="grid sm:grid-cols-2 gap-4 text-sm pt-2 border-t border-white/10">
              <div><div class="gov-label">Submetida</div><div class="text-white mt-1">{{ b.createdAt ? fmt(b.createdAt) : '—' }}</div></div>
              <div>
                <div class="gov-label">Ocorrência associada</div>
                <div class="text-white mt-1">{{ b.hasIncident ? (b.incidentNote || 'Sim') : 'Não' }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- REGISTAR VEÍCULO (modal) -->
    @if (vehForm(); as f) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="vehForm.set(null)">
        <div class="gov-card w-full max-w-md my-8" (click)="$event.stopPropagation()">
          <div class="p-5 border-b border-white/10 flex items-center justify-between">
            <h3 class="font-display text-lg text-white">Registar veículo</h3>
            <button (click)="vehForm.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-5 space-y-3">
            <div><label class="gov-label">Matrícula</label><input [value]="f.plate" (input)="f.plate = $any($event.target).value" class="field mt-1 font-mono" placeholder="Ex: AA-11-BB" /></div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div><label class="gov-label">Marca</label><input [value]="f.make" (input)="f.make = $any($event.target).value" class="field mt-1" placeholder="Ex: Vapid" /></div>
              <div><label class="gov-label">Modelo</label><input [value]="f.model" (input)="f.model = $any($event.target).value" class="field mt-1" placeholder="Ex: Retinue" /></div>
            </div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div><label class="gov-label">Cor</label><input [value]="f.color" (input)="f.color = $any($event.target).value" class="field mt-1" placeholder="Ex: Azul" /></div>
              <div>
                <label class="gov-label">Dono <span class="text-slate-500">(opcional)</span></label>
                <input [value]="f.ownerNss" (input)="f.ownerNss = $any($event.target).value" class="field mt-1" placeholder="NSS do civil" [attr.list]="'vehOwnerNss'" />
                <datalist id="vehOwnerNss">@for (c of data.civilians(); track c.id) { <option [value]="c.nss">{{ c.fullName }}</option> }</datalist>
              </div>
            </div>
            <div><label class="gov-label">Observações <span class="text-slate-500">(opcional)</span></label><textarea [value]="f.notes" (input)="f.notes = $any($event.target).value" rows="3" class="field mt-1" placeholder="Notas sobre este veículo…"></textarea></div>
            @if (vehErr()) { <p class="text-sm text-red-300">{{ vehErr() }}</p> }
          </div>
          <div class="p-5 border-t border-white/10 flex gap-2 justify-end">
            <button (click)="vehForm.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveVehicle()" class="btn-gold">Registar Veículo</button>
          </div>
        </div>
      </div>
    }

    <!-- VER RELATÓRIO DE PATRULHA -->
    @if (patrolView(); as r) {
      <app-patrol-report-details [report]="r" (close)="patrolView.set(null)" />
    }

    <!-- DETALHES DO VEÍCULO (modal partilhado) -->
    @if (vehDetails(); as v) {
      <app-vehicle-details [vehicle]="v" (close)="vehDetails.set(null)" (openOwner)="showOwner($event)" />
    }

    <!-- DETALHES DO CIVIL (modal partilhado) -->
    @if (civDetails(); as c) {
      <app-civilian-details [civilian]="c" (close)="civDetails.set(null)" />
    }

    <!-- FARDAMENTO MODAL -->
    @if (uniformDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto" (click)="uniformDraft.set(null)">
        <div class="gov-card w-full max-w-3xl my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">{{ d.id ? 'Editar fardamento' : 'Novo fardamento' }}</h3>
            <button (click)="uniformDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-5">
            <div><label class="gov-label">Título do tópico</label><input [value]="d.title" (input)="d.title = $any($event.target).value" class="field mt-1" placeholder="Ex: Farda de Agente — Manga Cumprida" /></div>

            <div>
              <label class="gov-label">Aplica-se a (patentes)</label>
              <div class="flex flex-wrap gap-1.5 mt-1">
                @for (r of ranks; track r) {
                  <button type="button" (click)="toggleUniformTarget(r)" class="chip cursor-pointer" [class]="d.targets.includes(r) ? 'bg-gold-500 text-navy-950 border border-gold-500' : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40'">{{ r }}</button>
                }
              </div>
              <input [value]="extraTargetsText(d)" (input)="setExtraTargets(d, $any($event.target).value)" class="field mt-2 text-sm" placeholder="Unidades/grupos extra (separados por vírgula): Tática, MIKE, Alpha" />
              <p class="text-xs text-slate-500 mt-1">Deixa tudo vazio para que se aplique a todos os agentes.</p>
            </div>

            <div>
              <label class="gov-label">Imagem da farda</label>
              <input type="file" accept="image/*" (change)="onUniformImage($event)" class="field mt-1 text-sm file:mr-3 file:rounded file:border-0 file:bg-navy-800 file:text-slate-200 file:px-3 file:py-1" />
              @if (d.imageUrl) {
                <div class="mt-2 relative inline-block">
                  <img [src]="d.imageUrl" class="max-h-48 rounded-lg border border-white/10" />
                  <button type="button" (click)="clearUniformImage()" class="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-red-600 text-white text-sm leading-none">×</button>
                </div>
              } @else {
                <p class="text-xs text-slate-500 mt-1">Opcional. Ajuda os agentes a identificarem a farda.</p>
              }
            </div>

            <div>
              <div class="flex items-center justify-between mb-1">
                <label class="gov-label">Itens (categoria · modelo/textura masculino e feminino)</label>
                <button type="button" (click)="addUniformItem(d)" class="btn-ghost !py-1 !px-2 text-xs">+ Linha</button>
              </div>
              <div class="overflow-x-auto rounded-lg border border-white/10">
                <table class="w-full text-xs">
                  <thead class="bg-navy-800 text-slate-300 text-left">
                    <tr>
                      <th class="px-2 py-2">Categoria</th>
                      <th class="px-2 py-2">♂ Modelo</th><th class="px-2 py-2">♂ Textura</th>
                      <th class="px-2 py-2">♀ Modelo</th><th class="px-2 py-2">♀ Textura</th>
                      <th class="px-2 py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (it of d.items; track $index) {
                      <tr class="border-t border-white/5">
                        <td class="px-1 py-1"><input [value]="it.category" (input)="it.category = $any($event.target).value" class="field !py-1 !px-2 text-xs" placeholder="Camisa" /></td>
                        <td class="px-1 py-1"><input [value]="it.maleModel" (input)="it.maleModel = $any($event.target).value" class="field !py-1 !px-2 text-xs font-mono" /></td>
                        <td class="px-1 py-1"><input [value]="it.maleTexture" (input)="it.maleTexture = $any($event.target).value" class="field !py-1 !px-2 text-xs font-mono" /></td>
                        <td class="px-1 py-1"><input [value]="it.femaleModel" (input)="it.femaleModel = $any($event.target).value" class="field !py-1 !px-2 text-xs font-mono" /></td>
                        <td class="px-1 py-1"><input [value]="it.femaleTexture" (input)="it.femaleTexture = $any($event.target).value" class="field !py-1 !px-2 text-xs font-mono" /></td>
                        <td class="px-1 py-1 text-center"><button type="button" (click)="removeUniformItem(d, $index)" class="text-red-300 hover:text-red-200 text-base leading-none">×</button></td>
                      </tr>
                    } @empty {
                      <tr><td colspan="6" class="px-3 py-3 text-center text-slate-500">Sem itens. Usa "+ Linha".</td></tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <div><label class="gov-label">Observações</label><textarea [value]="d.notes" (input)="d.notes = $any($event.target).value" rows="2" class="field mt-1 text-sm" placeholder="Ex: Podem alterar o cinto, coldre e colete. Verificar primeiro com um superior."></textarea></div>
            @if (uniformErr()) { <p class="text-sm text-red-300">{{ uniformErr() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="uniformDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveUniform()" class="btn-gold">{{ d.id ? 'Guardar' : 'Adicionar' }}</button>
          </div>
        </div>
      </div>
    }

    <!-- CÓDIGO MODAL -->
    @if (codeDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="codeDraft.set(null)">
        <div class="gov-card w-full max-w-md my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">{{ d.id ? 'Editar código' : 'Novo código' }}</h3>
            <button (click)="codeDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div>
              <label class="gov-label">Categoria</label>
              <input [value]="d.category" (input)="d.category = $any($event.target).value" class="field mt-1" list="codeCats" placeholder="Ex: Códigos 10" />
              <datalist id="codeCats">@for (c of codeCategories(); track c) { <option [value]="c"></option> }</datalist>
            </div>
            <div class="grid grid-cols-3 gap-3">
              <div><label class="gov-label">Código</label><input [value]="d.code" (input)="d.code = $any($event.target).value" class="field mt-1" placeholder="10-80" /></div>
              <div class="col-span-2"><label class="gov-label">Significado</label><input [value]="d.meaning" (input)="d.meaning = $any($event.target).value" class="field mt-1" placeholder="Perseguição em curso" /></div>
            </div>
            @if (codeErr()) { <p class="text-sm text-red-300">{{ codeErr() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="codeDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveCode()" class="btn-gold">{{ d.id ? 'Guardar' : 'Adicionar' }}</button>
          </div>
        </div>
      </div>
    }

    <!-- MOP EDIT MODAL -->
    @if (mopDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="mopDraft.set(null)">
        <div class="gov-card w-full max-w-2xl my-8 max-h-[90vh] overflow-y-auto" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">{{ d.id ? 'Editar secção' : 'Nova secção' }}</h3>
            <button (click)="mopDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div><label class="gov-label">Título da secção</label><input [value]="d.title" (input)="d.title = $any($event.target).value" class="field mt-1" placeholder="Ex: Processo de Detenção" /></div>
            <div>
              <label class="gov-label">Texto</label>
              <div class="flex flex-wrap gap-1.5 mt-1 mb-1">
                <button type="button" (click)="mopFormat('bold')" class="btn-ghost !py-1 !px-2 text-xs font-bold" title="Negrito">N</button>
                <button type="button" (click)="mopFormat('italic')" class="btn-ghost !py-1 !px-2 text-xs italic" title="Itálico">I</button>
                <button type="button" (click)="mopFormat('h2')" class="btn-ghost !py-1 !px-2 text-xs" title="Título">Título</button>
                <button type="button" (click)="mopFormat('h3')" class="btn-ghost !py-1 !px-2 text-xs" title="Subtítulo">Subtítulo</button>
                <button type="button" (click)="mopFormat('list')" class="btn-ghost !py-1 !px-2 text-xs" title="Lista">• Lista</button>
              </div>
              <textarea id="mopBodyInput" [value]="d.body" (input)="d.body = $any($event.target).value" rows="12" class="field text-sm" placeholder="Escreve o conteúdo. Usa a barra acima ou Markdown: **negrito**, *itálico*, ## Título, ### Subtítulo, - lista."></textarea>
              <p class="text-xs text-slate-500 mt-1">Formatação: <span class="font-mono">**negrito**</span>, <span class="font-mono">*itálico*</span>, <span class="font-mono">## Título</span>, <span class="font-mono">### Subtítulo</span>, <span class="font-mono">-</span> para listas.</p>
            </div>
            @if (d.body.trim()) {
              <div>
                <label class="gov-label">Pré-visualização</label>
                <div class="mop-body text-slate-300 text-sm leading-relaxed mt-1 rounded-lg border border-white/10 bg-navy-950/40 p-4 max-h-56 overflow-y-auto" [innerHTML]="mopHtml(d.body)"></div>
              </div>
            }
            @if (mopErr()) { <p class="text-sm text-red-300">{{ mopErr() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="mopDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveMopSection()" class="btn-gold">{{ d.id ? 'Guardar' : 'Adicionar' }}</button>
          </div>
        </div>
      </div>
    }

    <!-- EXAM MODAL -->
    @if (examDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="examDraft.set(null)">
        <div class="gov-card w-full max-w-md my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">Marcar Exame para Agente I</h3>
            <button (click)="examDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div><label class="gov-label">Data e hora preferida</label><input type="datetime-local" [value]="d.preferredAt" (input)="d.preferredAt = $any($event.target).value" class="field mt-1" /></div>
            <div><label class="gov-label">Notas (opcional)</label><textarea [value]="d.notes" (input)="d.notes = $any($event.target).value" rows="3" class="field mt-1" placeholder="Disponibilidade, observações…"></textarea></div>
            @if (examErr()) { <p class="text-sm text-red-300">{{ examErr() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="examDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="submitExam()" class="btn-gold">Marcar Exame</button>
          </div>
        </div>
      </div>
    }

    <!-- TRAINING DETAIL MODAL -->
    @if (trainingLive(); as t) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="trainingView.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="flex items-start justify-between gap-3 px-6 py-4 border-b border-white/10">
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="font-display text-lg text-white">{{ t.title }}</h3>
                <span class="chip bg-navy-700 text-slate-200 border border-white/10">{{ eventKindLabel(t) }}</span>
                <span class="chip" [class]="trainingCls(t.status)">{{ t.status }}</span>
              </div>
              <div class="text-xs text-slate-400 mt-1">{{ fmt(t.scheduledAt) }}{{ t.location ? ' · ' + t.location : '' }}</div>
            </div>
            <button (click)="trainingView.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4 text-sm">
            @if (t.description) { <div><div class="gov-label mb-1">Descrição</div><p class="text-slate-300 whitespace-pre-line">{{ t.description }}</p></div> }
            <div class="grid grid-cols-2 gap-4">
              <div><div class="gov-label">Proposta por</div><div class="text-slate-200 mt-1">{{ t.proposedBy }}</div></div>
              @if (t.kind === 'Reunião' && t.origin === 'Justiça') {
                <div><div class="gov-label">Dept. de Justiça</div><div class="text-slate-200 mt-1">{{ legalNames(t) }}</div></div>
              } @else {
                <div><div class="gov-label">Convocados</div><div class="text-slate-200 mt-1">{{ participantsLabel(t) }}</div></div>
              }
            </div>
            @if (t.kind === 'Reunião' && t.origin === 'Agentes' && t.status === 'Sugerida') {
              <div class="text-xs text-amber-300">A aguardar confirmação do Departamento de Justiça.</div>
            }
            @if (t.handledBy) { <div class="text-xs text-slate-500">Tratada por {{ t.handledBy }}</div> }

            <!-- Presença do agente (formações e reuniões entre agentes) -->
            @if (hasAttendance(t) && (t.status === 'Aceite' || t.origin === 'Interna') && t.status !== 'Recusada' && isConvened(t)) {
              <div class="rounded-lg border border-white/10 bg-navy-950/40 p-3">
                <div class="gov-label mb-2">{{ t.origin === 'Interna' ? 'Tens disponibilidade?' : 'Vais participar?' }}</div>
                <div class="flex gap-2">
                  <button (click)="markAttendance(t, true)" class="btn-ghost !py-1.5 text-xs flex-1 justify-center" [class]="myAttendance(t) === 'Vai' ? '!border-emerald-500/60 !text-emerald-300' : ''">Vou ✓</button>
                  <button (click)="markAttendance(t, false)" class="btn-ghost !py-1.5 text-xs flex-1 justify-center" [class]="myAttendance(t) === 'Não vai' ? '!border-red-500/60 !text-red-300' : ''">Não vou ✕</button>
                </div>
              </div>
            }

            <!-- Quem confirmou -->
            @if (hasAttendance(t)) {
              <div class="rounded-lg border border-white/10 overflow-hidden">
                <div class="px-3 py-2 bg-navy-800 text-xs font-display text-white">Confirmações ({{ goingCount(t) }})</div>
                <div class="p-3 space-y-2">
                  <div>
                    <div class="text-[11px] uppercase tracking-wide text-emerald-400 mb-1">Vão ({{ goingList(t).length }})</div>
                    @if (goingList(t).length) {
                      <div class="flex flex-wrap gap-1.5">
                        @for (n of goingList(t); track n) {
                          <span class="chip bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px]">{{ n }}</span>
                        }
                      </div>
                    } @else {
                      <div class="text-xs text-slate-500">Ainda ninguém confirmou.</div>
                    }
                  </div>
                  @if (notGoingList(t).length) {
                    <div>
                      <div class="text-[11px] uppercase tracking-wide text-red-400 mb-1">Não vão ({{ notGoingList(t).length }})</div>
                      <div class="flex flex-wrap gap-1.5">
                        @for (n of notGoingList(t); track n) {
                          <span class="chip bg-red-500/15 text-red-300 border border-red-500/30 text-[11px]">{{ n }}</span>
                        }
                      </div>
                    </div>
                  }
                  @if (awaitingList(t).length) {
                    <div>
                      <div class="text-[11px] uppercase tracking-wide text-slate-500 mb-1">Sem resposta ({{ awaitingList(t).length }})</div>
                      <div class="flex flex-wrap gap-1.5">
                        @for (n of awaitingList(t); track n) {
                          <span class="chip bg-navy-800 text-slate-400 border border-white/10 text-[11px]">{{ n }}</span>
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            }
          </div>
          @if (canAcceptRefuse(t) || canManageEvent(t)) {
            <div class="flex flex-wrap justify-end gap-2 px-6 py-4 border-t border-white/10">
              @if (canAcceptRefuse(t)) {
                <button (click)="approveTraining(t, false)" class="btn-ghost hover:!border-red-500/50 hover:!text-red-300">Recusar</button>
                <button (click)="approveTraining(t, true)" class="btn-gold">Aceitar</button>
              }
              @if (canManageEvent(t)) {
                <button (click)="removeTraining(t)" class="btn-ghost hover:!border-red-500/50 hover:!text-red-300">Eliminar</button>
              }
            </div>
          }
        </div>
      </div>
    }

    <!-- TRAINING SUGGEST MODAL -->

    <!-- TRAINING MODAL -->
    @if (trainingDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="trainingDraft.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">{{ draftTitle() }}</h3>
            <button (click)="trainingDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            @if (d.kind === 'Briefing') {
              <div class="rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs text-sky-200">Este briefing entra imediatamente no calendário de <strong>todos os agentes</strong>.</div>
            } @else if (d.kind === 'Reunião' && d.internal) {
              <div class="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-200">A reunião entra no calendário dos agentes convidados, que confirmam a disponibilidade. Só quem for convidado a vê.</div>
            } @else if (d.kind === 'Reunião') {
              <div class="rounded-lg border border-gold-500/20 bg-gold-500/5 p-3 text-xs text-gold-200">A reunião fica no teu calendário e aguarda a confirmação do Departamento de Justiça.</div>
            }
            <div><label class="gov-label">Título</label><input [value]="d.title" (input)="d.title = $any($event.target).value" class="field mt-1" [placeholder]="d.kind === 'Reunião' ? 'Ex: Reunião de coordenação de casos' : d.kind === 'Briefing' ? 'Ex: Briefing operacional' : 'Ex: Formação de Condução Táctica'" /></div>
            <div class="grid grid-cols-2 gap-3">
              <div><label class="gov-label">Data e hora</label><input type="datetime-local" [value]="d.scheduledAt" (input)="d.scheduledAt = $any($event.target).value" class="field mt-1" /></div>
              <div><label class="gov-label">Local (opcional)</label><input [value]="d.location" (input)="d.location = $any($event.target).value" class="field mt-1" placeholder="Ex: Sala de reuniões" /></div>
            </div>
            <div><label class="gov-label">Descrição</label><textarea [value]="d.description" (input)="d.description = $any($event.target).value" rows="3" class="field mt-1" placeholder="Detalhes…"></textarea></div>

            @if (d.kind === 'Reunião' && d.internal) {
              <div>
                <label class="gov-label block">Convidar agentes</label>
                <div class="flex flex-wrap gap-2 mt-1 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-navy-950/40 p-3">
                  @for (o of otherOfficers(); track o.id) {
                    <label class="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition-colors"
                           [class]="d.participants.includes(o.name) ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-white/10 text-slate-300 hover:border-white/20'">
                      <input type="checkbox" [checked]="d.participants.includes(o.name)" (change)="toggleDraftParticipant(o.name)" class="accent-gold-500 w-4 h-4" />
                      {{ o.name }}
                    </label>
                  }
                </div>
                <p class="text-xs text-slate-500 mt-1">Ficas automaticamente incluído na reunião.</p>
              </div>
            } @else if (d.kind === 'Reunião') {
              <div>
                <label class="gov-label block">Convidar do Departamento de Justiça</label>
                <div class="flex flex-wrap gap-2 mt-1 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-navy-950/40 p-3">
                  @for (l of validLegals(); track l.id) {
                    <label class="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition-colors"
                           [class]="d.legalParticipants.includes(l.barNumber) ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-white/10 text-slate-300 hover:border-white/20'">
                      <input type="checkbox" [checked]="d.legalParticipants.includes(l.barNumber)" (change)="toggleDraftLegal(l.barNumber)" class="accent-gold-500 w-4 h-4" />
                      {{ l.fullName }} <span class="text-slate-500">· {{ l.type }}</span>
                    </label>
                  } @empty {
                    <span class="text-xs text-slate-500">Não há advogados/procuradores validados.</span>
                  }
                </div>
              </div>
            } @else if (d.kind === 'Formação') {
              <div>
                <label class="flex items-center gap-2 text-sm text-slate-200 cursor-pointer">
                  <input type="checkbox" [checked]="d.allAgents" (change)="d.allAgents = $any($event.target).checked" class="accent-gold-500 w-4 h-4" />
                  Chamar <strong>todos os agentes</strong>
                </label>
                @if (!d.allAgents) {
                  <label class="gov-label mt-3 block">Ou designar agentes específicos</label>
                  <div class="flex flex-wrap gap-2 mt-1 max-h-40 overflow-y-auto rounded-lg border border-white/10 bg-navy-950/40 p-3">
                    @for (o of data.officers(); track o.id) {
                      <label class="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition-colors"
                             [class]="d.participants.includes(o.name) ? 'border-gold-500 bg-gold-500/10 text-gold-300' : 'border-white/10 text-slate-300 hover:border-white/20'">
                        <input type="checkbox" [checked]="d.participants.includes(o.name)" (change)="toggleDraftParticipant(o.name)" class="accent-gold-500 w-4 h-4" />
                        {{ o.name }}
                      </label>
                    }
                  </div>
                }
              </div>
            }
            @if (trainingErr()) { <p class="text-sm text-red-300">{{ trainingErr() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="trainingDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveTraining()" class="btn-gold">{{ d.kind === 'Formação' ? 'Sugerir' : d.kind === 'Briefing' ? 'Marcar briefing' : d.internal ? 'Marcar reunião' : 'Propor reunião' }}</button>
          </div>
        </div>
      </div>
    }

    <!-- IMPOUND MODAL -->
    @if (impoundDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="impoundDraft.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">Registar Veículo Apreendido</h3>
            <button (click)="impoundDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 grid sm:grid-cols-2 gap-4">
            <div><label class="gov-label">Marca</label><input [value]="d.make" (input)="d.make = $any($event.target).value" class="field mt-1" placeholder="Ex: Vapid" /></div>
            <div><label class="gov-label">Modelo</label><input [value]="d.model" (input)="d.model = $any($event.target).value" class="field mt-1" placeholder="Ex: Dominator" /></div>
            <div><label class="gov-label">Matrícula</label><input [value]="d.plate" (input)="d.plate = $any($event.target).value" class="field mt-1" placeholder="Ex: PE-45-ZK" /></div>
            <div><label class="gov-label">Cor</label><input [value]="d.color" (input)="d.color = $any($event.target).value" class="field mt-1" placeholder="Ex: Preto" /></div>
            <div><label class="gov-label">Lotação (lugares)</label><input type="number" min="1" [value]="d.seats" (input)="d.seats = +$any($event.target).value" class="field mt-1" /></div>
            <div><label class="gov-label">NSS do dono <span class="text-red-400">*</span></label>
              <input [value]="d.ownerNss || ''" (input)="d.ownerNss = $any($event.target).value" class="field mt-1" placeholder="Ex: 10023456" [attr.list]="'civNss'" />
              <datalist id="civNss">@for (c of data.civilians(); track c.id) { <option [value]="c.nss">{{ c.fullName }}</option> }</datalist>
            </div>
            <div><label class="gov-label">Nome do dono <span class="text-red-400">*</span></label>
              @if (impoundOwner(d); as o) {
                <div class="field mt-1 flex items-center gap-2 !bg-navy-950/40"><span class="text-emerald-300 text-xs">✓ registado</span><span class="text-slate-200 truncate">{{ o.fullName }}</span></div>
              } @else {
                <!-- NSS desconhecido: o civil é registado com estes dois campos. -->
                <input [value]="d.ownerName || ''" (input)="d.ownerName = $any($event.target).value" class="field mt-1" placeholder="Nome completo do dono" />
                @if ((d.ownerNss || '').trim()) {
                  <p class="text-[11px] text-slate-500 mt-1">
                    NSS por registar — o cidadão fica registado com este nome{{ auth.isSupervision() ? '.' : ', a aguardar validação da supervisão.' }}
                  </p>
                }
              }
            </div>
            <div><label class="gov-label">Data / Hora da Apreensão</label><input type="datetime-local" [value]="d.impoundedAt" (input)="d.impoundedAt = $any($event.target).value" class="field mt-1" /></div>
            <div><label class="gov-label">Desaprende em (data/hora)</label><input type="datetime-local" [value]="d.releaseAt" (input)="d.releaseAt = $any($event.target).value" class="field mt-1" /></div>
            <div class="sm:col-span-2"><label class="gov-label">Agente Responsável</label><input [value]="d.officer" (input)="d.officer = $any($event.target).value" class="field mt-1" /></div>
            <div class="sm:col-span-2"><label class="gov-label">Motivo da Apreensão</label><textarea [value]="d.reason" (input)="d.reason = $any($event.target).value" rows="2" class="field mt-1" placeholder="Ex: Condução perigosa e fuga à autoridade"></textarea></div>
          </div>
          @if (impoundError()) { <p class="px-6 text-sm text-red-300">{{ impoundError() }}</p> }
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="impoundDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveImpound()" class="btn-gold">Registar Apreensão</button>
          </div>
        </div>
      </div>
    }

    <!-- MARCAÇÃO: detalhes, ações e conversa -->
    @if (marcacaoAberta(); as a) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="fecharMarcacao()">
        <div class="gov-card w-full max-w-2xl my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div>
              <h3 class="font-display text-lg text-white">Levantamento · <span class="font-mono text-gold-400">{{ a.plate }}</span></h3>
              <div class="text-xs text-slate-400 mt-0.5">{{ a.civilianName }} · NSS {{ a.nss }}</div>
            </div>
            <button (click)="fecharMarcacao()" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>

          <div class="p-6 space-y-5">
            <div class="grid sm:grid-cols-2 gap-4 text-sm">
              <div><div class="gov-label">Data/hora marcada</div><div class="text-white mt-1">{{ fmt(a.scheduledAt) }}</div></div>
              <div><div class="gov-label">Estado</div><div class="mt-1"><span class="chip" [class]="apptCls(a.status)">{{ a.status }}</span></div></div>
              <div><div class="gov-label">Agente responsável</div><div class="text-white mt-1">{{ a.officerName || 'Ainda ninguém aceitou' }}</div></div>
              @if (a.counterAt) {
                <div><div class="gov-label">Hora sugerida por ti</div><div class="text-sky-300 mt-1">{{ fmt(a.counterAt) }}</div></div>
              }
            </div>

            <!-- Ações -->
            <div class="border-t border-white/10 pt-4">
              <div class="gov-label mb-2">Ações</div>
              <div class="flex gap-1.5 flex-wrap">
                <button (click)="appt(a.id, 'Confirmada')" [disabled]="a.status === 'Confirmada' || a.status === 'Concluída' || a.status === 'Rejeitada'"
                        class="btn-ghost !py-1.5 text-xs hover:!border-sky-500/50 hover:!text-sky-300 disabled:opacity-40">Confirmar</button>
                <button (click)="appt(a.id, 'Concluída')" [disabled]="a.status === 'Concluída' || a.status === 'Rejeitada'"
                        class="btn-ghost !py-1.5 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300 disabled:opacity-40">Concluir</button>
                <button (click)="appt(a.id, 'Rejeitada')" [disabled]="a.status === 'Concluída' || a.status === 'Rejeitada'"
                        class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300 disabled:opacity-40">Rejeitar</button>
              </div>

              @if (a.status !== 'Concluída' && a.status !== 'Rejeitada') {
                <!-- Sugerir outra hora, em vez de rejeitar por não dar jeito. -->
                <div class="flex gap-2 mt-3 flex-wrap items-end">
                  <div>
                    <label class="gov-label">Sugerir outra hora</label>
                    <input type="datetime-local" [value]="horaSugerida()" (input)="horaSugerida.set($any($event.target).value)" class="field mt-1 !py-1.5 text-sm" />
                  </div>
                  <div class="flex-1 min-w-[180px]">
                    <label class="gov-label">Motivo (opcional)</label>
                    <input [value]="motivoSugerido()" (input)="motivoSugerido.set($any($event.target).value)" class="field mt-1 !py-1.5 text-sm" placeholder="Ex.: só há reboque a partir das 18h" />
                  </div>
                  <button (click)="sugerirHora(a)" class="btn-gold !py-1.5 text-xs">Sugerir</button>
                </div>
              }
            </div>

            <!-- Conversa -->
            <div class="border-t border-white/10 pt-4">
              <div class="gov-label mb-2">Conversa com o cidadão</div>
              <app-chat-thread [messages]="a.messages" side="Agente"
                               (send)="this.data.messageAppointment(a.id, $event.body, $event.imageUrl)"
                               placeholder="Escreve para o cidadão…"
                               vazio="Ainda não falaste com o cidadão." />
            </div>
          </div>

          <div class="flex justify-end px-6 py-4 border-t border-white/10">
            <button (click)="fecharMarcacao()" class="btn-ghost">Fechar</button>
          </div>
        </div>
      </div>
    }

    @if (mandadoForm()) {
      <app-warrant-form (fechar)="mandadoForm.set(false)" (submetido)="mandadoForm.set(false)" />
    }
    @if (mandadoAberto(); as w) {
      <app-warrant-details [w]="w"
                           (enviar)="data.messageWarrant(w.id, $event.body, $event.imageUrl)"
                           (fechar)="fecharMandado()" />
    }

    <!-- APLICAR MEDIDA DE COAÇÃO -->
    @if (coacaoDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="coacaoDraft.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">Aplicar medida de coação</h3>
            <button (click)="coacaoDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div>
              <label class="gov-label">Cidadão (NSS)</label>
              <input [value]="d.nss" (input)="d.nss = $any($event.target).value; preencherCivil(d)" class="field mt-1" placeholder="Ex: 10023456" />
              @if (d.civilianName) { <p class="text-xs text-emerald-300 mt-1">{{ d.civilianName }}</p> }
            </div>
            <div>
              <label class="gov-label">Nome do cidadão</label>
              <input [value]="d.civilianName" (input)="d.civilianName = $any($event.target).value" class="field mt-1" placeholder="Nome completo" />
            </div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div><label class="gov-label">Início</label><input type="date" [value]="d.startDate" (input)="d.startDate = $any($event.target).value" class="field mt-1" /></div>
              <div><label class="gov-label">Fim</label><input type="date" [value]="d.endDate" (input)="d.endDate = $any($event.target).value" class="field mt-1" /></div>
            </div>
            <div class="grid sm:grid-cols-2 gap-3">
              <div>
                <label class="gov-label">Frequência</label>
                <select [value]="d.frequency" (change)="d.frequency = $any($event.target).value" class="field mt-1">
                  <option value="Diária">Diária</option>
                  <option value="Semanal">Semanal</option>
                  <option value="Quinzenal">Quinzenal</option>
                </select>
              </div>
              <div><label class="gov-label">Processo (opcional)</label><input [value]="d.process" (input)="d.process = $any($event.target).value" class="field mt-1" placeholder="N.º do processo" /></div>
            </div>
            <div><label class="gov-label">Observações</label><textarea [value]="d.notes" (input)="d.notes = $any($event.target).value" rows="3" class="field mt-1"></textarea></div>
            @if (coacaoErro()) { <p class="text-sm text-red-300">{{ coacaoErro() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="coacaoDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="guardarCoacao()" class="btn-gold">Aplicar Medida</button>
          </div>
        </div>
      </div>
    }

    <!-- NOTÍCIA: preencher, confirmar e pré-visualizar -->
    @if (noticiaDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="noticiaDraft.set(null)">
        <div class="gov-card w-full max-w-2xl my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">
              {{ noticiaPasso() === 'preview' ? 'Pré-visualização' : (d.id ? 'Editar Notícia' : 'Nova Notícia') }}
            </h3>
            <button (click)="noticiaDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>

          @if (noticiaPasso() === 'form') {
            <!-- Passo 1: preencher -->
            <div class="p-6 space-y-4">
              <div>
                <label class="gov-label">Título</label>
                <input [value]="d.title" (input)="d.title = $any($event.target).value" class="field mt-1" maxlength="150" placeholder="Ex.: Operação de fiscalização na Baixa" />
              </div>
              <div>
                <label class="gov-label">Conteúdo</label>
                <textarea [value]="d.body" (input)="d.body = $any($event.target).value" rows="9" class="field mt-1" placeholder="Escreve o comunicado."></textarea>
              </div>
              <div>
                <label class="gov-label">Imagem (opcional)</label>
                <div class="flex items-center gap-3 mt-1">
                  @if (d.imageUrl) { <img [src]="d.imageUrl" alt="" class="w-24 h-16 rounded object-cover border border-white/10" /> }
                  <label class="btn-ghost !py-1.5 text-xs cursor-pointer">
                    {{ d.imageUrl ? 'Trocar' : 'Escolher imagem' }}
                    <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onNoticiaImagem($event)" />
                  </label>
                  @if (d.imageUrl) { <button type="button" (click)="limparNoticiaImagem()" class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300">Remover</button> }
                </div>
              </div>
              @if (noticiaErro()) { <p class="text-sm text-red-300">{{ noticiaErro() }}</p> }
            </div>
            <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
              <button (click)="noticiaDraft.set(null)" class="btn-ghost">Cancelar</button>
              <button (click)="confirmarNoticia()" class="btn-gold">Está tudo correto →</button>
            </div>
          } @else {
            <!-- Passo 2: ver como fica na página inicial antes de submeter -->
            <div class="p-6">
              <p class="text-xs text-slate-400 mb-3">É assim que a notícia aparece na página inicial. Confirma antes de submeter.</p>
              <article class="gov-card overflow-hidden bg-navy-950/60">
                @if (d.imageUrl) { <img [src]="d.imageUrl" alt="" class="w-full max-h-64 object-cover border-b border-white/10" /> }
                <div class="p-6">
                  <h2 class="font-display text-2xl text-white">{{ d.title }}</h2>
                  <div class="text-xs text-slate-500 mt-1">{{ fmt(agora()) }} · {{ auth.currentUser()?.rank }} {{ auth.currentUser()?.name }}</div>
                  <p class="text-slate-300 leading-relaxed mt-5 whitespace-pre-line">{{ d.body }}</p>
                </div>
              </article>
              @if (!auth.isSupervision()) {
                <p class="text-xs text-gold-300/80 mt-4">Ao submeter, a notícia fica a aguardar confirmação da supervisão.</p>
              }
            </div>
            <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
              <button (click)="noticiaPasso.set('form')" class="btn-ghost">← Voltar a editar</button>
              <button (click)="submeterNoticia()" class="btn-gold">
                {{ auth.isSupervision() ? 'Publicar' : 'Submeter para confirmação' }}
              </button>
            </div>
          }
        </div>
      </div>
    }

    <!-- NOTÍCIA: ver -->
    @if (noticiaPreview(); as n) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="noticiaPreview.set(null)">
        <div class="gov-card w-full max-w-2xl my-8 overflow-hidden" (click)="$event.stopPropagation()">
          @if (n.imageUrl) { <img [src]="n.imageUrl" alt="" class="w-full max-h-72 object-cover border-b border-white/10" /> }
          <div class="p-6 md:p-8">
            <div class="flex items-start justify-between gap-3">
              <h2 class="font-display text-2xl text-white">{{ n.title }}</h2>
              <button (click)="noticiaPreview.set(null)" class="text-slate-400 hover:text-white text-2xl leading-none shrink-0">×</button>
            </div>
            <div class="text-xs text-slate-500 mt-1">{{ fmt(n.createdAt) }} · {{ n.author }}</div>
            <p class="text-slate-300 leading-relaxed mt-5 whitespace-pre-line">{{ n.body }}</p>
          </div>
        </div>
      </div>
    }
  `
})
export class AgentDashboardComponent {
  readonly auth = inject(AuthService);
  readonly data = inject(DataService);
  private readonly api = inject(ApiService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  // Entrada automática (SSO) no Portal Forense.
  private readonly sanitizer = inject(DomSanitizer);
  private readonly iconCache = new Map<string, SafeHtml>();
  safeIcon(html: string): SafeHtml {
    let s = this.iconCache.get(html);
    if (!s) { s = this.sanitizer.bypassSecurityTrustHtml(html); this.iconCache.set(html, s); }
    return s;
  }

  // Relatórios de patrulha do próprio agente
  // O agente vê os relatórios que criou e aqueles em que foi indicado como acompanhante.
  readonly myPatrols = computed(() => {
    const u = this.auth.currentUser();
    if (!u) return [];
    const me = u.name.trim().toLowerCase();
    return this.data.patrolReports().filter((r) => {
      if (r.officerName.trim().toLowerCase() === me) return true;
      const acc = (r.accompaniedBy ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      return acc.includes(me);
    });
  });
  /**
   * Autor do relatório — quem o pode editar e apagar.
   * Usa o id do agente; nos relatórios antigos, sem id, compara pelo nome.
   */
  isMyReport(r: PatrolReport): boolean {
    const u = this.auth.currentUser();
    if (!u) return false;
    if (r.officerId) return r.officerId === u.id;
    return r.officerName.trim().toLowerCase() === u.name.trim().toLowerCase();
  }
  async removePatrol(r: PatrolReport): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar relatório', message: `Eliminar o relatório de patrulha de ${this.fmt(r.entryAt)}? Esta ação é permanente.`, confirmText: 'Eliminar' });
    if (ok) this.data.deletePatrolReport(r.id);
  }

  /** Resposta do provisório à data que a supervisão propôs. */
  readonly novaData = signal('');

  aceitarData(x: ExamRequest): void {
    this.data.answerCounterExam(x.id, true);
  }

  proporOutraData(x: ExamRequest): void {
    const d = this.novaData();
    if (!d) { this.toast.error('Escolhe a data que queres propor.'); return; }
    this.data.answerCounterExam(x.id, false, d);
    this.novaData.set('');
  }

  // ---- Manual de Operações ---------------------------------------------
  readonly mopBusca = signal('');

  /**
   * Secções que respondem à procura, por título ou pelo texto.
   *
   * A numeração vem sempre do manual inteiro (ver `mopNumero`), para o ponto
   * 7 continuar a ser o 7 mesmo quando é o único resultado.
   */
  readonly mopFiltrado = computed(() => {
    const q = this.mopBusca().trim().toLowerCase();
    const todas = this.data.mopSections();
    if (!q) return todas;
    return todas.filter((s) =>
      s.title.toLowerCase().includes(q) || (s.body ?? '').toLowerCase().includes(q));
  });

  mopNumero(id: string): number {
    return this.data.mopSections().findIndex((s) => s.id === id) + 1;
  }

  // ---- Marcações de levantamento ---------------------------------------
  private readonly marcacaoId = signal<string | null>(null);
  readonly horaSugerida = signal('');
  readonly motivoSugerido = signal('');
  private sondaMarcacao?: ReturnType<typeof setInterval>;

  /** A marcação aberta, sempre a partir da lista — para refletir o que chega. */
  readonly marcacaoAberta = computed(() => {
    const id = this.marcacaoId();
    return id ? this.data.appointments().find((a) => a.id === id) ?? null : null;
  });

  abrirMarcacao(a: Appointment): void {
    this.marcacaoId.set(a.id);
    this.horaSugerida.set('');
    this.motivoSugerido.set('');
    // Enquanto a conversa está aberta, procura respostas do cidadão.
    clearInterval(this.sondaMarcacao);
    this.sondaMarcacao = setInterval(() => this.data.refreshAppointment(a.id), 10000);
  }

  fecharMarcacao(): void {
    clearInterval(this.sondaMarcacao);
    this.sondaMarcacao = undefined;
    this.marcacaoId.set(null);
  }

  sugerirHora(a: Appointment): void {
    const quando = this.horaSugerida();
    if (!quando) { this.toast.error('Escolhe a hora que queres sugerir.'); return; }
    this.data.counterAppointment(a.id, new Date(quando).toISOString(), this.motivoSugerido().trim() || undefined);
    this.horaSugerida.set('');
    this.motivoSugerido.set('');
  }

  // ---- Pedidos de mandado ----------------------------------------------
  readonly mandadoForm = signal(false);
  private readonly mandadoId = signal<string | null>(null);
  private sondaMandado?: ReturnType<typeof setInterval>;

  /** O mandado aberto vem sempre da lista, para refletir o que chega. */
  readonly mandadoAberto = computed(() => {
    const id = this.mandadoId();
    return id ? this.data.warrants().find((w) => w.id === id) ?? null : null;
  });

  /**
   * Abrir um pedido pendente, sendo da supervisão, marca-o como em análise —
   * o agente deixa de ficar sem saber se alguém lhe pegou.
   */
  abrirMandado(w: Warrant): void {
    this.mandadoId.set(w.id);
    if (this.auth.isSupervision() && w.status === 'Pendente') {
      this.data.openWarrant(w.id);
    }
    clearInterval(this.sondaMandado);
    this.sondaMandado = setInterval(() => this.data.refreshWarrant(w.id), 10000);
  }

  fecharMandado(): void {
    clearInterval(this.sondaMandado);
    this.sondaMandado = undefined;
    this.mandadoId.set(null);
  }

  /** Os meus por assinar — é o que o cartão do painel mostra. */
  readonly meusMandadosPendentes = computed(() =>
    this.data.warrants().filter((w) => w.status === 'Pendente' || w.status === 'Em Análise').length);

  mandadoCls(status: string): string {
    return status === 'Em Análise' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : status === 'Aprovado' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : status === 'Recusado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : status === 'Concluído' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  async assinarMandado(w: Warrant): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Assinar mandado',
      message: `Assinar o ${w.reference} (${w.kind} — ${w.subjectName})? O teu nome fica no documento.`,
      confirmText: 'Assinar',
    });
    if (ok) this.data.reviewWarrant(w.id, 'Aprovado');
  }

  recusarMandado(w: Warrant): void {
    const motivo = window.prompt(`Motivo para recusar o ${w.reference} (o agente é avisado):`, '');
    if (motivo === null) return;
    if (!motivo.trim()) { this.toast.error('Para recusar tens de justificar.'); return; }
    this.data.reviewWarrant(w.id, 'Recusado', motivo.trim());
  }

  async concluirMandado(w: Warrant): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Dar como executado',
      message: `Marcar o ${w.reference} como executado?`,
      confirmText: 'Concluir',
    });
    if (ok) this.data.completeWarrant(w.id);
  }

  async apagarMandado(w: Warrant): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminar mandado',
      message: `Eliminar o ${w.reference}? O documento e as provas desaparecem com ele.`,
      confirmText: 'Eliminar',
    });
    if (ok) this.data.deleteWarrant(w.id);
  }

  // ---- Reuniões com cidadãos -------------------------------------------
  /** Já disse que vou a esta reunião? */
  vouAReuniao(r: CivilianMeeting): boolean {
    const eu = this.auth.currentUser();
    return !!eu && r.attendees.some((a) => a.id === eu.id);
  }

  presencasTexto(r: CivilianMeeting): string {
    return r.attendees.map((a) => `${a.rank} ${a.name}`).join(', ');
  }

  async fecharReuniao(r: CivilianMeeting, status: MeetingStatus): Promise<void> {
    if (status === 'Recusada') {
      const motivo = prompt(`Por que motivo é recusada a reunião com ${r.civilianName}?`);
      if (!motivo?.trim()) return;
      this.data.responderReuniao(r.id, status, motivo.trim());
      return;
    }
    const ok = await this.confirm.ask({
      title: 'Dar como realizada',
      message: `Marcar a reunião com ${r.civilianName} como realizada?`,
      confirmText: 'Concluir',
    });
    if (ok) this.data.responderReuniao(r.id, status);
  }

  reuniaoCls(s: string): string {
    return s === 'Confirmada' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : s === 'Concluída' ? 'bg-navy-700 text-slate-300 border border-white/10'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  /** Conversa aberta numa reunião — uma de cada vez. */
  readonly conversaReuniao = signal<string | null>(null);
  alternarConversaReuniao(id: string): void {
    this.conversaReuniao.set(this.conversaReuniao() === id ? null : id);
  }

  /** Ponto de encontro em edição, por reunião. */
  pontos: Record<string, string> = {};
  pontoTexto(r: CivilianMeeting): string {
    return this.pontos[r.id] ?? r.location ?? '';
  }
  guardarPonto(r: CivilianMeeting): void {
    const local = (this.pontos[r.id] ?? r.location ?? '').trim();
    if (!local) { this.toast.error('Escreve o ponto de encontro.'); return; }
    this.data.definirPontoReuniao(r.id, local);
  }

  /** Propor outra hora ao cidadão. */
  abrirProposta(r: CivilianMeeting): void {
    const quando = prompt(`Que hora propões para a reunião com ${r.civilianName}?\n\nEscreve no formato AAAA-MM-DD HH:MM`,
      this.paraCampo(r.preferredAt));
    if (!quando?.trim()) return;

    const iso = quando.trim().replace(' ', 'T');
    if (isNaN(new Date(iso).getTime())) { this.toast.error('Data inválida. Usa AAAA-MM-DD HH:MM.'); return; }

    const nota = prompt('Queres explicar porquê? (opcional)') ?? '';
    this.data.proporHoraReuniao(r.id, iso, nota.trim() || undefined).subscribe({
      error: (e) => this.toast.error(e?.error?.message ?? 'Falha ao propor a hora.')
    });
  }

  /** ISO para o formato que o campo de data aceita. */
  private paraCampo(iso: string): string {
    const d = new Date(iso);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  // ---- Apoio a eventos ---------------------------------------------------
  /** O código emitido, para ser ditado ao balcão. Vive só neste ecrã. */
  readonly codigoEmitido = signal<{ code: string; expiresAt: string; nome: string } | null>(null);
  readonly aEmitir = signal(false);
  readonly fotoAmpliada = signal<string | null>(null);
  private readonly eventoId = signal<string | null>(null);
  private sondaEvento?: ReturnType<typeof setInterval>;

  /** O pedido aberto vem sempre da lista, para refletir o que vai chegando. */
  readonly eventoAberto = computed(() => {
    const id = this.eventoId();
    return id ? this.data.eventRequests().find((e) => e.id === id) ?? null : null;
  });

  emitirCodigo(e: EventRequest): void {
    this.aEmitir.set(true);
    this.data.emitirCodigoEvento(e.id).subscribe({
      next: (r) => {
        this.aEmitir.set(false);
        this.codigoEmitido.set({ code: r.code, expiresAt: r.expiresAt, nome: e.civilianName });
      },
      error: (err) => {
        this.aEmitir.set(false);
        this.toast.error(err?.error?.message ?? 'Falha ao gerar o código.');
      }
    });
  }

  abrirEvento(e: EventRequest): void {
    this.eventoId.set(e.id);
    clearInterval(this.sondaEvento);
    this.sondaEvento = setInterval(() => this.data.refreshEventos(), 10000);
  }

  fecharEvento(): void {
    clearInterval(this.sondaEvento);
    this.sondaEvento = undefined;
    this.eventoId.set(null);
  }

  async decidirEvento(e: EventRequest, status: 'Aprovado' | 'Recusado'): Promise<void> {
    if (status === 'Recusado') {
      const motivo = prompt(`Por que motivo é recusado o pedido "${e.title}"?`);
      if (!motivo?.trim()) return;
      this.data.decidirEvento(e.id, status, motivo.trim());
      return;
    }
    const ok = await this.confirm.ask({
      title: 'Aprovar apoio ao evento',
      message: `Aprovar "${e.title}"? O evento passa a constar no calendário de todo o efetivo e a autorização fica disponível.`,
      confirmText: 'Aprovar',
    });
    if (ok) this.data.decidirEvento(e.id, status);
  }

  async apagarEvento(e: EventRequest): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminar pedido',
      message: `Eliminar o pedido de ${e.civilianName}? O que lá está desaparece com ele.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (ok) this.data.apagarEvento(e.id);
  }

  autorizacao(e: EventRequest): void {
    imprimirAutorizacaoEvento(e);
  }

  eventoCls(s: string): string {
    return s === 'Aprovado' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : s === 'Pendente' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  // ---- Manuais (Google Docs) --------------------------------------------
  /** Manual em vista; -1 são as secções escritas no portal. */
  readonly manual = signal(0);
  readonly manualAtual = computed(() => this.data.mopDocs()[this.manual()] ?? null);

  /**
   * O endereço para embutir.
   *
   * O Docs só se deixa mostrar dentro de outra página no modo /preview — o
   * link normal de edição recusa o enquadramento.
   */
  readonly manualSrc = computed<SafeResourceUrl>(() => {
    const url = this.manualAtual()?.url ?? '';
    const preview = url.replace(/\/(edit|view|preview)(\?[^#]*)?(#.*)?$/, '/preview');
    return this.sanitizer.bypassSecurityTrustResourceUrl(preview);
  });

  // Gestão da lista (supervisão)
  readonly manuais = signal<MopDoc[] | null>(null);
  readonly erroManuais = signal('');
  readonly aGuardarManuais = signal(false);

  abrirManuais(): void {
    this.erroManuais.set('');
    this.manuais.set(this.data.mopDocs().map((m) => ({ ...m })));
  }

  mudarManual(i: number, campo: 'name' | 'url', valor: string): void {
    const l = [...(this.manuais() ?? [])];
    l[i] = { ...l[i], [campo]: valor };
    this.manuais.set(l);
  }

  juntarManual(): void {
    this.manuais.set([...(this.manuais() ?? []), { name: '', url: '' }]);
  }

  tirarManual(i: number): void {
    const l = [...(this.manuais() ?? [])];
    l.splice(i, 1);
    this.manuais.set(l);
  }

  guardarManuais(): void {
    const l = (this.manuais() ?? [])
      .map((m) => ({ name: m.name.trim(), url: m.url.trim() }))
      .filter((m) => m.name || m.url);

    if (l.some((m) => !m.name || !m.url)) {
      this.erroManuais.set('Cada manual precisa de nome e de link.');
      return;
    }

    this.aGuardarManuais.set(true);
    this.erroManuais.set('');
    this.data.guardarManuais(l).subscribe({
      next: () => { this.aGuardarManuais.set(false); this.manuais.set(null); this.manual.set(0); },
      error: (e) => {
        this.aGuardarManuais.set(false);
        this.erroManuais.set(e?.error?.errors?.docs?.[0] ?? e?.error?.message ?? 'Não foi possível guardar.');
      }
    });
  }

  // ---- Medidas de coação ----------------------------------------------
  /** Medida aberta em detalhe — vem da lista, para refletir as presenças novas. */
  readonly coacaoAberta = signal<string | null>(null);
  readonly coacaoDetalhe = computed(() => {
    const id = this.coacaoAberta();
    return id ? this.data.coercionMeasures().find((m) => m.id === id) ?? null : null;
  });

  readonly coacaoFiltro = signal<string>('Ativas');
  readonly coacaoErro = signal('');
  readonly coacaoDraft = signal<{ nss: string; civilianName: string; civilianId?: string; startDate: string; endDate: string; frequency: string; process: string; notes: string } | null>(null);

  readonly coacaoVisiveis = computed(() => {
    const todas = this.data.coercionMeasures();
    return this.coacaoFiltro() === 'Todas' ? todas : todas.filter((m) => m.status === 'Ativa');
  });

  /** Medidas ativas em que o cidadão ainda não se apresentou hoje. */
  readonly coacaoPorApresentar = computed(() =>
    this.data.coercionAtivas().filter((m) => !this.apresentouHoje(m)).length);

  private hoje(): string {
    return new Date().toISOString().slice(0, 10);
  }

  apresentouHoje(m: CoercionMeasure): boolean {
    return m.checkins.some((c) => c.day === this.hoje());
  }

  /** Dias que a medida abrange, para se ver quanto falta cumprir. */
  diasTotais(m: CoercionMeasure): number {
    const ini = new Date(m.startDate).getTime();
    const fim = new Date(m.endDate).getTime();
    if (isNaN(ini) || isNaN(fim)) return 0;
    return Math.round((fim - ini) / 86400000) + 1;
  }

  coacaoCls(status: string): string {
    return status === 'Ativa' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : status === 'Concluída' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-slate-500/15 text-slate-300 border border-white/10';
  }

  fmtDia(d: string): string {
    return d ? new Date(d + 'T00:00:00').toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }) : '—';
  }

  abrirCoacao(): void {
    this.coacaoErro.set('');
    const hoje = this.hoje();
    this.coacaoDraft.set({ nss: '', civilianName: '', startDate: hoje, endDate: hoje, frequency: 'Diária', process: '', notes: '' });
  }

  /** Ao escrever o NSS, puxa o nome do civil já registado. */
  preencherCivil(d: { nss: string; civilianName: string; civilianId?: string }): void {
    const civil = this.data.findCivilianByNss(d.nss);
    if (civil) { d.civilianName = civil.fullName; d.civilianId = civil.id; }
  }

  guardarCoacao(): void {
    const d = this.coacaoDraft();
    if (!d) return;
    if (!d.nss.trim() || !d.civilianName.trim()) { this.coacaoErro.set('Preenche o NSS e o nome do cidadão.'); return; }
    if (d.endDate < d.startDate) { this.coacaoErro.set('A data de fim não pode ser anterior à de início.'); return; }
    this.data.addCoercionMeasure({
      nss: d.nss.trim(), civilianName: d.civilianName.trim(), civilianId: d.civilianId,
      kind: 'Apresentação periódica', startDate: d.startDate, endDate: d.endDate,
      frequency: d.frequency, process: d.process.trim() || undefined, notes: d.notes.trim() || undefined,
    });
    this.coacaoDraft.set(null);
  }

  registarApresentacao(m: CoercionMeasure): void {
    this.data.checkinCoercion(m.id);
  }

  async removerApresentacao(m: CoercionMeasure, dia: string): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Remover apresentação', message: `Remover a apresentação de ${this.fmtDia(dia)} de ${m.civilianName}?`, confirmText: 'Remover' });
    if (ok) this.data.removeCoercionCheckin(m.id, dia);
  }

  async encerrarCoacao(m: CoercionMeasure, estado: 'Concluída' | 'Revogada'): Promise<void> {
    const ok = await this.confirm.ask({
      title: estado === 'Concluída' ? 'Concluir medida' : 'Revogar medida',
      message: `${estado === 'Concluída' ? 'Dar por cumprida' : 'Revogar'} a medida de ${m.civilianName}?`,
      confirmText: estado === 'Concluída' ? 'Concluir' : 'Revogar',
    });
    if (ok) this.data.updateCoercionMeasure(m.id, { status: estado });
  }

  // ---- Notícias -------------------------------------------------------
  /** Escrevem notícias: Relações Públicas e a supervisão. */
  podeEscreverNoticias(): boolean {
    return this.auth.isPR() || this.auth.isSupervision();
  }

  readonly noticiaDraft = signal<{ id?: string; title: string; body: string; imageUrl?: string } | null>(null);
  readonly noticiaPasso = signal<'form' | 'preview'>('form');
  readonly noticiaPreview = signal<NewsPost | null>(null);
  readonly noticiaErro = signal('');

  /** A supervisão acompanha tudo; Relações Públicas vê o que escreveu. */
  readonly asMinhasNoticias = computed(() => {
    const u = this.auth.currentUser();
    if (this.auth.isSupervision()) return this.data.news();
    return this.data.news().filter((n) => n.submittedBy === u?.id);
  });

  /** Quantas estão à espera de resposta — vai para o cartão. */
  readonly noticiasPendentes = computed(() =>
    this.auth.isSupervision()
      ? this.data.newsPendentes().length
      : this.asMinhasNoticias().filter((n) => n.status === 'Pendente').length);

  noticiaCls(status: string): string {
    return status === 'Publicada' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : status === 'Recusada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  /** Depois de publicada, só a supervisão lhe mexe. */
  podeEditarNoticia(n: NewsPost): boolean {
    return this.auth.isSupervision() || n.status !== 'Publicada';
  }

  agora(): string { return new Date().toISOString(); }

  abrirNoticia(n?: NewsPost): void {
    this.noticiaErro.set('');
    this.noticiaPasso.set('form');
    this.noticiaDraft.set(n
      ? { id: n.id, title: n.title, body: n.body, imageUrl: n.imageUrl }
      : { title: '', body: '' });
  }

  /** A imagem é reduzida no browser para nao engordar o comunicado. */
  onNoticiaImagem(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { this.noticiaErro.set('Imagem inválida (.png/.jpg/.webp).'); return; }
    if (file.size > 8 * 1024 * 1024) { this.noticiaErro.set('Imagem demasiado grande (máx. 8 MB).'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 1200;
        const escala = Math.min(1, max / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const d = this.noticiaDraft();
        if (d) this.noticiaDraft.set({ ...d, imageUrl: canvas.toDataURL('image/jpeg', 0.82) });
        this.noticiaErro.set('');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  limparNoticiaImagem(): void {
    const d = this.noticiaDraft();
    if (d) this.noticiaDraft.set({ ...d, imageUrl: undefined });
  }

  /** Passo de confirmação: valida e mostra como vai ficar. */
  confirmarNoticia(): void {
    const d = this.noticiaDraft();
    if (!d) return;
    if (!d.title.trim() || !d.body.trim()) { this.noticiaErro.set('Preenche o título e o conteúdo.'); return; }
    this.noticiaErro.set('');
    this.noticiaDraft.set({ ...d, title: d.title.trim(), body: d.body.trim() });
    this.noticiaPasso.set('preview');
  }

  submeterNoticia(): void {
    const d = this.noticiaDraft();
    const u = this.auth.currentUser();
    if (!d || !u) return;
    if (d.id) {
      this.data.updateNews(d.id, { title: d.title, body: d.body, imageUrl: d.imageUrl });
    } else {
      this.data.addNews({ title: d.title, body: d.body, author: u.rank + ' ' + u.name, imageUrl: d.imageUrl });
    }
    this.noticiaDraft.set(null);
    this.noticiaPasso.set('form');
  }

  async apagarNoticia(n: NewsPost): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar notícia', message: 'Eliminar "' + n.title + '"? Esta ação é permanente.', confirmText: 'Eliminar' });
    if (ok) this.data.deleteNews(n.id);
  }

  readonly section = signal<Section>('overview');
  readonly open = signal<Set<string>>(new Set());


  // ---- Paginação ----
  // Registos por página: preferência do utilizador, escolhida no paginador.
  private readonly pageSizes = inject(PageSizeService);
  get pageSize(): number { return this.pageSizes.size(); }
  readonly pgComp = signal(1);
  readonly pgImp = signal(1);
  readonly pgAppt = signal(1);
  readonly pgAsset = signal(1);
  readonly pagedComplaints = computed(() => pageSlice(this.sortedComplaints(), this.pgComp(), this.pageSize));
  readonly pagedImpounds = computed(() => pageSlice(this.data.impounds(), this.pgImp(), this.pageSize));
  readonly pagedAppointments = computed(() => pageSlice(this.sortedAppointments(), this.pgAppt(), this.pageSize));
  readonly pagedAssets = computed(() => pageSlice(this.myAssets(), this.pgAsset(), this.pageSize));

  readonly impoundDraft = signal<ImpoundDraft | null>(null);
  readonly impoundError = signal('');


  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  constructor() {
    this.data.loadPatrolReports();
    this.pp = this.blankPatrol();
    // Resultado do OAuth do Discord (?discord=ok|erro|expirado).
    const dc = this.route.snapshot.queryParamMap.get('discord');
    if (dc === 'ok') this.toast.success('Discord ligado com sucesso.');
    else if (dc === 'expirado') this.toast.error('O pedido de ligação expirou. Tenta novamente.');
    else if (dc === 'erro') this.toast.error('Não foi possível ligar o Discord.');

    // A secção vive no URL (?s=…). Sem isto, o "voltar" do browser saltava para
    // fora do dashboard, porque mudar de secção não deixava rasto no histórico.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      const s = q.get('s') as Section | null;
      this.section.set(s && (SECTIONS as readonly string[]).includes(s) ? s : 'overview');

      const t = q.get('t') as Tema | null;
      if (t && (TEMAS as readonly string[]).includes(t)) this.tema.set(t);
    });
  }

  go(s: Section): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { s: s === 'overview' ? null : s, discord: null },
      queryParamsHandling: 'merge',
    });
  }
  private sondaQueixa?: ReturnType<typeof setInterval>;

  /** Com a queixa aberta, procura respostas do cidadão de tempos a tempos. */
  private acompanharQueixa(id: string, aberta: boolean): void {
    clearInterval(this.sondaQueixa);
    this.sondaQueixa = undefined;
    if (aberta) this.sondaQueixa = setInterval(() => this.data.refreshComplaint(id), 10000);
  }

  toggle(id: string): void {
    const x = new Set(this.open());
    const abre = !x.has(id);
    abre ? x.add(id) : x.delete(id);
    this.open.set(x);
    this.acompanharQueixa(id, abre);
  }

  // ---- KPIs ----
  readonly pendingAppts = computed(() => this.data.appointments().filter((a) => a.status === 'Pendente').length);
  readonly pendingLegal = computed(() => this.data.legalRequests().filter((r) => r.status === 'Pendente').length);
  readonly pendingExams = computed(() => this.data.examRequests().filter((e) => e.status === 'Pendente').length);

  /**
   * Temas do painel. Antes eram dezassete cartões todos ao mesmo nível; agora
   * agrupam-se pela pergunta que o agente traz — registar o turno, consultar
   * alguém, tratar do que é seu, ou procurar uma norma.
   */
  readonly temas: { id: Tema; nome: string; desc: string; tint: string; icon: string; seccoes: Section[] }[] = [
    { id: 'operacao', nome: 'Operação', desc: 'O teu turno e o que acontece na rua.',
      tint: 'bg-gold-500/15 text-gold-400',
      icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5z"/></svg>',
      seccoes: ['patrol', 'bodycams', 'impounds', 'appointments', 'mandados'] },
    { id: 'cidadaos', nome: 'Cidadãos', desc: 'Pessoas, veículos e ocorrências.',
      tint: 'bg-sky-500/15 text-sky-300',
      icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm14 10v-2a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11"/></svg>',
      seccoes: ['civis', 'veiculos', 'coacao', 'complaints', 'legal', 'reunioes', 'eventos'] },
    { id: 'departamento', nome: 'Departamento', desc: 'O que é teu e do efetivo.',
      tint: 'bg-emerald-500/15 text-emerald-300',
      icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/></svg>',
      seccoes: ['calendar', 'assets', 'exam', 'noticias'] },
    { id: 'consulta', nome: 'Consulta', desc: 'Efetivo, frota e normas.',
      tint: 'bg-indigo-500/15 text-indigo-300',
      icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
      seccoes: ['efetivo', 'frota', 'codigo-penal', 'mop', 'fardamento', 'codigos'] },
  ];

  readonly tema = signal<Tema>('operacao');

  /**
   * Secções que este agente não deve sequer ver no painel.
   * Os exames só interessam a quem os marca (provisórios) e a quem os trata.
   */
  private readonly seccoesEscondidas = computed<Section[]>(() => {
    const u = this.auth.currentUser();
    const escondidas: Section[] = [];
    if (!u?.isProvisional && !this.auth.isSupervision()) escondidas.push('exam');
    if (!this.podeEscreverNoticias()) escondidas.push('noticias');
    return escondidas;
  });

  /** Cartões do tema escolhido, pela ordem em que o tema os define. */
  readonly actionsDoTema = computed(() => {
    const t = this.temas.find((x) => x.id === this.tema());
    if (!t) return this.actions();
    const escondidas = this.seccoesEscondidas();
    const todos = this.actions().filter((a) => !escondidas.includes(a.section));
    return t.seccoes
      .map((sec) => todos.find((a) => a.section === sec))
      .filter((a): a is NonNullable<typeof a> => !!a);
  });

  nomeDoTema(): string {
    return this.temas.find((t) => t.id === this.tema())?.nome ?? 'Acessos rápidos';
  }

  /** Soma dos pendentes das secções do tema, para o aviso no cartão. */
  badgeTema(id: Tema): number {
    const t = this.temas.find((x) => x.id === id);
    if (!t) return 0;
    const escondidas = this.seccoesEscondidas();
    const todos = this.actions();
    return t.seccoes
      .filter((sec) => !escondidas.includes(sec))
      .reduce((n, sec) => n + (todos.find((a) => a.section === sec)?.badge ?? 0), 0);
  }

  /** O tema fica no endereço, para o painel reabrir onde estavas. */
  irParaTema(id: Tema): void {
    this.tema.set(id);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { t: id },
      queryParamsHandling: 'merge',
    });
  }

  readonly actions = computed<{ section: Section; title: string; desc: string; icon: string; tint: string; badge?: number }[]>(() => [
    { section: 'patrol', title: 'Relatório de Patrulha', desc: 'Submeter o relatório do turno.', tint: 'bg-gold-500/15 text-gold-400', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>' },
    { section: 'complaints', title: 'Queixas', desc: 'Ver e responder às queixas.', tint: 'bg-red-500/15 text-red-300', badge: this.data.openComplaints().length, icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' },
    { section: 'impounds', title: 'Veículos Apreendidos', desc: 'Registar e gerir apreensões.', tint: 'bg-sky-500/15 text-sky-300', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 16H9m10 0h2.5a1.5 1.5 0 0 0 1.5-1.5V11l-2.5-4.5H5L2 11v3.5A1.5 1.5 0 0 0 3.5 16H6m10 0a2 2 0 1 1-4 0m4 0a2 2 0 1 0-4 0M6 16a2 2 0 1 1-4 0"/></svg>' },
    { section: 'appointments', title: 'Marcações', desc: 'Confirmar levantamentos.', tint: 'bg-amber-500/15 text-amber-300', badge: this.pendingAppts(), icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/></svg>' },
    { section: 'legal', title: 'Apoio Jurídico', desc: 'Requisitar advogado/procurador.', tint: 'bg-gold-500/15 text-gold-400', badge: this.pendingLegal(), icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 3v18M3 7l9-4 9 4M5 10v6M19 10v6M3 16h4M17 16h4"/></svg>' },
    { section: 'assets', title: 'Meu Equipamento', desc: 'Registar viaturas, armas e equipamento.', tint: 'bg-emerald-500/15 text-emerald-300', badge: this.myAssets().length, icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 7h-4V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM10 5h4v2h-4z"/></svg>' },
    { section: 'bodycams', title: 'Bodycams', desc: 'Submeter links das tuas gravações.', tint: 'bg-indigo-500/15 text-indigo-300', badge: this.data.bodycams().length, icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="m23 7-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>' },
    { section: 'veiculos', title: 'Veículos', desc: 'Registo automóvel civil e apreensões.', tint: 'bg-sky-500/15 text-sky-300', badge: this.data.civilianVehicles().length, icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 16H9m10 0h2.5a1.5 1.5 0 0 0 1.5-1.5V11l-2.5-4.5H5L2 11v3.5A1.5 1.5 0 0 0 3.5 16H6m10 0a2 2 0 1 1-4 0m4 0a2 2 0 1 0-4 0M6 16a2 2 0 1 1-4 0"/></svg>' },
    { section: 'efetivo', title: 'Efetivo', desc: 'Quadro de agentes, unidades e formações.', tint: 'bg-gold-500/15 text-gold-400', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm14 10v-2a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11"/></svg>' },
    { section: 'frota', title: 'Frota', desc: 'Viaturas do departamento.', tint: 'bg-sky-500/15 text-sky-300', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 16H9m10 0h2.5a1.5 1.5 0 0 0 1.5-1.5V11l-2.5-4.5H5L2 11v3.5A1.5 1.5 0 0 0 3.5 16H6m10 0a2 2 0 1 1-4 0m4 0a2 2 0 1 0-4 0M6 16a2 2 0 1 1-4 0"/></svg>' },
    { section: 'codigo-penal', title: 'Código Penal', desc: 'Artigos, coimas e penas.', tint: 'bg-rose-500/15 text-rose-300', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 3v18M3 7l9-4 9 4M5 10v6M19 10v6M3 16h4M17 16h4"/></svg>' },
    { section: 'exam', title: 'Exames', desc: 'Marcar e acompanhar exames de progressão.', tint: 'bg-indigo-500/15 text-indigo-300', badge: this.pendingExams(), icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/></svg>' },
    { section: 'mandados', title: 'Pedidos de Mandado', desc: 'Instruir pedidos e acompanhar a assinatura.', tint: 'bg-indigo-500/15 text-indigo-300', badge: this.meusMandadosPendentes(), icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15h6M9 11h3"/></svg>' },
    { section: 'reunioes', title: 'Reuniões com Cidadãos', desc: 'Pedidos que precisam de duas presenças.', tint: 'bg-sky-500/15 text-sky-300', badge: this.data.reunioesPendentes().length, icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/></svg>' },
    { section: 'eventos', title: 'Apoio a Eventos', desc: 'Códigos ao balcão e planos de eventos.', tint: 'bg-purple-500/15 text-purple-300', badge: this.data.eventosPorTratar().length, icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/></svg>' },
    { section: 'coacao', title: 'Medidas de Coação', desc: 'Apresentações periódicas de cidadãos.', tint: 'bg-red-500/15 text-red-300', badge: this.coacaoPorApresentar(), icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/><path d="M8 3v4M16 3v4"/></svg>' },
    { section: 'noticias', title: 'Notícias', desc: 'Escrever comunicados para a página inicial.', tint: 'bg-gold-500/15 text-gold-400', badge: this.noticiasPendentes(), icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9h4"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8V6Z"/></svg>' },
    { section: 'calendar', title: 'Calendário', desc: 'Formações e eventos do departamento.', tint: 'bg-sky-500/15 text-sky-300', badge: this.pendingTrainings(), icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/></svg>' },
    { section: 'mop', title: 'Manual de Operações', desc: 'Consultar o MOP do departamento.', tint: 'bg-emerald-500/15 text-emerald-300', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>' },
    { section: 'fardamento', title: 'Fardamento', desc: 'Números das roupas por patente e unidade.', tint: 'bg-gold-500/15 text-gold-400', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>' },
    { section: 'codigos', title: 'Códigos', desc: 'Códigos de comunicação da polícia.', tint: 'bg-sky-500/15 text-sky-300', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="m7 8-4 4 4 4M17 8l4 4-4 4M14 4l-4 16"/></svg>' },
    { section: 'civis', title: 'Civis', desc: 'Registar e consultar cidadãos.', tint: 'bg-emerald-500/15 text-emerald-300', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6"/></svg>' },
    ...(this.auth.currentUser()?.isProvisional ? [{ section: 'exam' as Section, title: 'Exame para Agente I', desc: 'Marcar o teu exame de progressão.', tint: 'bg-gold-500/15 text-gold-400', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>' }] : [])
  ]);

  // ---- Exame de provisório ----
  readonly myExams = computed(() => {
    const u = this.auth.currentUser();
    return u ? this.data.examRequests().filter((x) => x.officerId === u.id) : [];
  });
  readonly hasOpenExam = computed(() => this.myExams().some((x) => x.status === 'Pendente' || x.status === 'Agendado'));
  readonly examDraft = signal<{ preferredAt: string; notes: string } | null>(null);
  readonly examErr = signal('');
  openExam(): void {
    const now = new Date(); now.setDate(now.getDate() + 2); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    this.examErr.set('');
    this.examDraft.set({ preferredAt: now.toISOString().slice(0, 16), notes: '' });
  }
  submitExam(): void {
    const d = this.examDraft(); const u = this.auth.currentUser();
    if (!d || !u) return;
    this.data.addExamRequest({
      officerId: u.id, officerName: u.name,
      preferredAt: d.preferredAt ? new Date(d.preferredAt).toISOString() : undefined,
      notes: d.notes.trim() || undefined
    });
    this.examDraft.set(null);
  }
  examCls(s: string): string {
    return s === 'Agendado' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : s === 'Concluído' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  // ---- Formações / Calendário ----
  // Eventos visíveis ao agente atual: reuniões (SUPERVISAO) só para coordenador+.
  readonly visibleEvents = computed(() => {
    const sup = this.auth.isSupervision();
    const me = this.auth.currentUser();
    return this.data.trainingEvents().filter((t) => {
      const p = t.participants ?? [];
      // Reunião de pessoas concretas — entre agentes ou com um cidadão: só no
      // calendário de quem foi convidado (ou de quem a marcou).
      if (t.origin === 'Interna' || t.origin === 'Cidadão') {
        if (!me) return false;
        return p.includes(me.name) || (t.proposedBy ?? '').includes(me.name);
      }
      if (p.includes('SUPERVISAO')) return sup;
      return true;
    });
  });
  // Badge de "pendente": formações sugeridas + reuniões da justiça a aguardar a supervisão.
  readonly pendingTrainings = computed(() =>
    this.visibleEvents().filter((t) =>
      t.status === 'Sugerida' && (t.kind !== 'Reunião' || t.origin === 'Justiça')
    ).length);
  readonly trainingDraft = signal<{ kind: EventKind; title: string; description: string; scheduledAt: string; location: string; participants: string[]; legalParticipants: string[]; allAgents: boolean; internal?: boolean } | null>(null);
  readonly trainingErr = signal('');
  readonly trainingView = signal<TrainingEvent | null>(null);
  /** Versão sempre atual do evento aberto no modal (reflete respostas sem precisar de F5). */
  readonly trainingLive = computed(() => {
    const v = this.trainingView();
    if (!v) return null;
    return this.data.trainingEvents().find((t) => t.id === v.id) ?? v;
  });
  // Jurídico validado, para convidar para reuniões.
  readonly validLegals = computed(() => this.data.legals().filter((l) => l.status === 'Válido'));

  // --- Grelha do mês ---
  /** Data de hoje em ISO, para destacar a célula no calendário. */
  readonly hojeIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  /**
   * Aspeto da célula: a seleção de ausência manda, depois o dia de hoje, depois
   * o mês. Dias passados não se escolhem, mas continuam a mostrar os eventos.
   */
  cellCls(cell: CalCell): string {
    if (cell.isStart || cell.isEnd) return 'border-gold-500 bg-gold-500/30 ring-1 ring-gold-500/50 cursor-pointer';
    if (cell.inRange) return 'border-gold-500/40 bg-gold-500/15 cursor-pointer';
    if (cell.iso === this.hojeIso) return 'border-gold-500/60 bg-gold-500/10 ring-1 ring-gold-500/30 cursor-pointer';
    const base = cell.inMonth ? 'border-white/10 bg-navy-950/40' : 'border-transparent bg-navy-950/10 opacity-50';
    return cell.past ? `${base} cursor-default` : `${base} cursor-pointer hover:border-gold-500/30`;
  }

  /** Limpa a seleção de dias da ausência. */
  limparDias(): void { this.absStart.set(''); this.absEnd.set(''); }

  readonly calMonth = signal<Date>(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  readonly weekDays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  prevMonth(): void { const m = this.calMonth(); this.calMonth.set(new Date(m.getFullYear(), m.getMonth() - 1, 1)); }
  nextMonth(): void { const m = this.calMonth(); this.calMonth.set(new Date(m.getFullYear(), m.getMonth() + 1, 1)); }
  monthLabel(): string { return this.calMonth().toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }); }

  private iso(d: Date): string { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

  readonly calWeeks = computed(() => {
    const m = this.calMonth();
    const first = new Date(m.getFullYear(), m.getMonth(), 1);
    // Começar na Segunda-feira
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first); start.setDate(first.getDate() - offset);
    const byDay = new Map<string, TrainingEvent[]>();
    for (const t of this.visibleEvents()) {
      const key = this.iso(new Date(t.scheduledAt));
      byDay.set(key, [...(byDay.get(key) ?? []), t]);
    }
    // A seleção de ausências vive neste mesmo calendário — não há segundo.
    const sel = this.absStart(), fim = this.absEnd();
    const hoje = this.iso(new Date());

    const weeks: CalCell[][] = [];
    const cur = new Date(start);
    for (let w = 0; w < 6; w++) {
      const week: CalCell[] = [];
      for (let d = 0; d < 7; d++) {
        const key = this.iso(cur);
        week.push({
          date: new Date(cur), day: cur.getDate(), inMonth: cur.getMonth() === m.getMonth(),
          iso: key, events: byDay.get(key) ?? [],
          isStart: !!sel && key === sel, isEnd: !!fim && key === fim,
          inRange: !!sel && !!fim && key > sel && key < fim, past: key < hoje,
        });
        cur.setDate(cur.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  });

  openEvent(kind: EventKind): void {
    const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    this.trainingErr.set('');
    this.trainingDraft.set({ kind, title: '', description: '', scheduledAt: now.toISOString().slice(0, 16), location: '', participants: [], legalParticipants: [], allAgents: kind === 'Briefing' });
  }
  openTraining(): void { this.openEvent('Formação'); }
  /** Reunião entre agentes — qualquer agente pode marcar e convidar colegas. */
  openInternalMeeting(): void {
    const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    this.trainingErr.set('');
    this.trainingDraft.set({ kind: 'Reunião', title: '', description: '', scheduledAt: now.toISOString().slice(0, 16), location: '', participants: [], legalParticipants: [], allAgents: false, internal: true });
  }
  toggleDraftParticipant(name: string): void {
    const d = this.trainingDraft(); if (!d) return;
    const set = new Set(d.participants);
    set.has(name) ? set.delete(name) : set.add(name);
    d.participants = Array.from(set);
  }
  toggleDraftLegal(bar: string): void {
    const d = this.trainingDraft(); if (!d) return;
    const set = new Set(d.legalParticipants);
    set.has(bar) ? set.delete(bar) : set.add(bar);
    d.legalParticipants = Array.from(set);
  }
  draftTitle(): string {
    const d = this.trainingDraft();
    if (d?.kind === 'Briefing') return 'Marcar Briefing';
    if (d?.kind === 'Reunião') return d.internal ? 'Reunião entre Agentes' : 'Reunião com o Departamento de Justiça';
    return 'Sugerir Formação';
  }
  saveTraining(): void {
    const d = this.trainingDraft();
    if (!d) return;
    if (!d.title.trim() || !d.scheduledAt) { this.trainingErr.set('Preenche o título e a data/hora.'); return; }
    const me = this.auth.currentUser();
    const by = me ? `${me.rank} ${me.name}` : 'Agente';
    const scheduledAt = new Date(d.scheduledAt).toISOString();
    const base = { title: d.title.trim(), description: d.description.trim(), scheduledAt, location: d.location.trim() || undefined, proposedBy: by };

    if (d.kind === 'Briefing') {
      // Briefing entra logo no calendário de todos (sem aprovação).
      this.data.addTrainingEvent({ ...base, kind: 'Briefing', participants: ['TODOS'] }, 'Aceite', true);
      this.toast.success('Briefing marcado para todos os agentes.');
    } else if (d.kind === 'Reunião' && d.internal) {
      // Reunião entre agentes — fica Sugerida; os convidados é que confirmam a disponibilidade.
      if (!d.participants.length) { this.trainingErr.set('Convida pelo menos um agente.'); return; }
      const guests = Array.from(new Set([...d.participants, me?.name ?? ''])).filter(Boolean);
      // Quem marca a reunião fica automaticamente com presença confirmada.
      const attendance = me ? { [me.name]: 'Vai' as const } : undefined;
      this.data.addTrainingEvent({ ...base, kind: 'Reunião', origin: 'Interna', participants: guests, attendance }, 'Sugerida', true);
      this.toast.success('Reunião marcada. Os agentes convidados vão confirmar a disponibilidade.');
    } else if (d.kind === 'Reunião') {
      if (!d.legalParticipants.length) { this.trainingErr.set('Seleciona pelo menos um membro do Departamento de Justiça.'); return; }
      // Reunião criada pela supervisão → aguarda confirmação do jurídico.
      this.data.addTrainingEvent({ ...base, kind: 'Reunião', origin: 'Agentes', participants: ['SUPERVISAO'], legalParticipants: d.legalParticipants }, 'Sugerida', true);
      this.toast.success('Reunião proposta ao Departamento de Justiça.');
    } else {
      this.data.addTrainingEvent({ ...base, kind: 'Formação', participants: d.allAgents ? ['TODOS'] : d.participants });
    }
    this.trainingDraft.set(null);
  }
  approveTraining(t: TrainingEvent, ok: boolean): void {
    const me = this.auth.currentUser();
    this.data.setTrainingStatus(t.id, ok ? 'Aceite' : 'Recusada', me ? `${me.rank} ${me.name}` : 'Supervisão');
    this.trainingView.set({ ...t, status: ok ? 'Aceite' : 'Recusada' });
  }
  // Aceitar/recusar no modal: formações sugeridas (comando) ou reuniões propostas pela justiça (supervisão).
  canAcceptRefuse(t: TrainingEvent): boolean {
    if (t.status !== 'Sugerida') return false;
    if (t.kind === 'Reunião') return t.origin === 'Justiça' && this.auth.isSupervision();
    if (t.kind === 'Briefing') return false;
    return this.auth.canApproveTraining();
  }
  canManageEvent(t: TrainingEvent): boolean {
    // Reunião entre agentes: só o agente que a criou a pode eliminar.
    if (t.origin === 'Interna') {
      const me = this.auth.currentUser();
      return !!me && (t.proposedBy ?? '').includes(me.name);
    }
    return t.kind === 'Formação' || !t.kind ? this.auth.canApproveTraining() : this.auth.isSupervision();
  }
  eventKindLabel(t: TrainingEvent): string {
    if (t.kind === 'Briefing') return 'Briefing';
    if (t.kind === 'Evento') return 'Apoio a evento';
    if (t.origin === 'Cidadão') return 'Reunião · Cidadão';
    if (t.kind === 'Reunião') return t.origin === 'Interna' ? 'Reunião · Agentes' : 'Reunião · Justiça';
    return 'Formação';
  }
  /** Eventos com confirmação de presença: formações e reuniões entre agentes. */
  hasAttendance(t: TrainingEvent): boolean {
    // Nem o apoio a evento nem a reunião com um cidadão se confirmam aqui: um
    // é serviço, no outro a presença já foi dada na própria reunião.
    if (t.kind === 'Evento' || t.origin === 'Cidadão') return false;
    return t.kind === 'Formação' || !t.kind || t.origin === 'Interna';
  }
  /** Convocados que responderam "Vai". */
  goingList(t: TrainingEvent): string[] {
    return Object.entries(t.attendance ?? {}).filter(([, v]) => v === 'Vai').map(([n]) => n);
  }
  /** Convocados que responderam "Não vai". */
  notGoingList(t: TrainingEvent): string[] {
    return Object.entries(t.attendance ?? {}).filter(([, v]) => v === 'Não vai').map(([n]) => n);
  }
  /** Convocados que ainda não responderam (só quando são agentes nomeados). */
  awaitingList(t: TrainingEvent): string[] {
    const p = (t.participants ?? []).filter((x) => x !== 'TODOS' && x !== 'SUPERVISAO');
    const answered = Object.keys(t.attendance ?? {});
    return p.filter((n) => !answered.includes(n));
  }
  legalNames(t: TrainingEvent): string {
    const bars = t.legalParticipants ?? [];
    if (!bars.length) return '—';
    return bars.map((b) => {
      const l = this.data.legals().find((x) => x.barNumber === b);
      return l ? `${l.fullName} (${l.barNumber})` : b;
    }).join(', ');
  }
  async removeTraining(t: TrainingEvent): Promise<void> {
    const noun = t.kind === 'Briefing' ? 'o briefing' : t.kind === 'Reunião' ? 'a reunião' : 'a formação';
    const okc = await this.confirm.ask({ title: 'Eliminar evento', message: `Eliminar ${noun} "${t.title}"?`, confirmText: 'Eliminar' });
    if (okc) { this.data.deleteTrainingEvent(t.id); this.trainingView.set(null); }
  }
  // Presença
  isConvened(t: TrainingEvent): boolean {
    const me = this.auth.currentUser();
    if (!me) return false;
    const p = t.participants ?? [];
    return p.includes('TODOS') || p.includes(me.name) || p.includes(`${me.rank} ${me.name}`);
  }
  myAttendance(t: TrainingEvent): string | null {
    const me = this.auth.currentUser();
    return me ? (t.attendance?.[me.name] ?? null) : null;
  }
  markAttendance(t: TrainingEvent, going: boolean): void {
    const me = this.auth.currentUser();
    if (!me) return;
    // O modal lê de trainingLive(), por isso a resposta aparece de imediato.
    this.data.setTrainingAttendance(t.id, me.name, going);
  }
  participantsLabel(t: TrainingEvent): string {
    const p = t.participants ?? [];
    if (p.includes('TODOS')) return 'Todos os agentes';
    return p.length ? p.join(', ') : '—';
  }
  goingCount(t: TrainingEvent): number { return Object.values(t.attendance ?? {}).filter((v) => v === 'Vai').length; }
  trainingCls(s: string): string {
    return s === 'Aceite' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }
  dotCls(s: string): string {
    return s === 'Aceite' ? 'bg-emerald-400' : s === 'Recusada' ? 'bg-red-400' : 'bg-amber-400';
  }

  // ---- Manual de Operações (MOP) ----
  readonly mopEdit = signal(false);
  readonly mopDraft = signal<{ id?: string; title: string; body: string } | null>(null);
  readonly mopErr = signal('');
  scrollToMop(id: string): void {
    document.getElementById('mop-' + id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  openMopSection(s?: MopSection): void {
    this.mopErr.set('');
    this.mopDraft.set(s ? { id: s.id, title: s.title, body: s.body } : { title: '', body: '' });
  }
  saveMopSection(): void {
    const d = this.mopDraft();
    if (!d) return;
    if (!d.title.trim()) { this.mopErr.set('O título é obrigatório.'); return; }
    if (d.id) {
      this.data.updateMopSection(d.id, { title: d.title.trim(), body: d.body });
    } else {
      const pos = this.data.mopSections().length;
      this.data.addMopSection({ title: d.title.trim(), body: d.body, position: pos });
    }
    this.mopDraft.set(null);
  }
  async removeMopSection(s: MopSection): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar secção', message: `Eliminar a secção "${s.title}" do MOP? Esta ação é permanente.`, confirmText: 'Eliminar', danger: true });
    if (ok) this.data.deleteMopSection(s.id);
  }
  // Converte o texto (Markdown simples) em HTML seguro. O [innerHTML] do Angular sanitiza o resultado.
  mopHtml(src: string): string {
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inline = (t: string) => esc(t)
      .replace(/\*\*(.+?)\*\*/g, '<strong class="text-white font-semibold">$1</strong>')
      .replace(/__(.+?)__/g, '<strong class="text-white font-semibold">$1</strong>')
      .replace(/(^|[^*])\*(?!\s)([^*]+?)\*(?!\*)/g, '$1<em>$2</em>')
      .replace(/(^|[^_])_(?!\s)([^_]+?)_(?!_)/g, '$1<em>$2</em>');
    const lines = (src ?? '').split('\n');
    let html = ''; let para: string[] = []; let bullets: string[] = [];
    const flushPara = () => { if (para.length) { html += '<p class="mb-3">' + para.map(inline).join('<br>') + '</p>'; para = []; } };
    const flushBullets = () => { if (bullets.length) { html += '<ul class="list-disc pl-5 space-y-1 my-2">' + bullets.map((b) => '<li>' + inline(b) + '</li>').join('') + '</ul>'; bullets = []; } };
    for (const raw of lines) {
      const line = raw.replace(/\s+$/, '');
      if (!line.trim()) { flushPara(); flushBullets(); continue; }
      const h = line.match(/^(#{1,3})\s+(.*)$/);
      const b = line.match(/^\s*[-*•]\s+(.*)$/);
      if (h) {
        flushPara(); flushBullets();
        const lvl = h[1].length;
        if (lvl === 1) html += `<h3 class="font-display text-lg text-white mt-4 mb-1">${inline(h[2])}</h3>`;
        else if (lvl === 2) html += `<h4 class="font-semibold text-white mt-3 mb-1">${inline(h[2])}</h4>`;
        else html += `<h5 class="font-semibold text-gold-400 mt-2 mb-1">${inline(h[2])}</h5>`;
      } else if (b) { flushPara(); bullets.push(b[1]); }
      else { flushBullets(); para.push(line); }
    }
    flushPara(); flushBullets();
    return html;
  }
  // Aplica formatação à seleção da textarea do editor MOP.
  mopFormat(kind: 'bold' | 'italic' | 'h2' | 'h3' | 'list'): void {
    const d = this.mopDraft(); if (!d) return;
    const ta = document.getElementById('mopBodyInput') as HTMLTextAreaElement | null;
    if (!ta) return;
    const start = ta.selectionStart, end = ta.selectionEnd;
    const val = d.body ?? '';
    if (kind === 'bold' || kind === 'italic') {
      const sel = val.slice(start, end) || 'texto';
      const wrap = kind === 'bold' ? '**' : '*';
      const insert = wrap + sel + wrap;
      const newVal = val.slice(0, start) + insert + val.slice(end);
      d.body = newVal; ta.value = newVal;
      const pos = start + insert.length;
      ta.focus(); ta.setSelectionRange(pos, pos);
    } else {
      const lineStart = val.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const prefix = kind === 'h2' ? '## ' : kind === 'h3' ? '### ' : '- ';
      const newVal = val.slice(0, lineStart) + prefix + val.slice(lineStart);
      d.body = newVal; ta.value = newVal;
      const pos = end + prefix.length;
      ta.focus(); ta.setSelectionRange(pos, pos);
    }
  }

  // ---- Fardamento ----
  readonly ranks = RANKS;
  readonly uniformShowAll = signal(false);
  readonly uniformDraft = signal<{ id?: string; title: string; targets: string[]; notes: string; imageUrl?: string; items: UniformItem[] } | null>(null);
  readonly uniformErr = signal('');
  // Fardamento que se aplica ao agente: patente, unidades e certificados que possui.
  private appliesToMe(u: UniformEntry): boolean {
    const me = this.auth.currentUser();
    if (!me) return false;
    if (!u.targets.length) return true; // sem alvos = todos
    const mine = new Set<string>();
    mine.add(me.rank.trim().toLowerCase());
    for (const x of (me.units && me.units.length ? me.units : [me.division])) mine.add((x ?? '').trim().toLowerCase());
    for (const c of this.data.certificatesForOfficer(me.id)) mine.add(c.title.trim().toLowerCase());
    return u.targets.some((t) => {
      const tl = t.trim().toLowerCase();
      return Array.from(mine).some((m) => m === tl || m.includes(tl) || tl.includes(m));
    });
  }
  readonly visibleUniforms = computed(() => {
    const all = this.data.uniforms();
    if (this.auth.isSupervision()) return all;
    if (this.uniformShowAll()) return all;
    return all.filter((u) => this.appliesToMe(u));
  });
  openUniform(u?: UniformEntry): void {
    this.uniformErr.set('');
    if (u) {
      this.uniformDraft.set({ id: u.id, title: u.title, targets: [...u.targets], notes: u.notes, imageUrl: u.imageUrl, items: u.items.map((it) => ({ ...it })) });
    } else {
      const items: UniformItem[] = UNIFORM_CATEGORIES.map((c) => ({ category: c, maleModel: '', maleTexture: '', femaleModel: '', femaleTexture: '' }));
      this.uniformDraft.set({ title: '', targets: [], notes: '', items });
    }
  }
  /** Carrega a imagem da farda, reduzindo-a antes de guardar. */
  onUniformImage(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 900;
        let { width, height } = img;
        if (width > max || height > max) { const r = Math.min(max / width, max / height); width = Math.round(width * r); height = Math.round(height * r); }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
        const d = this.uniformDraft();
        if (d) this.uniformDraft.set({ ...d, imageUrl: canvas.toDataURL('image/jpeg', 0.85) });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    input.value = '';
  }
  clearUniformImage(): void {
    const d = this.uniformDraft();
    if (d) this.uniformDraft.set({ ...d, imageUrl: undefined });
  }
  /** Imagem aberta em grande a partir do fardamento. */
  readonly uniformImageView = signal<string | null>(null);
  toggleUniformTarget(r: string): void {
    const d = this.uniformDraft(); if (!d) return;
    d.targets = d.targets.includes(r) ? d.targets.filter((x) => x !== r) : [...d.targets, r];
  }
  extraTargetsText(d: { targets: string[] }): string {
    return d.targets.filter((t) => !RANKS.includes(t)).join(', ');
  }
  setExtraTargets(d: { targets: string[] }, text: string): void {
    const rankTargets = d.targets.filter((t) => RANKS.includes(t));
    const extras = text.split(',').map((s) => s.trim()).filter(Boolean);
    d.targets = [...rankTargets, ...extras];
  }
  addUniformItem(d: { items: UniformItem[] }): void {
    d.items.push({ category: '', maleModel: '', maleTexture: '', femaleModel: '', femaleTexture: '' });
  }
  removeUniformItem(d: { items: UniformItem[] }, i: number): void {
    d.items.splice(i, 1);
  }
  saveUniform(): void {
    const d = this.uniformDraft();
    if (!d) return;
    if (!d.title.trim()) { this.uniformErr.set('Indica o título do fardamento.'); return; }
    const items = d.items.filter((it) => it.category.trim());
    const payload = { title: d.title.trim(), targets: d.targets, notes: d.notes.trim(), imageUrl: d.imageUrl, items };
    if (d.id) this.data.updateUniform(d.id, payload);
    else this.data.addUniform({ ...payload, position: this.data.uniforms().length });
    this.uniformDraft.set(null);
  }
  async removeUniform(u: UniformEntry): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar fardamento', message: `Eliminar o fardamento "${u.title}"?`, confirmText: 'Eliminar', danger: true });
    if (ok) this.data.deleteUniform(u.id);
  }

  // ---- Códigos de comunicação ----
  readonly codeDraft = signal<{ id?: string; category: string; code: string; meaning: string } | null>(null);
  readonly codeErr = signal('');
  readonly codeCategories = computed(() => Array.from(new Set(this.data.commCodes().map((c) => c.category))));
  readonly codesByCategory = computed(() => {
    const groups: { category: string; items: CommCode[] }[] = [];
    for (const c of this.data.commCodes()) {
      let g = groups.find((x) => x.category === c.category);
      if (!g) { g = { category: c.category, items: [] }; groups.push(g); }
      g.items.push(c);
    }
    return groups;
  });
  // Layout compacto: a categoria maior (Códigos 10) em destaque no topo,
  // as restantes lado a lado por baixo.
  readonly codeLayout = computed(() => {
    const groups = this.codesByCategory();
    if (!groups.length) return { main: null as { category: string; items: CommCode[] } | null, others: [] as { category: string; items: CommCode[] }[] };
    let main = groups[0];
    for (const g of groups) if (g.items.length > main.items.length) main = g;
    return { main, others: groups.filter((g) => g !== main) };
  });
  openCode(c?: CommCode): void {
    this.codeErr.set('');
    const cats = this.codeCategories();
    this.codeDraft.set(c ? { id: c.id, category: c.category, code: c.code, meaning: c.meaning } : { category: cats[0] ?? 'Códigos 10', code: '', meaning: '' });
  }
  saveCode(): void {
    const d = this.codeDraft();
    if (!d) return;
    if (!d.code.trim() || !d.meaning.trim() || !d.category.trim()) { this.codeErr.set('Preenche a categoria, o código e o significado.'); return; }
    if (d.id) this.data.updateCommCode(d.id, { category: d.category.trim(), code: d.code.trim(), meaning: d.meaning.trim() });
    else this.data.addCommCode({ category: d.category.trim(), code: d.code.trim(), meaning: d.meaning.trim(), position: this.data.commCodes().length });
    this.codeDraft.set(null);
  }
  async removeCode(c: CommCode): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar código', message: `Eliminar o código "${c.code}"?`, confirmText: 'Eliminar', danger: true });
    if (ok) this.data.deleteCommCode(c.id);
  }

  // ---- Inventário do agente ----
  readonly myAssets = computed(() => {
    const u = this.auth.currentUser();
    return u ? this.data.assetsForOfficer(u.id) : [];
  });
  readonly weaponClasses = WEAPON_CLASSES;
  readonly gearTypes = GEAR_TYPES;
  /** O registo de equipamento abre em modal, por passos. */
  readonly formEquipamento = signal(false);

  assetStatus(id: string, status: AssetStatus): void { this.data.setAssetStatus(id, status); }
  async removeAsset(a: AgentAsset): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar item', message: `Eliminar este registo de inventário (${a.kind})?`, confirmText: 'Eliminar' });
    if (ok) this.data.deleteAsset(a.id);
  }
  assetLabel(a: AgentAsset): string {
    if (a.kind === 'Veículo') return `${a.model} · ${a.plate}`;
    if (a.kind === 'Arma') return `Classe ${a.weaponClass} · ${a.model} · Sér. ${a.serial}`;
    return `${a.gearType} · Sér. ${a.serial}`;
  }
  assetCls(s: AssetStatus): string {
    return s === 'Ativo' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Roubado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  // ---- Relatório de patrulha ----
  readonly patrolSent = signal(false);
  readonly showPatrolForm = signal(false);
  pp = this.blankPatrol();

  /** Relatório aberto para leitura (autor ou acompanhante). */
  readonly patrolView = signal<PatrolReport | null>(null);

  /** Preenchido quando o formulário está a editar um relatório já existente. */
  readonly patrolEditId = signal<string | null>(null);

  openPatrolForm(): void {
    this.pp = this.blankPatrol();
    this.patrolEditId.set(null);
    this.patrolSent.set(false);
    this.showPatrolForm.set(true);
  }
  closePatrolForm(): void {
    this.showPatrolForm.set(false);
    this.patrolSent.set(false);
    this.patrolEditId.set(null);
  }

  /** Abre o formulário com os dados do relatório, para o autor o corrigir. */
  editPatrol(r: PatrolReport): void {
    const local = (iso: string) => {
      const d = new Date(iso);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      return d.toISOString().slice(0, 16);
    };
    this.pp = {
      officerName: r.officerName,
      entryAt: local(r.entryAt), exitAt: local(r.exitAt),
      patrolType: r.patrolType,
      zone: r.zone ?? '', zoneX: r.zoneX, zoneY: r.zoneY,
      vehicles: r.vehicles ?? '', accompaniedBy: r.accompaniedBy ?? '',
      description: r.description ?? ''
    };
    this.patrolEditId.set(r.id);
    this.patrolSent.set(false);
    this.showPatrolForm.set(true);
  }

  // Outros agentes (para "acompanhado por"), excluindo o próprio
  readonly otherOfficers = computed(() => {
    const me = this.auth.currentUser();
    return this.data.officers().filter((o) => o.name !== me?.name);
  });
  accompSel(name: string): boolean {
    return this.pp.accompaniedBy.split(',').map((s) => s.trim()).filter(Boolean).includes(name);
  }
  toggleAccomp(name: string): void {
    const set = new Set(this.pp.accompaniedBy.split(',').map((s) => s.trim()).filter(Boolean));
    set.has(name) ? set.delete(name) : set.add(name);
    this.pp.accompaniedBy = Array.from(set).join(', ');
  }
  private blankPatrol() {
    const u = this.auth?.currentUser?.();
    const now = new Date(); now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    const iso = now.toISOString().slice(0, 16);
    return {
      officerName: u ? u.name : '', entryAt: iso, exitAt: iso,
      patrolType: 'Normal' as string, zone: '', zoneX: undefined as number | undefined, zoneY: undefined as number | undefined,
      vehicles: '', accompaniedBy: '', description: ''
    };
  }

  // Opções de patrulha: "Trânsito" só disponível se o agente pertencer à unidade Trânsito.
  readonly patrolOptions = computed<string[]>(() => {
    const u = this.auth.currentUser();
    const units = u?.units && u.units.length ? u.units : (u ? [u.division] : []);
    return units.includes('Unidade de Trânsito') ? [...PATROL_TYPES] : ['Normal'];
  });

  // Viaturas disponíveis no relatório: as registadas pelo agente (próprias) + a frota.
  readonly patrolVehicles = computed<{ label: string; own: boolean }[]>(() => {
    const u = this.auth.currentUser();
    const mine = u ? this.data.assetsForOfficer(u.id)
      .filter((a) => a.kind === 'Veículo' && a.status === 'Ativo')
      .map((a) => ({ label: `${a.model} — ${a.plate}`, own: true })) : [];
    const fleet = this.data.vehicles().map((v) => ({ label: v.name, own: false }));
    return [...mine, ...fleet];
  });

  vehSel(name: string): boolean {
    return this.pp.vehicles.split(',').map((s) => s.trim()).includes(name);
  }
  toggleVeh(name: string): void {
    const set = new Set(this.pp.vehicles.split(',').map((s) => s.trim()).filter(Boolean));
    set.has(name) ? set.delete(name) : set.add(name);
    this.pp.vehicles = Array.from(set).join(', ');
  }

  newPatrol(): void { this.pp = this.blankPatrol(); this.patrolSent.set(false); }
  submitPatrol(e: Event): void {
    e.preventDefault();
    if (!this.patrolOptions().includes(this.pp.patrolType)) this.pp.patrolType = 'Normal';
    const payload = {
      officerName: this.pp.officerName.trim(),
      entryAt: new Date(this.pp.entryAt).toISOString(),
      exitAt: new Date(this.pp.exitAt).toISOString(),
      patrolType: this.pp.patrolType,
      zone: this.pp.zone.trim(), zoneX: this.pp.zoneX, zoneY: this.pp.zoneY,
      vehicles: this.pp.vehicles.trim(), accompaniedBy: this.pp.accompaniedBy.trim(),
      description: this.pp.description.trim()
    };

    const editId = this.patrolEditId();
    if (editId) {
      this.data.updatePatrolReport(editId, payload);
      this.closePatrolForm();
      return;
    }
    this.data.addPatrolReport(payload);
    this.patrolSent.set(true);
  }

  readonly sortedComplaints = computed(() => {
    const rank: Record<string, number> = { 'Aberta': 0, 'Em Análise': 1, 'Resolvida': 2 };
    return this.data.complaints().slice().sort(
      (a, b) => (rank[a.status] - rank[b.status]) || (+new Date(b.createdAt) - +new Date(a.createdAt))
    );
  });
  readonly sortedAppointments = computed(() => {
    const rank: Record<string, number> = { 'Pendente': 0, 'Confirmada': 1, 'Concluída': 2, 'Rejeitada': 3 };
    return this.data.appointments().slice().sort(
      (a, b) => (rank[a.status] - rank[b.status]) || (+new Date(a.scheduledAt) - +new Date(b.scheduledAt))
    );
  });

  // ---- Queixas: balcão, código e leitura --------------------------------
  /**
   * Quem está à espera de ser atendido para apresentar queixa.
   *
   * A queixa é escrita pelo cidadão; ao agente cabe confirmar que ele esteve
   * mesmo ao balcão e ditar-lhe o código que abre o formulário.
   */
  readonly queixasNoBalcao = computed(() =>
    this.data.complaints()
      .filter((c) => !COMPLAINT_OPEN_STATES.includes(c.status))
      .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt)));

  /** As queixas já escritas — as que há mesmo para tratar. */
  readonly queixasEntregues = computed(() =>
    this.data.complaints().filter((c) => COMPLAINT_OPEN_STATES.includes(c.status)));

  readonly codigoQueixa = signal<{ code: string; expiresAt: string; nome: string } | null>(null);
  readonly aEmitirQueixa = signal(false);
  readonly erroBalcao = signal('');

  emitirCodigoQueixa(q: Complaint): void {
    this.aEmitirQueixa.set(true);
    this.erroBalcao.set('');
    this.data.emitirCodigoQueixa(q.id).subscribe({
      next: (r) => {
        this.aEmitirQueixa.set(false);
        this.codigoQueixa.set({ code: r.code, expiresAt: r.expiresAt, nome: q.civilianName });
      },
      error: (e) => {
        this.aEmitirQueixa.set(false);
        this.erroBalcao.set(e?.error?.message ?? 'Não foi possível gerar o código.');
      }
    });
  }

  /**
   * A descrição da queixa vem com formatação.
   *
   * Foi escrita pelo cidadão e o servidor já lhe tirou tudo o que não fosse
   * negrito, itálico, sublinhado e listas.
   */
  textoSeguro(html: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(html ?? '');
  }

  // ---- Validação presencial de um cidadão -------------------------------
  readonly minutosCodigo = 5;
  readonly codigoValidacao = signal('');
  readonly validacaoErro = signal('');
  readonly aValidar = signal(false);
  readonly validadoAgora = signal(false);
  readonly civAValidar = signal('');

  /** Os que estão à espera de validação — os únicos que o código serve. */
  readonly civisPendentes = computed(() =>
    this.data.civilians()
      .filter((c) => c.status !== 'Válido')
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt')));

  escolherCivAValidar(id: string): void {
    this.civAValidar.set(id);
    this.codigoValidacao.set('');
    this.validacaoErro.set('');
    this.validadoAgora.set(false);
  }

  validarCivilEscolhido(): void {
    const id = this.civAValidar();
    const codigo = this.codigoValidacao().trim();
    if (!id) return;
    if (codigo.length !== 6) { this.validacaoErro.set('O código tem seis dígitos.'); return; }

    this.aValidar.set(true);
    this.validacaoErro.set('');
    this.data.validarCivilPorCodigo(id, codigo).subscribe({
      next: () => {
        this.aValidar.set(false);
        this.codigoValidacao.set('');
        this.civAValidar.set('');
        this.validadoAgora.set(true);
      },
      error: (e) => {
        this.aValidar.set(false);
        this.validacaoErro.set(e?.error?.message ?? 'Não foi possível validar com este código.');
      }
    });
  }

  readonly estadosQueixa: ComplaintStatus[] = ['Aberta', 'Em Análise', 'Resolvida'];
  setStatus(id: string, status: ComplaintStatus): void { this.data.setComplaintStatus(id, status); }
  async removeComplaint(q: { id: string; subject: string; status: ComplaintStatus }): Promise<void> {
    if (q.status !== 'Resolvida') return;
    const ok = await this.confirm.ask({ title: 'Eliminar queixa', message: `Eliminar a queixa "${q.subject}"? Esta ação é permanente.`, confirmText: 'Eliminar', danger: true });
    if (ok) this.data.deleteComplaint(q.id);
  }

  openImpound(): void {
    const u = this.auth.currentUser();
    this.impoundError.set('');
    this.impoundDraft.set({
      make: '', model: '', plate: '', color: '', reason: '', seats: 4,
      officer: u ? `${u.rank} ${u.name}` : '', impoundedAt: this.nowLocal(), releaseAt: this.nowLocal(3), ownerId: '', ownerName: '', ownerNss: ''
    });
  }
  // ---- Civis (registo pelo agente) ----
  readonly civErr = signal('');
  readonly civQuery = signal('');
  readonly pgCiv = signal(1);
  readonly filteredCivilians = computed(() => {
    const q = this.civQuery().trim().toLowerCase();
    const list = this.data.civilians();
    return q ? list.filter((c) => c.fullName.toLowerCase().includes(q) || c.nss.toLowerCase().includes(q)) : list;
  });
  readonly pagedCivilians = computed(() => pageSlice(this.filteredCivilians(), this.pgCiv(), this.pageSize));
  civCls(s: string): string {
    return s === 'Válido' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Rejeitado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }
  // ---- Civis: criação em modal e detalhes ----
  readonly civForm = signal<{ fullName: string; nss: string; birthDate: string; phone: string } | null>(null);
  readonly civDetails = signal<Civilian | null>(null);

  // ---- Bodycams ----
  readonly bcUrl = signal('');
  readonly bcHasInc = signal(false);
  readonly bcNote = signal('');
  readonly bcErr = signal('');
  /**
   * Gravações agrupadas por agente, para a supervisão não ficar com uma lista
   * enorme. Cada grupo abre e fecha; com um só agente (o próprio) abre logo.
   */
  readonly bodycamsPorAgente = computed(() => {
    const m = new Map<string, Bodycam[]>();
    for (const b of this.data.bodycams()) {
      m.set(b.officerName, [...(m.get(b.officerName) ?? []), b]);
    }
    return Array.from(m.entries())
      .map(([nome, itens]) => ({
        nome,
        itens,
        comOcorrencia: itens.filter((b) => b.hasIncident).length,
      }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  });

  /** `null` enquanto ninguém mexeu nos grupos — vale o estado por omissão. */
  private readonly agentesAbertos = signal<Set<string> | null>(null);

  agenteAberto(nome: string): boolean {
    const abertos = this.agentesAbertos();
    if (abertos) return abertos.has(nome);
    // Havendo um só grupo (o caso de quem não é supervisão), abre já — mas
    // continua a fechar se carregarem.
    return this.bodycamsPorAgente().length === 1;
  }

  alternarAgente(nome: string): void {
    const grupos = this.bodycamsPorAgente();
    const base = this.agentesAbertos()
      ?? new Set(grupos.length === 1 ? grupos.map((g) => g.nome) : []);
    const s = new Set(base);
    s.has(nome) ? s.delete(nome) : s.add(nome);
    this.agentesAbertos.set(s);
  }

  readonly tiposBodycam = BODYCAM_KINDS;
  readonly bcKind = signal<BodycamKind>('Incidente/Relatório');
  readonly bcTitle = signal('');

  tipoBodycamCls(k: string): string {
    return k === 'Investigação' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : k === 'Assuntos Internos' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-navy-700 text-slate-300 border border-white/10';
  }

  // Submissão em modal: por link externo ou por ficheiro carregado.
  readonly bcForm = signal(false);
  readonly bcModo = signal<'link' | 'ficheiro'>('link');
  readonly bcUploading = signal(false);
  readonly bcFile = signal<{ url: string; name: string; size: number; mime: string } | null>(null);
  readonly bcView = signal<Bodycam | null>(null);

  /** Gravação em edição — nulo quando o modal é de submissão. */
  readonly bcEditar = signal<Bodycam | null>(null);

  abrirBodycamForm(): void {
    this.bcErr.set('');
    this.bcEditar.set(null);
    this.bcUrl.set(''); this.bcNote.set(''); this.bcHasInc.set(false);
    this.bcFile.set(null); this.bcModo.set('link');
    this.bcKind.set('Incidente/Relatório'); this.bcTitle.set('');
    this.bcForm.set(true);
  }

  /** A gravação é de quem a submeteu; a supervisão acerta qualquer uma. */
  podeEditarBodycam(b: Bodycam): boolean {
    const eu = this.auth.currentUser();
    return this.auth.isSupervision() || (!!eu && b.officerId === eu.id);
  }

  /** Reabre o mesmo modal, já preenchido, para corrigir o que foi submetido. */
  editarBodycam(b: Bodycam): void {
    this.bcErr.set('');
    this.bcEditar.set(b);
    this.bcKind.set(b.kind);
    this.bcTitle.set(b.title ?? '');
    this.bcUrl.set(b.url ?? '');
    this.bcHasInc.set(b.hasIncident);
    this.bcNote.set(b.incidentNote ?? '');
    this.bcModo.set(b.fileUrl ? 'ficheiro' : 'link');
    this.bcFile.set(b.fileUrl ? { url: b.fileUrl, name: b.fileName ?? 'gravação', size: b.fileSize ?? 0, mime: b.mime ?? '' } : null);
    this.bcForm.set(true);
  }

  /** Envia o vídeo assim que é escolhido, para o submit ser imediato. */
  escolherVideo(e: Event): void {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    this.bcErr.set('');
    this.bcUploading.set(true);
    this.data.uploadBodycamVideo(f).subscribe({
      next: (r) => { this.bcFile.set(r); this.bcUploading.set(false); },
      error: () => {
        this.bcUploading.set(false);
        this.bcErr.set('Não foi possível enviar o vídeo (máx. 128 MB, MP4/WebM/MOV).');
      }
    });
  }

  submitBodycam(): void {
    const porLink = this.bcModo() === 'link';
    const url = this.bcUrl().trim();
    const ficheiro = this.bcFile();

    if (porLink) {
      if (!url) { this.bcErr.set('Indica o link da gravação.'); return; }
      if (!/^https?:\/\//i.test(url)) { this.bcErr.set('O link tem de começar por http:// ou https://'); return; }
    } else if (!ficheiro) {
      this.bcErr.set('Escolhe o ficheiro de vídeo.'); return;
    }
    if (this.bcHasInc() && !this.bcNote().trim()) { this.bcErr.set('Descreve a ocorrência associada.'); return; }

    this.bcErr.set('');
    const dados = {
      kind: this.bcKind(),
      title: this.bcTitle().trim() || undefined,
      url: porLink ? url : undefined,
      fileUrl: porLink ? undefined : ficheiro!.url,
      fileName: porLink ? undefined : ficheiro!.name,
      fileSize: porLink ? undefined : ficheiro!.size,
      mime: porLink ? undefined : ficheiro!.mime,
      hasIncident: this.bcHasInc(),
      incidentNote: this.bcHasInc() ? this.bcNote().trim() : undefined
    };

    const emEdicao = this.bcEditar();
    const pedido = emEdicao ? this.data.updateBodycam(emEdicao.id, dados) : this.data.addBodycam(dados);
    pedido.subscribe({
      next: () => { this.bcForm.set(false); this.bcEditar.set(null); },
      error: () => this.bcErr.set(emEdicao ? 'Falha ao guardar as alterações.' : 'Falha ao submeter a gravação.')
    });
  }

  verBodycam(b: Bodycam): void { this.bcView.set(b); }

  /** Tamanho legível, para não mostrar bytes crus. */
  tamanho(bytes?: number): string {
    if (!bytes) return '';
    const mb = bytes / 1048576;
    return mb >= 1 ? mb.toFixed(1) + ' MB' : Math.round(bytes / 1024) + ' KB';
  }

  /**
   * URL de incorporação para links externos.
   *
   * Só o Medal publica um formato de embed estável; para os restantes o portal
   * assume que não dá para pré-visualizar e oferece o link original.
   */
  embedUrl(b: Bodycam): SafeResourceUrl | null {
    const m = (b.url ?? '').match(/medal\.tv\/.*clips\/([A-Za-z0-9_-]+)/i);
    return m ? this.sanitizer.bypassSecurityTrustResourceUrl(`https://medal.tv/clip/${m[1]}/embed`) : null;
  }

  async removeBodycam(b: Bodycam): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Remover gravação',
      message: 'Remover este link do portal? A gravação em si não é apagada.',
      confirmText: 'Remover', danger: true
    });
    if (ok) this.data.deleteBodycam(b.id);
  }

  // ---- Veículos: listagem, criação em modal e detalhes ----
  readonly vehQuery = signal('');
  readonly pgVeh = signal(1);
  readonly vehForm = signal<{ plate: string; make: string; model: string; color: string; ownerNss: string; notes: string } | null>(null);
  readonly vehDetails = signal<CivilianVehicle | null>(null);
  readonly vehErr = signal('');

  readonly filteredVehicles = computed(() => {
    const q = this.vehQuery().trim().toLowerCase();
    const list = this.data.civilianVehicles();
    if (!q) return list;
    return list.filter((v) =>
      v.plate.toLowerCase().includes(q) ||
      this.vehLabel(v).toLowerCase().includes(q) ||
      (this.ownerOf(v) ?? '').toLowerCase().includes(q));
  });
  readonly pagedVehicles = computed(() => pageSlice(this.filteredVehicles(), this.pgVeh(), this.pageSize));

  vehLabel(v: CivilianVehicle): string {
    return [v.make, v.model].filter(Boolean).join(' ') || '—';
  }

  /** Nome do dono: o que vier da API, ou procurado na lista de civis. */
  ownerOf(v: CivilianVehicle): string | undefined {
    return v.ownerName ?? this.data.civilians().find((c) => c.id === v.ownerId)?.fullName;
  }

  openVehicleForm(): void {
    this.vehErr.set('');
    this.vehForm.set({ plate: '', make: '', model: '', color: '', ownerNss: '', notes: '' });
  }

  saveVehicle(): void {
    const f = this.vehForm();
    if (!f) return;
    const plate = f.plate.trim();
    if (!plate) { this.vehErr.set('A matrícula é obrigatória.'); return; }

    // O dono é opcional: um carro pode existir sem se saber de quem é.
    let ownerId: string | undefined;
    if (f.ownerNss.trim()) {
      const dono = this.data.findCivilianByNss(f.ownerNss.trim());
      if (!dono) { this.vehErr.set('Não existe nenhum civil com esse NSS.'); return; }
      ownerId = dono.id;
    }

    this.vehErr.set('');
    this.data.addCivilianVehicle({
      plate, make: f.make.trim() || undefined, model: f.model.trim() || undefined,
      color: f.color.trim() || undefined, notes: f.notes.trim() || undefined, ownerId
    }).subscribe({
      next: () => this.vehForm.set(null),
      error: () => this.vehErr.set('Falha ao registar (matrícula já existe?).')
    });
  }

  /** Abre o detalhe do carro, com o histórico completo vindo da API. */
  openVehicle(v: CivilianVehicle): void {
    this.vehDetails.set(v);
    this.data.loadCivilianVehicle(v.id).subscribe({
      next: (full) => this.vehDetails.set(full),
      error: () => { /* fica o resumo que já temos */ }
    });
  }

  /** "Ver perfil do dono": fecha o veículo e abre a ficha do civil. */
  showOwner(ownerId: string): void {
    const civ = this.data.civilians().find((c) => c.id === ownerId);
    if (!civ) { this.toast.error('Não foi possível encontrar o dono.'); return; }
    this.vehDetails.set(null);
    this.civDetails.set(civ);
  }

  openCivilForm(): void {
    this.civErr.set('');
    this.civForm.set({ fullName: '', nss: '', birthDate: '', phone: '' });
  }

  registerCivil(): void {
    if (!this.auth.podeRegistarCivis()) { this.civErr.set('Só a partir de Agente I é possível registar civis.'); return; }
    const f = this.civForm();
    if (!f) return;
    const name = f.fullName.trim(), nss = f.nss.trim();
    if (!name || !nss) { this.civErr.set('Preenche o nome e o NSS.'); return; }
    if (this.data.findCivilianByNss(nss)) { this.civErr.set('Já existe um civil com este NSS.'); return; }
    this.civErr.set('');
    this.data.registerCivilian(name, nss, { birthDate: f.birthDate || undefined, phone: f.phone || undefined }).subscribe({
      next: () => this.civForm.set(null),
      error: () => this.civErr.set('Falha ao registar o civil (NSS já usado?).')
    });
  }

  // ---- Férias / Ausências ----
  readonly absStart = signal('');
  readonly absEnd = signal('');
  readonly absReason = signal('');
  readonly absErr = signal('');
  pickDay(iso: string, past: boolean): void {
    if (past) return;
    const s = this.absStart(), e = this.absEnd();
    if (!s || (s && e)) { this.absStart.set(iso); this.absEnd.set(''); return; }
    if (iso < s) { this.absStart.set(iso); return; }
    this.absEnd.set(iso);
  }
  readonly absDays = computed(() => {
    const s = this.absStart(), e = this.absEnd();
    if (!s || !e) return 0;
    const d = Math.round((+new Date(e) - +new Date(s)) / 86400000) + 1;
    return d > 0 ? d : 0;
  });
  readonly myAbsences = computed(() => {
    const u = this.auth.currentUser();
    return u ? this.data.absences().filter((a) => a.officerName === u.name || a.officerId === u.id) : [];
  });
  readonly pendingAbsenceList = computed(() => this.data.absences().filter((a) => a.status === 'Pendente'));
  readonly pendingAbsences = computed(() => (this.auth.isSupervision() ? this.pendingAbsenceList().length : this.myAbsences().filter((a) => a.status === 'Pendente').length));
  fmtDay(d: string): string { return d ? new Date(d).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'; }
  absCls(s: string): string {
    return s === 'Aceite' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }
  submitAbsence(): void {
    const u = this.auth.currentUser();
    if (!u) return;
    const s = this.absStart(), e = this.absEnd();
    if (!s || !e) { this.absErr.set('Indica as datas de início e fim.'); return; }
    if (new Date(e) < new Date(s)) { this.absErr.set('A data de fim não pode ser anterior à de início.'); return; }
    this.absErr.set('');
    this.data.addAbsence({ officerId: u.id, officerName: u.name, startDate: s, endDate: e, reason: this.absReason().trim() || undefined });
    this.absStart.set(''); this.absEnd.set(''); this.absReason.set('');
  }

  async removeAbsence(a: AbsenceRequest): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Cancelar pedido', message: 'Cancelar este pedido de ausência?', confirmText: 'Cancelar pedido', danger: true });
    if (ok) this.data.deleteAbsence(a.id);
  }


  // Civil dono, encontrado pelo NSS introduzido (se existir).
  impoundOwner(d: ImpoundDraft) {
    const nss = (d.ownerNss ?? '').trim();
    return nss ? this.data.findCivilianByNss(nss) : undefined;
  }
  saveImpound(): void {
    const d = this.impoundDraft();
    if (!d) return;
    if (!d.make.trim() || !d.model.trim() || !d.plate.trim() || !d.color.trim() || !d.reason.trim() || !d.officer.trim()) {
      this.impoundError.set('Preenche todos os campos obrigatórios.'); return;
    }
    const nss = (d.ownerNss ?? '').trim();
    if (!nss) { this.impoundError.set('O NSS do dono é obrigatório.'); return; }
    const existing = this.data.findCivilianByNss(nss);
    // Sem ficha, basta o nome: o civil é registado com o que está aqui escrito.
    if (!existing && !(d.ownerName ?? '').trim()) { this.impoundError.set('NSS por registar — escreve o nome do dono para o registar.'); return; }

    const impounded = d.impoundedAt ? new Date(d.impoundedAt) : new Date();
    // Regra: o veículo só pode ser desapreendido no mínimo 3 dias após a apreensão.
    const minRelease = new Date(impounded.getTime() + 3 * 86400000);
    let release = d.releaseAt ? new Date(d.releaseAt) : minRelease;
    if (release < minRelease) release = minRelease;

    // Garante o civil (usa o existente ou cria um novo) antes de registar a apreensão.
    this.data.ensureCivilianByNss(nss, (d.ownerName ?? '').trim()).subscribe({
      next: (owner) => {
        this.data.addImpound({ ...d, impoundedAt: impounded.toISOString(), releaseAt: release.toISOString(), ownerId: owner.id, ownerName: owner.fullName, ownerNss: owner.nss });
        this.impoundDraft.set(null);
      },
      error: () => this.impoundError.set('Falha ao registar o civil dono. Verifica o NSS.')
    });
  }
  async removeImpound(v: ImpoundedVehicle): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Remover apreensão', message: `Remover o registo do veículo ${v.plate}?`, confirmText: 'Remover' });
    if (ok) this.data.deleteImpound(v.id);
  }

  appt(id: string, status: AppointmentStatus): void { this.data.setAppointmentStatus(id, status); }

  // ---- Apoio jurídico ----------------------------------------------------
  readonly formJuridico = signal(false);
  readonly juridicoEmEdicao = signal<LegalRequest | null>(null);
  private readonly juridicoId = signal<string | null>(null);
  private sondaJuridico?: ReturnType<typeof setInterval>;

  /** O pedido aberto vem da lista, para as respostas do foro entrarem sozinhas. */
  readonly juridicoAberto = computed(() => {
    const id = this.juridicoId();
    return id ? this.data.legalRequests().find((r) => r.id === id) ?? null : null;
  });

  abrirFormJuridico(): void {
    this.juridicoEmEdicao.set(null);
    this.formJuridico.set(true);
  }

  editarJuridico(r: LegalRequest): void {
    // Fecha a ficha: o formulário abre por baixo dela e ficava escondido.
    this.fecharJuridico();
    this.juridicoEmEdicao.set(r);
    this.formJuridico.set(true);
  }

  fecharFormJuridico(): void {
    this.formJuridico.set(false);
    this.juridicoEmEdicao.set(null);
  }

  /** Abre o pedido e vai perguntando: o foro responde pela conversa. */
  abrirJuridico(r: LegalRequest): void {
    this.juridicoId.set(r.id);
    clearInterval(this.sondaJuridico);
    this.sondaJuridico = setInterval(() => this.data.refreshJuridico(), 10000);
  }

  fecharJuridico(): void {
    clearInterval(this.sondaJuridico);
    this.sondaJuridico = undefined;
    this.juridicoId.set(null);
  }

  /** Mexer no pedido é de quem o fez — e da supervisão. */
  podeMexerNoJuridico(r: LegalRequest): boolean {
    const eu = this.auth.currentUser();
    return this.auth.isSupervision() || (!!eu && r.officerId === eu.id);
  }

  async apagarJuridico(r: LegalRequest): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminar pedido',
      message: `Eliminar o pedido ${r.reference ?? ''}? A conversa desaparece com ele.`,
      confirmText: 'Eliminar',
      danger: true,
    });
    if (ok) { this.data.apagarPedidoJuridico(r.id); this.fecharJuridico(); }
  }

  /** De que lado fica quem está a ver, na conversa do pedido. */
  meuLadoJuridico(): string {
    return this.auth.isSupervision() ? 'Supervisão' : 'Agente';
  }

  lgCls(s: string): string {
    return s === 'Aceite' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Concluído' ? 'bg-navy-700 text-slate-300 border border-white/10'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  legalReqCls(s: string): string {
    return s === 'Pendente' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : s === 'Aceite' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
  }
  apptCls(s: AppointmentStatus): string {
    return s === 'Pendente' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : s === 'Confirmada' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : s === 'Concluída' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : 'bg-red-500/15 text-red-300 border border-red-500/30';
  }
  compCls(s: ComplaintStatus): string {
    return s === 'Código pedido' ? 'bg-navy-700 text-slate-200 border border-white/15'
      : s === 'Código emitido' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : s === 'Aberta' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : s === 'Em Análise' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
  }
  fmt(d?: string): string { return d ? new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }) : '—'; }
  private nowLocal(plusDays = 0): string {
    const n = new Date(); n.setDate(n.getDate() + plusDays); n.setMinutes(n.getMinutes() - n.getTimezoneOffset());
    return n.toISOString().slice(0, 16);
  }
}
