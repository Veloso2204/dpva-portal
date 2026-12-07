import { Component, inject, signal, computed } from '@angular/core';
import { DomSanitizer, SafeHtml, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { ConfirmService, ToastService } from '../../core/services/ui.service';
import { AvatarComponent } from '../../shared/avatar.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';
import { PaginatorComponent, PageSizeService, pageSlice } from '../../shared/paginator.component';
import { AuditLogComponent } from '../../shared/audit-log.component';
import { CivilianDetailsComponent } from '../../shared/civilian-details.component';
import { PatrolReportDetailsComponent } from '../../shared/patrol-report-details.component';
import { ChatThreadComponent } from '../../shared/chat-thread.component';
import {
  Officer, Vehicle, Rank, RANKS, PROVISIONAL_RANK, Division, OfficerStatus, Role, VehicleCategory, AlertLevel, PatrolReport, COMMAND_RANKS, MAIN_DIVISIONS, CAREER_UNITS, byBadgeAsc, CertificateKind, Civilian, CivilianStatus, RecruitmentApplication, RecruitmentDocKind, RECRUITMENT_DOC_LABELS, AgentAsset, AssetKind, AssetStatus, NewsPost, ExamRequest, PromotionProposal,
  RECRUITMENT_STEPS, RECRUITMENT_WITH_REASON, RecruitmentStatus, AbsenceRequest, AbsenceStatus,
  LEGAL_ROLES, LegalType
} from '../../core/models/models';

/** Uma decisão sobre uma candidatura, à espera de confirmação. */
interface DecisaoCandidatura {
  id: string;
  tipo: 'avancar' | 'anular';
  de: RecruitmentStatus;
  para: RecruitmentStatus;
  titulo: string;
  candidato: string;
  aviso: string;
  confirmar: string;
  placeholder: string;
  motivoObrigatorio: boolean;
  perigo: boolean;
}
type AppFilter = 'todas' | 'pendentes' | 'curso' | 'aprovadas' | 'fechadas';
type Tab = 'overview' | 'officers' | 'ranks' | 'units' | 'fleet' | 'alert' | 'civilians' | 'legal' | 'patrols' | 'stats' | 'applications' | 'exams' | 'promotions' | 'warrants' | 'resets' | 'audit' | 'assets' | 'news' | 'absences';
type OfficerDraft = Omit<Officer, 'id'> & { id?: string };
type VehicleDraft = Omit<Vehicle, 'id'> & { id?: string };

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AvatarComponent, StatusBadgeComponent, RouterLink, PaginatorComponent, CivilianDetailsComponent, PatrolReportDetailsComponent, ChatThreadComponent, AuditLogComponent],
  template: `
    <section class="max-w-7xl mx-auto px-4 py-10">
      <header class="gov-card p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8">
        <div class="w-11 h-11 rounded-xl bg-red-500/15 text-red-300 grid place-items-center shrink-0">
          <svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>
        </div>
        <div class="flex-1">
          <div class="flex items-center gap-3 flex-wrap">
            <h1 class="font-display text-2xl text-white">Painel de Comando</h1>
            @if (auth.isAdmin()) {
              <span class="chip bg-red-500/15 text-red-300 border border-red-500/30">Acesso Total</span>
            } @else {
              <span class="chip bg-gold-500/15 text-gold-300 border border-gold-500/30">Acesso de Comando</span>
            }
          </div>
          <p class="text-gold-400 text-sm">{{ auth.currentUser()?.rank }} · {{ auth.currentUser()?.name }}</p>
        </div>
        @if (tab() !== 'overview') {
          <button (click)="irPara('overview')" class="btn-ghost text-xs">← Voltar ao painel</button>
        }
      </header>

      <!-- OVERVIEW -->
      @if (tab() === 'overview') {
        <!-- KPIs -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <button (click)="irPara('officers')" class="gov-card p-5 text-left hover:border-gold-500/50 transition-colors">
            <div class="flex items-center justify-between">
              <div class="font-display text-3xl text-emerald-400">{{ data.onDutyCount() }}<span class="text-base text-slate-500">/{{ data.officers().length }}</span></div>
              <div class="w-10 h-10 rounded-lg bg-emerald-500/15 text-emerald-300 grid place-items-center"><svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm14 10v-2a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11"/></svg></div>
            </div>
            <div class="gov-label mt-2">Agentes em serviço</div>
          </button>
          <button (click)="irPara('civilians')" class="gov-card p-5 text-left hover:border-gold-500/50 transition-colors">
            <div class="flex items-center justify-between">
              <div class="font-display text-3xl" [class]="data.pendingCivilians().length ? 'text-amber-300' : 'text-white'">{{ data.pendingCivilians().length }}</div>
              <div class="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-300 grid place-items-center"><svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm11-3 2 2 4-4"/></svg></div>
            </div>
            <div class="gov-label mt-2">Civis por validar</div>
          </button>
          <button (click)="irPara('legal')" class="gov-card p-5 text-left hover:border-gold-500/50 transition-colors">
            <div class="flex items-center justify-between">
              <div class="font-display text-3xl" [class]="pendingLegalPros() ? 'text-amber-300' : 'text-white'">{{ pendingLegalPros() }}</div>
              <div class="w-10 h-10 rounded-lg bg-gold-500/15 text-gold-400 grid place-items-center"><svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 3v18M3 7l9-4 9 4M5 10v6M19 10v6M3 16h4M17 16h4"/></svg></div>
            </div>
            <div class="gov-label mt-2">Advogados por validar</div>
          </button>
          <button (click)="irPara('patrols')" class="gov-card p-5 text-left hover:border-gold-500/50 transition-colors">
            <div class="flex items-center justify-between">
              <div class="font-display text-3xl text-white">{{ data.patrolReports().length }}</div>
              <div class="w-10 h-10 rounded-lg bg-sky-500/15 text-sky-300 grid place-items-center"><svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg></div>
            </div>
            <div class="gov-label mt-2">Relatórios de patrulha</div>
          </button>
        </div>

        <div class="grid lg:grid-cols-3 gap-6">
          <!-- Acessos de gestão -->
          <div class="lg:col-span-2">
            <h3 class="font-display text-lg text-white mb-3">Áreas de gestão</h3>
            <!-- Agrupadas por assunto: dezasseis cartões seguidos não se leem. -->
            <div class="space-y-6">
              @for (g of gruposVisiveis(); track g.nome) {
                <div>
                  <div class="flex items-center gap-2 mb-2.5">
                    <span class="text-[11px] tracking-[0.15em] font-semibold uppercase" [class]="g.cor">{{ g.nome }}</span>
                    <span class="h-px flex-1 bg-white/10"></span>
                  </div>
                  <div class="grid sm:grid-cols-2 gap-4">
                    @for (c of g.cartoes; track c.tab) {
                      <button (click)="irPara(c.tab)" class="gov-card p-4 text-left flex gap-3 hover:border-gold-500/40 transition-colors group">
                        <div class="w-10 h-10 rounded-lg grid place-items-center shrink-0 group-hover:scale-105 transition-transform" [class]="c.tint" [innerHTML]="safeIcon(c.icon)"></div>
                        <div><div class="font-semibold text-white text-sm">{{ c.title }}</div><div class="text-xs text-slate-400 mt-0.5">{{ c.desc }}</div></div>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- Coluna lateral -->
          <div class="space-y-6">
            <div class="gov-card p-5">
              <div class="gov-label mb-1">Nível de Alerta Atual</div>
              <div class="font-display text-2xl" [class]="alertTxt()">{{ data.alert().level }}</div>
              <p class="text-slate-400 text-xs mt-1">{{ data.alert().message }}</p>
              <button (click)="irPara('alert')" class="btn-ghost !py-1.5 text-xs mt-3 w-full justify-center">Alterar nível</button>
            </div>
            <div class="gov-card p-5">
              <h3 class="font-display text-base text-white mb-3">Efetivo por divisão</h3>
              @for (d of divisionStats(); track d.name) {
                <div class="mb-2.5">
                  <div class="flex justify-between text-xs mb-1"><span class="text-slate-300">{{ d.name }}</span><span class="text-slate-400">{{ d.count }}</span></div>
                  <div class="h-1.5 rounded-full bg-navy-800 overflow-hidden"><div class="h-full bg-gold-500" [style.width.%]="d.pct"></div></div>
                </div>
              }
            </div>
            <div class="gov-card p-5">
              <div class="flex items-baseline justify-between mb-3">
                <h3 class="font-display text-base text-white">Agentes por unidade</h3>
                <span class="text-xs text-slate-400">{{ officersInAnyUnit() }} em unidades</span>
              </div>
              @for (u of unitStats(); track u.name) {
                <div class="mb-2.5">
                  <div class="flex justify-between text-xs mb-1"><span class="text-slate-300">{{ u.name }}</span><span class="text-slate-400">{{ u.count }}</span></div>
                  <div class="h-1.5 rounded-full bg-navy-800 overflow-hidden"><div class="h-full bg-sky-400" [style.width.%]="u.pct"></div></div>
                </div>
              } @empty {
                <p class="text-xs text-slate-500">Sem unidades definidas.</p>
              }
            </div>
          </div>
        </div>
      }

      <!-- OFFICERS -->
      @if (tab() === 'officers' && auth.canManageAgents()) {
        <div class="flex justify-between items-center mb-4">
          <h3 class="font-display text-lg text-white">Gestão de Agentes</h3>
          <button (click)="openOfficer()" class="btn-gold text-sm">+ Novo Agente</button>
        </div>

        <!-- Filtros -->
        <div class="gov-card p-3 mb-4 grid gap-2 md:grid-cols-6">
          <input [value]="fName()" (input)="fName.set($any($event.target).value); pgOfficers.set(1)" class="field md:col-span-2" placeholder="Nome ou distintivo…" />
          <select [value]="fRank()" (change)="fRank.set($any($event.target).value); pgOfficers.set(1)" class="field">
            <option value="Todas">Patente (todas)</option>
            @for (r of ranks; track r) { <option [value]="r">{{ r }}</option> }
          </select>
          <select [value]="fDivision()" (change)="fDivision.set($any($event.target).value); pgOfficers.set(1)" class="field">
            <option value="Todas">Divisão (todas)</option>
            @for (d of divisions; track d) { <option [value]="d">{{ d }}</option> }
          </select>
          <select [value]="fStatus()" (change)="fStatus.set($any($event.target).value); pgOfficers.set(1)" class="field">
            <option value="Todos">Estado (todos)</option>
            @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
          </select>
        </div>
        <div class="flex flex-wrap items-center gap-3 mb-3 text-xs">
          <span class="text-slate-400">{{ filteredOfficers().length }} de {{ data.officers().length }} agente(s)</span>
          <label class="flex items-center gap-1.5 text-slate-300 cursor-pointer">
            <input type="checkbox" [checked]="hideOffDuty()" (change)="hideOffDuty.set($any($event.target).checked); pgOfficers.set(1)" class="accent-gold-500 w-3.5 h-3.5" />
            Esconder "Fora de Serviço"
          </label>
          <button (click)="clearOfficerFilters()" class="text-slate-400 hover:text-gold-400">Limpar filtros</button>
        </div>

        <div class="gov-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">Agente</th><th class="px-4 py-3">UID</th><th class="px-4 py-3">Distintivo</th><th class="px-4 py-3 hidden md:table-cell">Patente</th><th class="px-4 py-3 hidden lg:table-cell">Divisão</th><th class="px-4 py-3">Estado</th><th class="px-4 py-3 text-right">Ações</th></tr>
              </thead>
              <tbody>
                @for (o of pagedOfficers(); track o.id) {
                  <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                    <td class="px-4 py-3"><div class="flex items-center gap-3"><app-avatar [name]="o.name" [color]="o.photo" [photoUrl]="o.photoUrl" [size]="34" /><span class="text-white">{{ o.name }}</span>@if (o.role === 'admin') { <span class="chip bg-red-500/15 text-red-300 border border-red-500/30 !py-0.5">Admin</span> }</div></td>
                    <td class="px-4 py-3 font-mono text-slate-400 text-xs">{{ o.uid || '—' }}</td>
                    <td class="px-4 py-3 font-mono text-gold-400">#{{ o.badge }}</td>
                    <td class="px-4 py-3 text-slate-300 hidden md:table-cell">{{ o.rank }}</td>
                    <td class="px-4 py-3 text-slate-400 hidden lg:table-cell">{{ o.division }}</td>
                    <td class="px-4 py-3"><app-status-badge [status]="o.status" /></td>
                    <td class="px-4 py-3">
                      <div class="flex justify-end gap-1">
                        <button (click)="openOfficer(o)" class="p-1.5 rounded hover:bg-white/10 text-slate-300" title="Editar"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
                        <button (click)="resetOfficer(o)" class="p-1.5 rounded hover:bg-gold-500/20 text-gold-300" title="Repor password"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></button>
                        <button (click)="removeOfficer(o)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Eliminar"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="px-4 py-10 text-center text-slate-500">Nenhum agente corresponde aos filtros.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="filteredOfficers().length" [page]="pgOfficers()" [pageSize]="pageSize" (pageChange)="pgOfficers.set($event)" />
        </div>
      }

      <!-- RANKS (Drag & Drop) -->
      @if (tab() === 'ranks' && auth.canManageRanks()) {
        <h3 class="font-display text-lg text-white mb-1">Editar Cargos</h3>
        <p class="text-sm text-slate-400 mb-4">Arrasta cada agente para a coluna da patente pretendida. A alteração é guardada automaticamente.</p>
        <div class="flex gap-3 overflow-x-auto pb-4">
          @for (r of ranks; track r) {
            <div class="w-64 shrink-0 gov-card p-3 transition-colors" [class.ring-2]="dragOver() === r" [class.ring-gold-500]="dragOver() === r"
                 (dragover)="allowDrop($event, r)" (dragleave)="dragOver.set(null)" (drop)="onDrop(r)">
              <div class="gov-label mb-2 flex items-center justify-between">
                <span class="truncate">{{ r }}</span>
                <span class="chip bg-navy-700 text-slate-300 border border-white/10 !py-0.5">{{ byRank(r).length }}</span>
              </div>
              <div class="space-y-2 min-h-[48px]">
                @for (o of byRank(r); track o.id) {
                  <div draggable="true" (dragstart)="dragId.set(o.id)" (dragend)="dragId.set(null); dragOver.set(null)"
                       class="rounded-lg border border-white/10 bg-navy-950/60 p-2 flex items-center gap-2 cursor-grab active:cursor-grabbing hover:border-gold-500/40">
                    <app-avatar [name]="o.name" [color]="o.photo" [photoUrl]="o.photoUrl" [size]="28" />
                    <div class="min-w-0">
                      <div class="text-sm text-white truncate">{{ o.name }}</div>
                      <div class="text-[10px] text-gold-500 font-mono">#{{ o.badge }} · {{ o.division }}</div>
                    </div>
                  </div>
                } @empty {
                  <div class="text-[11px] text-slate-600 text-center py-3 border border-dashed border-white/10 rounded-lg">largar aqui</div>
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- UNITS -->
      @if (tab() === 'units' && auth.canManageUnits()) {
        <h3 class="font-display text-lg text-white mb-1">Unidades / Divisões</h3>
        <p class="text-sm text-slate-400 mb-4">Cria e gere as unidades do departamento. Unidades "ocultas" não são visíveis aos civis no efetivo público.</p>
        <div class="gov-card p-4 mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
          <input [value]="newUnitName()" (input)="newUnitName.set($any($event.target).value)" (keyup.enter)="createUnit()" class="field" placeholder="Nome da nova unidade…" />
          <label class="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-950/60 px-3 text-sm text-slate-200 cursor-pointer">
            <input type="checkbox" [checked]="newUnitHidden()" (change)="newUnitHidden.set($any($event.target).checked)" class="accent-gold-500 w-4 h-4" />
            Oculta aos civis
          </label>
          <button (click)="createUnit()" class="btn-gold text-sm">+ Criar Unidade</button>
        </div>
        <div class="gov-card overflow-hidden">
          <table class="w-full text-sm">
            <thead class="bg-navy-800 text-slate-300 text-left">
              <tr><th class="px-4 py-3">Unidade</th><th class="px-4 py-3">Visibilidade</th><th class="px-4 py-3">Agentes</th><th class="px-4 py-3 text-right">Ações</th></tr>
            </thead>
            <tbody>
              @for (u of pagedUnits(); track u.id) {
                <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                  <td class="px-4 py-3 text-white">{{ u.name }}</td>
                  <td class="px-4 py-3">
                    <button (click)="data.toggleUnitHidden(u.id)" class="chip cursor-pointer" [class]="u.hidden ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'">{{ u.hidden ? 'Oculta' : 'Pública' }}</button>
                  </td>
                  <td class="px-4 py-3 text-slate-400">{{ unitCount(u.name) }}</td>
                  <td class="px-4 py-3 text-right">
                    <button (click)="removeUnit(u)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Eliminar"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="4" class="px-4 py-10 text-center text-slate-500">Sem unidades definidas.</td></tr>
              }
            </tbody>
          </table>
          <app-paginator [total]="data.units().length" [page]="pgUnit()" [pageSize]="pageSize" (pageChange)="pgUnit.set($event)" />
        </div>
      }

      <!-- FLEET -->
      @if (tab() === 'fleet') {
        <div class="flex justify-between items-center mb-4">
          <h3 class="font-display text-lg text-white">Gestão da Frota</h3>
          <button (click)="openVehicle()" class="btn-gold text-sm">+ Nova Viatura</button>
        </div>
        <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          @for (v of data.vehicles(); track v.id) {
            <div class="gov-card p-5">
              <div class="flex justify-between items-start gap-2">
                <h4 class="font-semibold text-white">{{ v.name }}</h4>
                <span class="w-3 h-3 rounded-full shrink-0 mt-1" [style.background]="v.accent"></span>
              </div>
              <div class="chip mt-2 bg-navy-700 text-gold-400 border border-white/10">{{ v.category }}</div>
              <div class="text-xs text-slate-400 mt-3 space-y-1">
                <div>Unidade: <span class="text-slate-200">{{ v.unit }}</span></div>
                <div>Vel. máx.: <span class="text-slate-200">{{ v.topSpeed }} km/h</span> · Trip.: <span class="text-slate-200">{{ v.crew }}</span></div>
              </div>
              <div class="flex gap-2 mt-4">
                <button (click)="openVehicle(v)" class="btn-ghost flex-1 justify-center !py-1.5 text-xs">Editar</button>
                <button (click)="removeVehicle(v)" class="btn-ghost flex-1 justify-center !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300">Eliminar</button>
              </div>
            </div>
          }
        </div>
      }

      <!-- ALERT -->
      @if (tab() === 'alert') {
        <div class="max-w-2xl">
          <h3 class="font-display text-lg text-white mb-4">Nível de Alerta da Cidade</h3>
          <div class="gov-card p-6">
            <div class="grid grid-cols-3 gap-3 mb-5">
              @for (l of levels; track l) {
                <button (click)="draftAlert.level = l" class="rounded-xl border-2 py-4 font-display text-lg transition-all"
                        [class]="draftAlert.level === l ? levelActive(l) : 'border-white/10 text-slate-400 hover:border-white/20'">
                  {{ l }}
                </button>
              }
            </div>
            <label class="gov-label">Mensagem pública</label>
            <textarea [value]="draftAlert.message" (input)="draftAlert.message = $any($event.target).value" rows="3" class="field mt-1 mb-4"></textarea>
            <button (click)="saveAlert()" class="btn-gold">Publicar Alerta</button>
            @if (alertSaved()) { <span class="ml-3 text-sm text-emerald-400">✓ Nível de alerta atualizado.</span> }
          </div>
        </div>
      }

      <!-- CIVILIANS -->
      @if (tab() === 'civilians') {
        <div class="flex items-end justify-between gap-3 mb-4 flex-wrap">
          <div>
            <h3 class="font-display text-lg text-white mb-1">Cidadãos</h3>
            <p class="text-sm text-slate-400">Regista, edita e valida os cidadãos. Só civis válidos podem abrir queixas.</p>
          </div>
          <button (click)="openCreateCivil()" class="btn-gold text-sm shrink-0">+ Criar Civil</button>
        </div>
        <div class="gov-card overflow-hidden">
          <div class="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 flex-wrap">
            <h4 class="font-display text-base text-white">{{ filteredCivilians().length }} cidadão(s)</h4>
            <input [value]="civSearch()" (input)="civSearch.set($any($event.target).value); pgCivil.set(1)" placeholder="Procurar por nome ou NSS…" class="field !py-1.5 text-sm w-full sm:w-64" />
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3 w-14"></th><th class="px-4 py-3">Nome Completo</th><th class="px-4 py-3">NSS / CC</th><th class="px-4 py-3">Estado</th><th class="px-4 py-3 hidden md:table-cell">Revisto por</th><th class="px-4 py-3 hidden lg:table-cell">Registado</th><th class="px-4 py-3 text-right">Ações</th></tr>
              </thead>
              <tbody>
                @for (c of pagedCivilians(); track c.id) {
                  <tr (click)="civDetails.set(c)" class="border-t border-white/5 hover:bg-white/[0.04] cursor-pointer" title="Ver detalhes do civil">
                    <td class="px-4 py-2"><app-avatar [name]="c.fullName" [photoUrl]="c.photoUrl" [size]="36" /></td>
                    <td class="px-4 py-3 text-white">{{ c.fullName }}</td>
                    <td class="px-4 py-3 font-mono text-gold-400">{{ c.nss }}</td>
                    <td class="px-4 py-3"><span class="chip" [class]="civCls(c.status)">{{ c.status }}</span></td>
                    <td class="px-4 py-3 text-slate-400 hidden md:table-cell">{{ c.reviewedBy || (registouCivil(c) ? 'registado por ' + registouCivil(c) : '—') }}</td>
                    <td class="px-4 py-3 text-slate-400 hidden lg:table-cell">{{ c.createdAt ? fmt(c.createdAt) : '—' }}</td>
                    <td class="px-4 py-3">
                      <div class="flex justify-end gap-1.5 flex-wrap" (click)="$event.stopPropagation()">
                        <button (click)="openEditCivil(c)" class="btn-ghost !py-1 !px-2 text-xs">Editar</button>
                        <button (click)="approve(c.id)" [disabled]="c.status === 'Válido'" class="btn-ghost !py-1 !px-2 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300 disabled:opacity-40">Aceitar</button>
                        <button (click)="reject(c.id)" [disabled]="c.status === 'Rejeitado'" class="btn-ghost !py-1 !px-2 text-xs hover:!border-red-500/50 hover:!text-red-300 disabled:opacity-40">Rejeitar</button>
                        <button (click)="resetCivil(c.id, c.fullName)" class="btn-ghost !py-1 !px-2 text-xs hover:!border-gold-500/50 hover:!text-gold-300" title="Repor password">🔑</button>
                        <button (click)="removeCivil(c)" class="btn-ghost !py-1 !px-2 text-xs hover:!border-red-500/50 hover:!text-red-300" title="Apagar civil">🗑</button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="px-4 py-10 text-center text-slate-500">Nenhum cidadão corresponde à pesquisa.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="filteredCivilians().length" [page]="pgCivil()" [pageSize]="pageSize" (pageChange)="pgCivil.set($event)" />
        </div>
      }

      <!-- LEGAL VALIDATION -->
      @if (tab() === 'legal') {
        <h3 class="font-display text-lg text-white mb-1">Membros do Departamento de Justiça</h3>
        <p class="text-sm text-slate-400 mb-4">
          Aprova ou rejeita o estatuto — só um membro "Válido" pode iniciar sessão no Portal Jurídico.
          {{ auth.isAdmin() ? 'O cargo muda-se aqui, na própria linha.' : 'O cargo só é alterável por um administrador.' }}
        </p>
        <div class="gov-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">Nome</th><th class="px-4 py-3">Cédula/Ordem</th><th class="px-4 py-3">Cargo</th><th class="px-4 py-3">Estado</th><th class="px-4 py-3 hidden md:table-cell">Revisto por</th><th class="px-4 py-3 text-right">Ações</th></tr>
              </thead>
              <tbody>
                @for (l of pagedLegals(); track l.id) {
                  <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                    <td class="px-4 py-3 text-white">{{ l.fullName }}</td>
                    <td class="px-4 py-3 font-mono text-gold-400">{{ l.barNumber }}</td>
                    <td class="px-4 py-3">
                      @if (auth.isAdmin()) {
                        <select [value]="l.type" (change)="mudarCargo(l, $any($event.target).value)"
                                class="field !py-1 text-xs w-52" title="Cargo no Departamento de Justiça">
                          @if (!cargosDoj.includes($any(l.type))) { <option [value]="l.type">{{ l.type }}</option> }
                          @for (c of cargosDoj; track c) { <option [value]="c">{{ c }}</option> }
                        </select>
                      } @else {
                        <span class="text-slate-300">{{ l.type }}</span>
                      }
                    </td>
                    <td class="px-4 py-3"><span class="chip" [class]="civCls(l.status)">{{ l.status }}</span></td>
                    <td class="px-4 py-3 text-slate-400 hidden md:table-cell">{{ l.reviewedBy || '—' }}</td>
                    <td class="px-4 py-3">
                      <div class="flex justify-end gap-1.5">
                        <button (click)="approveLegal(l.id)" [disabled]="l.status === 'Válido'" class="btn-ghost !py-1 !px-2 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300 disabled:opacity-40">Aceitar</button>
                        <button (click)="rejectLegal(l.id)" [disabled]="l.status === 'Rejeitado'" class="btn-ghost !py-1 !px-2 text-xs hover:!border-red-500/50 hover:!text-red-300 disabled:opacity-40">Rejeitar</button>
                        <button (click)="resetLegal(l.id, l.fullName)" class="btn-ghost !py-1 !px-2 text-xs hover:!border-gold-500/50 hover:!text-gold-300" title="Repor password">🔑</button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="px-4 py-10 text-center text-slate-500">Sem registos jurídicos.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="data.legals().length" [page]="pgLegal()" [pageSize]="pageSize" (pageChange)="pgLegal.set($event)" />
        </div>
      }

      <!-- PATROL LOGS -->
      @if (tab() === 'patrols') {
        <h3 class="font-display text-lg text-white mb-1">Logs de Patrulha</h3>
        <p class="text-sm text-slate-400 mb-4">Todos os relatórios submetidos pelos agentes no fim de cada patrulha.</p>
        <div class="gov-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm whitespace-nowrap">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">Agente</th><th class="px-4 py-3 hidden lg:table-cell">Acompanhado</th><th class="px-4 py-3">Entrada</th><th class="px-4 py-3">Saída</th><th class="px-4 py-3">Tipo</th><th class="px-4 py-3">Zona</th><th class="px-4 py-3">Viaturas</th><th class="px-4 py-3 text-right">Ações</th></tr>
              </thead>
              <tbody>
                @for (r of pagedPatrols(); track r.id) {
                  <tr class="border-t border-white/5 hover:bg-white/[0.03] align-top">
                    <td class="px-4 py-3 text-white">{{ r.officerName }}</td>
                    <td class="px-4 py-3 text-slate-400 hidden lg:table-cell">{{ r.accompaniedBy || '—' }}</td>
                    <td class="px-4 py-3 text-slate-400">{{ fmt(r.entryAt) }}</td>
                    <td class="px-4 py-3 text-slate-400">{{ fmt(r.exitAt) }}</td>
                    <td class="px-4 py-3"><span class="chip" [class]="r.patrolType === 'Normal' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'">{{ r.patrolType }}</span></td>
                    <td class="px-4 py-3 text-slate-300">{{ r.zone || '—' }}</td>
                    <td class="px-4 py-3 text-slate-300 whitespace-normal max-w-[220px]">{{ r.vehicles || '—' }}</td>
                    <td class="px-4 py-3 text-right">
                      <div class="flex justify-end gap-1">
                        <button (click)="patrolView.set(r)" class="p-1.5 rounded hover:bg-white/10 text-slate-300" title="Ver relatório"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg></button>
                        <button (click)="removePatrol(r)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Eliminar"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="8" class="px-4 py-10 text-center text-slate-500">Sem relatórios de patrulha.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="data.patrolReports().length" [page]="pgPatrol()" [pageSize]="pageSize" (pageChange)="pgPatrol.set($event)" />
        </div>
      }

      <!-- STATS -->
      @if (tab() === 'stats') {
        <h3 class="font-display text-lg text-white mb-1">Estatísticas dos Agentes</h3>
        <p class="text-sm text-slate-400 mb-4">Desempenho calculado a partir dos relatórios de patrulha submetidos ({{ data.patrolReports().length }} no total). Clica num agente para ver os gráficos.</p>

        <!-- Detalhe com gráficos -->
        @if (statDetail(); as d) {
          <div class="gov-card p-5 mb-5">
            <div class="flex items-center justify-between mb-4">
              <h4 class="font-display text-lg text-white">{{ d.name }}</h4>
              <button (click)="statOfficer.set(null)" class="btn-ghost !py-1 text-xs">Fechar ✕</button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3"><div class="font-display text-2xl text-gold-400">{{ d.count }}</div><div class="gov-label mt-1">Patrulhas</div></div>
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3"><div class="font-display text-2xl text-white">{{ d.totalHours.toFixed(1) }}h</div><div class="gov-label mt-1">Horas totais</div></div>
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3"><div class="font-display text-2xl text-white">{{ d.avg.toFixed(1) }}h</div><div class="gov-label mt-1">Média/turno</div></div>
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3"><div class="font-display text-2xl text-amber-300">{{ d.transito }}</div><div class="gov-label mt-1">Trânsito</div></div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3">
                <div class="gov-label">Viatura preferida</div>
                <div class="text-white font-semibold mt-1 truncate" [title]="d.topVehicle">{{ d.topVehicle }}</div>
              </div>
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3">
                <div class="gov-label">Parceiro mais frequente</div>
                <div class="text-white font-semibold mt-1 truncate" [title]="d.topPartner">{{ d.topPartner }}</div>
              </div>
              <div class="rounded-lg bg-navy-950/60 border border-white/5 p-3">
                <div class="gov-label">Patrulhas a solo</div>
                <div class="text-white font-semibold mt-1">{{ d.soloCount }} <span class="text-slate-500 text-sm">({{ d.soloPct }}%)</span></div>
              </div>
            </div>

            <div class="grid lg:grid-cols-2 gap-6">
              <!-- Patrulhas por tipo -->
              <div>
                <div class="gov-label mb-3">Patrulhas por tipo</div>
                @if (d.typeBars.length) {
                  <div class="space-y-2">
                    @for (b of d.typeBars; track b.label) {
                      <div>
                        <div class="flex justify-between text-xs mb-1"><span class="text-slate-300">{{ b.label }}</span><span class="text-slate-400">{{ b.count }}</span></div>
                        <div class="h-2.5 rounded-full bg-navy-800 overflow-hidden"><div class="h-full bg-gold-500 rounded-full transition-all" [style.width.%]="b.pct"></div></div>
                      </div>
                    }
                  </div>
                } @else { <p class="text-sm text-slate-500">Sem dados.</p> }
              </div>

              <!-- Horas por patrulha (últimas 12) -->
              <div>
                <div class="gov-label mb-3">Duração das últimas patrulhas (h)</div>
                @if (d.hourBars.length) {
                  <div class="flex items-end gap-1.5 h-32 border-b border-white/10 pb-0.5">
                    @for (h of d.hourBars; track $index) {
                      <div class="flex-1 flex flex-col items-center justify-end h-full" [title]="fmt(h.date) + ' · ' + h.hours.toFixed(1) + 'h'">
                        <div class="w-full rounded-t bg-sky-500/70 hover:bg-sky-400 transition-all min-h-[2px]" [style.height.%]="h.pct"></div>
                      </div>
                    }
                  </div>
                } @else { <p class="text-sm text-slate-500">Sem dados.</p> }
              </div>
            </div>

            <div class="grid lg:grid-cols-2 gap-6 mt-6">
              <!-- Viaturas mais utilizadas -->
              <div>
                <div class="gov-label mb-3">Viaturas mais utilizadas</div>
                @if (d.vehicleBars.length) {
                  <div class="space-y-2">
                    @for (b of d.vehicleBars; track b.label) {
                      <div>
                        <div class="flex justify-between text-xs mb-1 gap-2"><span class="text-slate-300 truncate" [title]="b.label">{{ b.label }}</span><span class="text-slate-400 shrink-0">{{ b.count }}</span></div>
                        <div class="h-2.5 rounded-full bg-navy-800 overflow-hidden"><div class="h-full bg-emerald-500 rounded-full transition-all" [style.width.%]="b.pct"></div></div>
                      </div>
                    }
                  </div>
                } @else { <p class="text-sm text-slate-500">Sem viaturas registadas nos relatórios.</p> }
              </div>

              <!-- Com quem patrulha mais -->
              <div>
                <div class="gov-label mb-3">Com quem patrulha mais</div>
                @if (d.partnerBars.length) {
                  <div class="space-y-2">
                    @for (b of d.partnerBars; track b.label) {
                      <div>
                        <div class="flex justify-between text-xs mb-1 gap-2"><span class="text-slate-300 truncate" [title]="b.label">{{ b.label }}</span><span class="text-slate-400 shrink-0">{{ b.count }}</span></div>
                        <div class="h-2.5 rounded-full bg-navy-800 overflow-hidden"><div class="h-full bg-indigo-500 rounded-full transition-all" [style.width.%]="b.pct"></div></div>
                      </div>
                    }
                  </div>
                } @else { <p class="text-sm text-slate-500">Patrulhou sempre a solo.</p> }
              </div>

              <!-- Zonas mais patrulhadas -->
              <div>
                <div class="gov-label mb-3">Zonas mais patrulhadas</div>
                @if (d.zoneBars.length) {
                  <div class="space-y-2">
                    @for (b of d.zoneBars; track b.label) {
                      <div>
                        <div class="flex justify-between text-xs mb-1 gap-2"><span class="text-slate-300 truncate" [title]="b.label">{{ b.label }}</span><span class="text-slate-400 shrink-0">{{ b.count }}</span></div>
                        <div class="h-2.5 rounded-full bg-navy-800 overflow-hidden"><div class="h-full bg-rose-500 rounded-full transition-all" [style.width.%]="b.pct"></div></div>
                      </div>
                    }
                  </div>
                } @else { <p class="text-sm text-slate-500">Sem zonas indicadas.</p> }
              </div>

              <!-- Dias da semana -->
              <div>
                <div class="gov-label mb-3">Patrulhas por dia da semana</div>
                <div class="flex items-end gap-2 h-28 border-b border-white/10 pb-0.5">
                  @for (w of d.weekBars; track w.label) {
                    <div class="flex-1 flex flex-col items-center justify-end h-full" [title]="w.label + ': ' + w.count + ' patrulha(s)'">
                      <div class="text-[10px] text-slate-400 mb-1">{{ w.count || '' }}</div>
                      <div class="w-full rounded-t bg-gold-500/70 hover:bg-gold-400 transition-all min-h-[2px]" [style.height.%]="w.pct"></div>
                    </div>
                  }
                </div>
                <div class="flex gap-2 mt-1">
                  @for (w of d.weekBars; track w.label) {
                    <div class="flex-1 text-center text-[10px] text-slate-500">{{ w.label }}</div>
                  }
                </div>
              </div>
            </div>
          </div>
        }

        <div class="gov-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm whitespace-nowrap">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">#</th><th class="px-4 py-3">Agente</th><th class="px-4 py-3 text-right">Patrulhas</th><th class="px-4 py-3 text-right">Horas totais</th><th class="px-4 py-3 text-right">Média/turno</th><th class="px-4 py-3 text-right">Trânsito</th><th class="px-4 py-3">Última patrulha</th></tr>
              </thead>
              <tbody>
                @for (s of pagedStats(); track s.name; let i = $index) {
                  <tr (click)="statOfficer.set(s.name)" class="border-t border-white/5 hover:bg-white/[0.03] cursor-pointer" [style.background]="statOfficer() === s.name ? 'rgba(230,182,76,0.06)' : ''">
                    <td class="px-4 py-3 text-slate-500">{{ statsStart() + i + 1 }}</td>
                    <td class="px-4 py-3 text-white">{{ s.name }}</td>
                    <td class="px-4 py-3 text-right font-display text-gold-400">{{ s.count }}</td>
                    <td class="px-4 py-3 text-right text-slate-300">{{ s.hours.toFixed(1) }}h</td>
                    <td class="px-4 py-3 text-right text-slate-400">{{ (s.hours / s.count).toFixed(1) }}h</td>
                    <td class="px-4 py-3 text-right"><span class="chip bg-amber-500/15 text-amber-300 border border-amber-500/30">{{ s.transito }}</span></td>
                    <td class="px-4 py-3 text-slate-400">{{ fmt(s.last) }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" class="px-4 py-10 text-center text-slate-500">Ainda não há relatórios de patrulha para calcular estatísticas.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="officerStats().length" [page]="pgStats()" [pageSize]="pageSize" (pageChange)="pgStats.set($event)" />
        </div>
      }

      <!-- NOTÍCIAS: CONFIRMAÇÃO -->
      @if (tab() === 'news' && auth.isSupervision()) {
        <div class="mb-4">
          <h3 class="font-display text-lg text-white">Notícias por Confirmar</h3>
          <p class="text-sm text-slate-400">Comunicados escritos por Relações Públicas, à espera de confirmação para irem para a página inicial.</p>
        </div>

        <div class="space-y-3">
          @for (n of data.newsPendentes(); track n.id) {
            <article class="gov-card p-5">
              <div class="flex gap-4 items-start">
                @if (n.imageUrl) {
                  <img [src]="n.imageUrl" alt="" class="w-28 h-20 rounded-lg object-cover border border-white/10 shrink-0" />
                }
                <div class="min-w-0 flex-1">
                  <h4 class="font-display text-lg text-white">{{ n.title }}</h4>
                  <div class="text-[11px] text-slate-500 mt-1">{{ fmt(n.createdAt) }} · {{ n.author }}</div>
                  <p class="text-sm text-slate-300 leading-relaxed mt-2 whitespace-pre-line line-clamp-3">{{ n.body }}</p>
                  <div class="flex gap-2 mt-3 flex-wrap">
                    <button (click)="newsView.set(n)" class="btn-ghost !py-1 !px-2 text-xs">Ver completa</button>
                    <button (click)="confirmarNoticia(n)" class="btn-ghost !py-1 !px-2 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300">Confirmar e publicar</button>
                    <button (click)="recusarNoticia(n)" class="btn-ghost !py-1 !px-2 text-xs !text-red-300 hover:!border-red-500/40">Recusar</button>
                  </div>
                </div>
              </div>
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Não há notícias à espera de confirmação.</div>
          }
        </div>

        @if (newsRecusadas().length) {
          <h4 class="font-display text-white mt-8 mb-3">Recusadas recentemente</h4>
          <div class="space-y-2">
            @for (n of newsRecusadas(); track n.id) {
              <div class="gov-card px-5 py-3 flex items-center justify-between gap-3 flex-wrap">
                <div class="min-w-0">
                  <div class="text-white text-sm font-medium truncate">{{ n.title }}</div>
                  <div class="text-xs text-slate-400">{{ n.author }}{{ n.reviewNote ? ' · ' + n.reviewNote : '' }}</div>
                </div>
                <button (click)="confirmarNoticia(n)" class="btn-ghost !py-1 !px-2 text-xs shrink-0">Publicar mesmo assim</button>
              </div>
            }
          </div>
        }
      }

      <!-- CANDIDATURAS -->
      @if (tab() === 'applications' && auth.canManageNews()) {
        <div class="flex items-center justify-between gap-3 mb-4 flex-wrap">
          <div>
            <h3 class="font-display text-lg text-white">Candidaturas de Recrutamento</h3>
            <p class="text-sm text-slate-400">
              {{ data.applications().length }} candidatura(s)
              @if (appCount('pendentes'); as n) { · <span class="text-amber-300">{{ n }} à espera de decisão</span> }
            </p>
          </div>
          @if (canOpenRecruitment()) {
            <button (click)="abrirJanela()" class="btn-ghost text-sm shrink-0"
                    [class]="data.recruitmentOpen() ? '!border-emerald-500/40 !text-emerald-300' : ''">
              {{ data.recruitmentOpen() ? 'Candidaturas abertas' : 'Candidaturas fechadas' }}
              @if (data.recruitmentClosesAt(); as q) {
                <span class="text-[11px] text-slate-400">· até {{ fmt(q) }}</span>
              }
            </button>
          }
        </div>

        @if (appDetail(); as a) {
          <div class="gov-card p-6 mb-5">
            <div class="flex items-center justify-between mb-4">
              <div>
                <h4 class="font-display text-lg text-white">{{ a.fullName }}</h4>
                <div class="text-xs text-slate-400">Conta: {{ a.civilianName }} · {{ fmt(a.createdAt) }}</div>
              </div>
              <button (click)="appView.set(null)" class="btn-ghost !py-1 text-xs">Fechar ✕</button>
            </div>
            <div class="grid sm:grid-cols-2 gap-4 text-sm">
              <div><div class="gov-label">NSS</div><div class="text-slate-200 font-mono">{{ a.nss || '—' }}</div></div>
              <div><div class="gov-label">Idade</div><div class="text-slate-200">{{ a.age }}</div></div>
              <div><div class="gov-label">Contacto telefónico</div><div class="text-slate-200">{{ a.phone || '—' }}</div></div>
              <div><div class="gov-label">Discord</div><div class="text-slate-200">{{ a.discord }}</div></div>
              <div><div class="gov-label">Nível Habilitacional</div><div class="text-slate-200">{{ a.education || '—' }}</div></div>
              <div><div class="gov-label">Estado</div><span class="chip" [class]="appCls(a.status)">{{ a.status }}</span></div>
              @if (a.presentation) {
                <div class="sm:col-span-full"><div class="gov-label">Apresentação pessoal</div><p class="text-slate-300 whitespace-pre-line">{{ a.presentation }}</p></div>
              }
              <div class="sm:col-span-full"><div class="gov-label">Motivação</div><p class="text-slate-300 whitespace-pre-line">{{ a.motivations }}</p></div>
              @if (a.objectives) {
                <div class="sm:col-span-full"><div class="gov-label">Objetivos profissionais</div><p class="text-slate-300 whitespace-pre-line">{{ a.objectives }}</p></div>
              }
              @if (a.experience) {
                <div class="sm:col-span-full"><div class="gov-label">Experiência</div><p class="text-slate-300 whitespace-pre-line">{{ a.experience }}</p></div>
              }
              <div class="sm:col-span-full"><div class="gov-label">Informações complementares</div><p class="text-slate-300 whitespace-pre-line">{{ a.other || '—' }}</p></div>
            </div>
            <div class="mt-5">
              <div class="gov-label mb-2">Documentos</div>
              <div class="flex flex-wrap gap-2">
                @for (d of a.documents ?? []; track d.index) {
                  <button (click)="openAppFile(a, d.index)" [disabled]="fileLoading()" class="btn-ghost !py-1.5 text-xs disabled:opacity-40" [title]="d.name ?? ''">
                    {{ fileLoading() ? 'A abrir…' : docLabel(d.kind) }}
                  </button>
                }
                <!-- Candidaturas do formulário antigo -->
                @if (a.hasPsychFile) {
                  <button (click)="openAppFile(a, 'psych')" [disabled]="fileLoading()" class="btn-ghost !py-1.5 text-xs disabled:opacity-40">
                    {{ fileLoading() ? 'A abrir…' : 'Exame Psicotécnico' }}
                  </button>
                }
                @if (a.hasDocsFile) {
                  <button (click)="openAppFile(a, 'docs')" [disabled]="fileLoading()" class="btn-ghost !py-1.5 text-xs disabled:opacity-40">
                    {{ fileLoading() ? 'A abrir…' : 'Documentos Complementares' }}
                  </button>
                }
                @if (!a.documents?.length && !a.hasPsychFile && !a.hasDocsFile) {
                  <span class="text-xs text-slate-500">Sem documentos anexados.</span>
                }
              </div>
            </div>
            @if (fileErro()) { <p class="text-xs text-red-300 mt-2">{{ fileErro() }}</p> }
            <!-- Percurso: só os passos que fazem sentido a partir daqui. -->
            <div class="mt-4 pt-4 border-t border-white/10">
              <div class="gov-label mb-2">Decisão</div>
              @if (passosDe(a).length) {
                <div class="flex flex-wrap gap-2">
                  @for (p of passosDe(a); track p.to) {
                    <button (click)="moverCandidatura(a, p.to)" [disabled]="aMover()"
                            class="!py-1.5 text-xs disabled:opacity-40"
                            [class]="p.to === 'Recusada' || p.to === 'Reprovada'
                              ? 'btn-ghost hover:!border-red-500/50 hover:!text-red-300'
                              : p.to === 'Aprovada' ? 'btn-gold' : 'btn-ghost hover:!border-gold-500/60'">
                      {{ p.label }}
                    </button>
                  }
                </div>
              } @else {
                <p class="text-xs text-slate-400">
                  Candidatura fechada como <span class="text-white">{{ a.status }}</span>. Não há mais passos a dar.
                </p>
              }
              @if (estadoAnterior(a); as ant) {
                <button (click)="pedirAnulacao(a)" [disabled]="aMover()"
                        class="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-300 disabled:opacity-40">
                  <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/></svg>
                  Anular último passo ({{ a.status }} → {{ ant }})
                </button>
              }

              <div class="flex flex-wrap gap-2 mt-4 pt-4 border-t border-white/5">
                <button (click)="verHistorico.set(verHistorico() === a.id ? null : a.id)" class="btn-ghost !py-1.5 text-xs">
                  {{ verHistorico() === a.id ? 'Fechar percurso' : 'Ver percurso' }}
                  <span class="text-slate-500">({{ (a.events ?? []).length }})</span>
                </button>
                <button (click)="abrirConversa(a.id)" class="btn-ghost !py-1.5 text-xs">
                  {{ conversaAberta() === a.id ? 'Fechar conversa' : 'Falar com o candidato' }}
                  <span class="text-slate-500">({{ (a.messages ?? []).length }})</span>
                </button>
                <button (click)="removeApp(a.id, a.fullName)" class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300 ml-auto">Eliminar</button>
              </div>

              <!-- Conversa com o candidato: combinar a entrevista, pedir o que falta. -->
              @if (conversaAberta() === a.id) {
                <div class="mt-3">
                  <app-chat-thread [messages]="a.messages ?? []" side="Agente" [altura]="300"
                                   (send)="data.mensagemCandidatura(a.id, $event.body, $event.imageUrl)"
                                   placeholder="Escreve ao candidato…"
                                   vazio="Ainda não falaram sobre esta candidatura." />
                </div>
              }

              <!-- Estados por onde passou -->
              @if (verHistorico() === a.id) {
                <div class="mt-3 rounded-lg border border-white/10 bg-navy-950/60 divide-y divide-white/5">
                  @for (e of (a.events ?? []); track e.id) {
                    <div class="px-4 py-2.5 flex items-start gap-3" [class.opacity-50]="!!e.revertedAt">
                      <span class="chip !py-0.5 text-[10px] shrink-0 mt-0.5" [class]="appCls(e.status)" [class.line-through]="!!e.revertedAt">{{ e.status }}</span>
                      <div class="min-w-0 flex-1">
                        <div class="text-[11px] text-slate-400">
                          {{ e.createdAt ? fmt(e.createdAt) : '—' }}{{ e.actor ? ' · ' + e.actor : '' }}
                          @if (e.revertedAt) { <span class="ml-1 text-red-300">· anulado</span> }
                          @if (e.kind === 'anulacao') { <span class="ml-1 text-amber-300">· anulação</span> }
                        </div>
                        @if (e.note) { <p class="text-sm text-slate-200 mt-0.5 whitespace-pre-line">{{ e.note }}</p> }
                      </div>
                    </div>
                  } @empty {
                    <p class="px-4 py-4 text-sm text-slate-500">Sem passagens registadas.</p>
                  }
                </div>
              }
            </div>
          </div>
        }

        <!-- Filtros por estado -->
        <div class="flex gap-2 mb-4 overflow-x-auto pb-1" role="tablist" aria-label="Filtrar candidaturas por estado">
          @for (f of appFilters; track f.key) {
            <button type="button" role="tab" [attr.aria-selected]="appFilter() === f.key" (click)="setAppFilter(f.key)"
                    class="shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors"
                    [class]="appFilter() === f.key ? f.ativo : 'border-white/10 bg-navy-900/60 text-slate-400 hover:text-white hover:border-white/25'">
              @if (f.key === 'pendentes' && appCount('pendentes')) {
                <span class="relative flex w-2 h-2">
                  <span class="absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-60 animate-ping"></span>
                  <span class="relative inline-flex w-2 h-2 rounded-full bg-amber-400"></span>
                </span>
              }
              {{ f.label }}
              <span class="min-w-[1.5rem] text-center rounded-full px-1.5 py-0.5 text-[11px] leading-none"
                    [class]="appFilter() === f.key ? 'bg-white/15' : 'bg-white/5 text-slate-500'">{{ appCount(f.key) }}</span>
            </button>
          }
        </div>

        <div class="gov-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm whitespace-nowrap">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">Candidato</th><th class="px-4 py-3 hidden sm:table-cell">Conta</th><th class="px-4 py-3">Idade</th><th class="px-4 py-3">Estado</th><th class="px-4 py-3">Data</th><th class="px-4 py-3 text-right">Ações</th></tr>
              </thead>
              <tbody>
                @for (a of pagedApplications(); track a.id) {
                  @if (a.id === firstClosedAppId()) {
                    <tr class="border-t border-white/10 bg-navy-950/70">
                      <td colspan="6" class="px-4 py-2 text-[11px] uppercase tracking-wider text-slate-500">Histórico — candidaturas encerradas</td>
                    </tr>
                  }
                  <tr class="border-t border-white/5 hover:bg-white/[0.03]"
                      [class]="isAppPending(a.status) ? 'bg-amber-500/[0.04] shadow-[inset_3px_0_0_0_rgb(251_191_36)]'
                        : isAppClosed(a.status) ? 'opacity-60 hover:opacity-100' : ''">
                    <td class="px-4 py-3 text-white">
                      <div class="flex items-center gap-2">
                        {{ a.fullName }}
                        @if (a.status === 'Nova') { <span class="text-[10px] uppercase tracking-wide text-amber-300 font-semibold">Nova</span> }
                      </div>
                    </td>
                    <td class="px-4 py-3 text-slate-400 hidden sm:table-cell">{{ a.civilianName }}</td>
                    <td class="px-4 py-3 text-slate-300">{{ a.age }}</td>
                    <td class="px-4 py-3"><span class="chip" [class]="appCls(a.status)">{{ a.status }}</span></td>
                    <td class="px-4 py-3 text-slate-400">{{ fmt(a.createdAt) }}</td>
                    <td class="px-4 py-3 text-right">
                      <div class="flex justify-end gap-1">
                        <button (click)="appView.set(a.id)" class="btn-ghost !py-1 !px-2 text-xs">Ver</button>
                        <button (click)="removeApp(a.id, a.fullName)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Eliminar"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="px-4 py-10 text-center text-slate-500">{{ appFilter() === 'todas' ? 'Sem candidaturas.' : 'Sem candidaturas neste estado.' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="filteredApplications().length" [page]="pgApps()" [pageSize]="pageSize" (pageChange)="pgApps.set($event)" />
        </div>
      }

      <!-- CERTIFICADOS -->
      <!-- EQUIPAMENTO DO EFETIVO -->
      @if (tab() === 'assets') {
        <h3 class="font-display text-lg text-white mb-1">Equipamento do Efetivo</h3>
        <p class="text-sm text-slate-400 mb-4">Todas as viaturas, armas e equipamento registados pelos agentes.</p>

        <!-- Resumo por tipo -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <button (click)="assetKind.set('Todos'); pgAsset.set(1)" class="gov-card p-4 text-left transition-colors" [class]="assetKind() === 'Todos' ? '!border-gold-500/60' : ''">
            <div class="text-xs uppercase tracking-wide text-slate-400">Total</div>
            <div class="font-display text-2xl text-white mt-1">{{ data.assets().length }}</div>
          </button>
          <button (click)="assetKind.set('Veículo'); pgAsset.set(1)" class="gov-card p-4 text-left transition-colors" [class]="assetKind() === 'Veículo' ? '!border-gold-500/60' : ''">
            <div class="text-xs uppercase tracking-wide text-sky-300">Veículos</div>
            <div class="font-display text-2xl text-white mt-1">{{ assetCount('Veículo') }}</div>
          </button>
          <button (click)="assetKind.set('Arma'); pgAsset.set(1)" class="gov-card p-4 text-left transition-colors" [class]="assetKind() === 'Arma' ? '!border-gold-500/60' : ''">
            <div class="text-xs uppercase tracking-wide text-red-300">Armas</div>
            <div class="font-display text-2xl text-white mt-1">{{ assetCount('Arma') }}</div>
          </button>
          <button (click)="assetKind.set('Equipamento'); pgAsset.set(1)" class="gov-card p-4 text-left transition-colors" [class]="assetKind() === 'Equipamento' ? '!border-gold-500/60' : ''">
            <div class="text-xs uppercase tracking-wide text-emerald-300">Equipamento</div>
            <div class="font-display text-2xl text-white mt-1">{{ assetCount('Equipamento') }}</div>
          </button>
        </div>

        <div class="gov-card overflow-hidden">
          <div class="px-5 py-3 border-b border-white/10 flex flex-wrap gap-2">
            <input [value]="assetQuery()" (input)="assetQuery.set($any($event.target).value); pgAsset.set(1)" placeholder="Procurar por agente, modelo, matrícula ou nº de série…" class="field !py-1.5 text-sm flex-1 min-w-[200px]" />
            <select [value]="assetKind()" (change)="assetKind.set($any($event.target).value); pgAsset.set(1)" class="field !py-1.5 text-sm sm:w-40">
              <option value="Todos">Todos os tipos</option>
              <option value="Veículo">Veículos</option>
              <option value="Arma">Armas</option>
              <option value="Equipamento">Equipamento</option>
            </select>
            <select [value]="assetStatusF()" (change)="assetStatusF.set($any($event.target).value); pgAsset.set(1)" class="field !py-1.5 text-sm sm:w-40">
              <option value="Todos">Todos os estados</option>
              <option value="Ativo">Ativo</option>
              <option value="Roubado">Roubado</option>
              <option value="Perdido">Perdido</option>
            </select>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm whitespace-nowrap">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr>
                  <th class="px-4 py-3">Agente</th>
                  <th class="px-4 py-3">Tipo</th>
                  <th class="px-4 py-3">Descrição</th>
                  <th class="px-4 py-3">Pago por</th>
                  <th class="px-4 py-3">Compra</th>
                  <th class="px-4 py-3">Estado</th>
                </tr>
              </thead>
              <tbody>
                @for (a of pagedAssets(); track a.id) {
                  <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                    <td class="px-4 py-3 text-white">{{ data.officerLabel(a.officerId, a.officerName) }}</td>
                    <td class="px-4 py-3"><span class="chip" [class]="assetKindCls(a.kind)">{{ a.kind }}</span></td>
                    <td class="px-4 py-3 text-slate-300">{{ assetLabel(a) || '—' }}</td>
                    <td class="px-4 py-3 text-slate-400">{{ a.buyer }}</td>
                    <td class="px-4 py-3 text-slate-400">{{ a.purchaseDate || '—' }}</td>
                    <td class="px-4 py-3"><span class="chip" [class]="assetStatusCls(a.status)">{{ a.status }}</span></td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="px-4 py-10 text-center text-slate-500">Nenhum registo corresponde aos filtros.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="filteredAssets().length" [page]="pgAsset()" [pageSize]="pageSize" (pageChange)="pgAsset.set($event)" />
        </div>
      }

      @if (tab() === 'warrants' && auth.isSupervision()) {
        <div class="mb-4">
          <h3 class="font-display text-lg text-white">Pedidos de Mandado</h3>
          <p class="text-sm text-slate-400">{{ data.warrantsPendentes().length }} por assinar.</p>
        </div>
        <div class="gov-card p-8 text-center">
          <p class="text-sm text-slate-300">Os mandados assinam-se na aba <span class="text-gold-400">Pedidos de Mandado</span> do Portal do Agente, onde está o documento completo com as provas.</p>
          <a routerLink="/agente" [queryParams]="{ s: 'mandados' }" class="btn-gold text-sm mt-4 inline-block">Abrir pedidos de mandado</a>
        </div>
      }

      <!-- SUGESTÕES DE PROMOÇÃO -->
      @if (tab() === 'promotions' && auth.isSupervision()) {
        <div class="flex items-end justify-between gap-3 mb-4 flex-wrap">
          <div>
            <h3 class="font-display text-lg text-white">Sugestões de Promoção</h3>
            <p class="text-sm text-slate-400">A supervisão propõe subidas de patente, vota e debate. Aprovar fecha a votação — a patente muda-se depois, no separador Agentes.</p>
          </div>
          <button (click)="abrirPromocao()" class="btn-gold text-sm shrink-0">+ Sugerir Promoção</button>
        </div>

        <div class="space-y-4">
          @for (p of data.promotions(); track p.id) {
            <article class="gov-card p-5">
              <div class="flex items-start justify-between gap-3 flex-wrap">
                <div class="min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <h4 class="font-semibold text-white">{{ p.officerName }}</h4>
                    <span class="chip" [class]="promCls(p.status)">{{ p.status }}</span>
                  </div>
                  <div class="text-sm text-slate-300 mt-1">
                    <span class="text-slate-400">{{ p.currentRank }}</span>
                    <span class="text-gold-400 mx-1.5">→</span>
                    <span class="text-white font-medium">{{ p.proposedRank }}</span>
                  </div>
                  <div class="text-[11px] text-slate-500 mt-0.5">Sugerida por {{ p.proposedBy }}{{ p.decidedBy ? ' · decidida por ' + p.decidedBy : '' }}</div>
                  @if (p.reason) { <p class="text-sm text-slate-400 mt-2 whitespace-pre-line">{{ p.reason }}</p> }
                  @if (p.status === 'Aprovada') {
                    <p class="text-xs text-gold-300/90 mt-2">Aprovada — falta aplicar a patente na ficha do agente, no separador Agentes.</p>
                  }
                </div>
                <div class="flex items-center gap-3 shrink-0">
                  @if (podeEliminarPromocao(p)) {
                    <button (click)="eliminarPromocao(p)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Eliminar sugestão">
                      <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
                    </button>
                  }
                  <div class="text-center">
                    <div class="font-display text-xl text-emerald-300">{{ aFavor(p) }}</div>
                    <div class="text-[10px] text-slate-500 uppercase tracking-wider">a favor</div>
                  </div>
                  <div class="text-center">
                    <div class="font-display text-xl text-red-300">{{ contra(p) }}</div>
                    <div class="text-[10px] text-slate-500 uppercase tracking-wider">contra</div>
                  </div>
                </div>
              </div>

              @if (p.status === 'Em Votação') {
                <div class="flex gap-1.5 mt-4 flex-wrap items-center">
                  <button (click)="data.votePromotion(p.id, 'A favor')" class="btn-ghost !py-1.5 text-xs"
                          [class]="meuVoto(p) === 'A favor' ? '!border-emerald-500/60 !text-emerald-300' : 'hover:!border-emerald-500/50'">A favor</button>
                  <button (click)="data.votePromotion(p.id, 'Contra')" class="btn-ghost !py-1.5 text-xs"
                          [class]="meuVoto(p) === 'Contra' ? '!border-red-500/60 !text-red-300' : 'hover:!border-red-500/50'">Contra</button>
                  @if (meuVoto(p)) { <span class="text-[11px] text-slate-500">O teu voto: {{ meuVoto(p) }}</span> }
                  <span class="flex-1"></span>
                  <button (click)="decidirPromocao(p, 'Aprovada')" class="btn-gold !py-1.5 text-xs">Aprovar</button>
                  <button (click)="decidirPromocao(p, 'Recusada')" class="btn-ghost !py-1.5 text-xs !text-red-300 hover:!border-red-500/40">Recusar</button>
                </div>
              }

              @if (p.votes.length) {
                <div class="flex flex-wrap gap-1.5 mt-3">
                  @for (v of p.votes; track v.id) {
                    <span class="chip !py-0.5 text-[10px]" [class]="v.vote === 'A favor' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-red-500/15 text-red-300 border border-red-500/30'">{{ v.officerName }}</span>
                  }
                </div>
              }

              <!-- Debate -->
              <div class="mt-4 border-t border-white/10 pt-3">
                <button (click)="alternarDebate(p.id)" class="text-xs text-slate-400 hover:text-gold-400">
                  {{ debateAberto()[p.id] ? 'Fechar debate' : 'Debate' }} ({{ p.comments.length }})
                </button>
                @if (debateAberto()[p.id]) {
                  <div class="space-y-2 mt-3">
                    @for (c of p.comments; track c.id) {
                      <div class="rounded-lg border border-white/10 bg-navy-950/50 px-3 py-2">
                        <div class="text-[11px] text-gold-400">{{ c.officerName }}<span class="text-slate-500 ml-2">{{ c.createdAt ? fmt(c.createdAt) : '' }}</span></div>
                        <p class="text-sm text-slate-300 mt-0.5 whitespace-pre-line">{{ c.body }}</p>
                      </div>
                    } @empty {
                      <p class="text-sm text-slate-500">Ainda não há comentários.</p>
                    }
                  </div>
                  <div class="flex gap-2 mt-3">
                    <input #campo (keydown.enter)="enviarComentario(p.id, campo)"
                           class="field !py-1.5 text-sm flex-1" placeholder="Escreve o teu parecer…" />
                    <button (click)="enviarComentario(p.id, campo)" class="btn-ghost !py-1.5 text-xs shrink-0">Enviar</button>
                  </div>
                }
              </div>
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Não há sugestões de promoção.</div>
          }
        </div>
      }

      <!-- EXAMES DE PROVISÓRIOS -->
      @if (tab() === 'exams' && auth.canApproveTraining()) {
        <h3 class="font-display text-lg text-white mb-1">Exames de Provisórios</h3>
        <p class="text-sm text-slate-400 mb-4">Marcações de exame para Agente I. Agenda a data e designa o agente examinador.</p>
        <div class="space-y-3">
          @for (x of data.examRequests(); track x.id) {
            <article class="gov-card p-5">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <div class="flex items-center gap-2"><h4 class="font-semibold text-white">{{ x.officerName }}</h4><span class="chip" [class]="appCls(x.status === 'Concluído' ? 'Aprovada' : x.status === 'Recusado' ? 'Recusada' : 'Em Análise')">{{ x.status }}</span></div>
                <button (click)="removeExam(x.id, x.officerName)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Eliminar"><svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
              </div>
              <div class="text-xs text-slate-400 mt-1">Data proposta: {{ x.preferredAt ? fmt(x.preferredAt) : '—' }}{{ x.notes ? ' · ' + x.notes : '' }}</div>
              @if (x.counterAt && x.status === 'Contraproposta') {
                <div class="mt-3 rounded-lg border border-sky-500/30 bg-sky-500/5 px-3 py-2.5">
                  <div class="text-sm text-sky-300 font-semibold">Data proposta pela supervisão: {{ fmt(x.counterAt) }}</div>
                  <div class="text-xs text-slate-400 mt-0.5">Por {{ x.counterBy }} — à espera da resposta do agente.</div>
                  @if (x.counterNote) { <p class="text-xs text-slate-300 mt-1">{{ x.counterNote }}</p> }
                </div>
              }
              @if (x.status === 'Agendado' || x.status === 'Concluído') {
                <div class="text-sm text-slate-300 mt-2">Agendado para <span class="text-white">{{ x.scheduledAt ? fmt(x.scheduledAt) : '—' }}</span> · Examinador: <span class="text-white">{{ x.examiner }}</span></div>
              }
              @if (x.result) {
                <div class="mt-3 rounded-lg border px-3 py-2.5"
                     [class]="x.result === 'Aprovado' ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-red-500/30 bg-red-500/5'">
                  <div class="text-sm font-semibold" [class]="x.result === 'Aprovado' ? 'text-emerald-300' : 'text-red-300'">{{ x.result }}</div>
                  @if (x.resultNote) { <p class="text-xs text-slate-300 mt-1 whitespace-pre-line">{{ x.resultNote }}</p> }
                </div>
              }
              @if (x.status === 'Pendente' || x.status === 'Contraproposta') {
                <div class="grid sm:grid-cols-[1fr,1fr,auto] gap-2 mt-4 sm:items-end">
                  <div><label class="gov-label">Data do exame</label><input type="datetime-local" [value]="examDate[x.id] ?? ''" (input)="examDate[x.id] = $any($event.target).value" class="field mt-1 !py-1.5 text-sm" /></div>
                  <div><label class="gov-label">Agente examinador</label>
                    <select [value]="examExaminer[x.id] ?? ''" (change)="examExaminer[x.id] = $any($event.target).value" class="field mt-1 !py-1.5 text-sm">
                      <option value="">Selecionar…</option>
                      @for (o of examiners(); track o.id) { <option [value]="o.rank + ' ' + o.name">{{ o.rank }} {{ o.name }}</option> }
                    </select>
                  </div>
                  <div class="flex gap-1.5 flex-wrap">
                    <button (click)="scheduleExam(x.id)" class="btn-gold !py-1.5 text-xs">Agendar</button>
                    <!-- Em vez de recusar por a data não dar jeito, propõe-se outra. -->
                    <button (click)="proporData(x.id)" class="btn-ghost !py-1.5 text-xs">Propor esta data</button>
                    <button (click)="refuseExam(x.id)" class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300">Recusar</button>
                  </div>
                </div>
              } @else if (x.status === 'Agendado') {
                @if (souExaminador(x)) {
                  <!-- O veredicto é de quem faz o exame. Reprovar exige justificação. -->
                  <div class="mt-4 border-t border-white/10 pt-3">
                    <div class="gov-label mb-1">Resultado do exame</div>
                    @if (reprovar()[x.id]) {
                      <textarea [value]="examNota[x.id] ?? ''" (input)="examNota[x.id] = $any($event.target).value"
                                rows="3" class="field !py-1.5 text-sm" placeholder="Justifica a reprovação — é isto que o agente vai receber."></textarea>
                      @if (examErro()[x.id]) { <p class="text-xs text-red-300 mt-1">{{ examErro()[x.id] }}</p> }
                      <div class="flex gap-1.5 mt-2">
                        <button (click)="confirmarReprovacao(x.id)" class="btn-ghost !py-1.5 text-xs !text-red-300 hover:!border-red-500/50">Confirmar reprovação</button>
                        <button (click)="cancelarReprovacao(x.id)" class="btn-ghost !py-1.5 text-xs">Cancelar</button>
                      </div>
                    } @else {
                      <div class="flex gap-1.5">
                        <button (click)="aprovarExame(x.id)" class="btn-ghost !py-1.5 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300">Aprovado</button>
                        <button (click)="abrirReprovacao(x.id)" class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300">Reprovado</button>
                      </div>
                    }
                  </div>
                } @else {
                  <p class="text-xs text-slate-500 mt-3">O resultado é lançado por {{ x.examiner || 'o examinador designado' }}.</p>
                }
              }
            </article>
          } @empty {
            <div class="gov-card p-10 text-center text-slate-500">Sem marcações de exame.</div>
          }
        </div>
      }

      <!-- PASSWORD RESET REQUESTS -->
      @if (tab() === 'resets') {
        <h3 class="font-display text-lg text-white mb-1">Pedidos de Reposição de Password</h3>
        <p class="text-sm text-slate-400 mb-4">Agentes que perderam a password. Ao aprovar, define uma password temporária — o agente terá de a mudar no próximo login.</p>
        <div class="gov-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">Agente</th><th class="px-4 py-3">Utilizador</th><th class="px-4 py-3">Estado</th><th class="px-4 py-3 hidden md:table-cell">Tratado por</th><th class="px-4 py-3">Password temp.</th><th class="px-4 py-3 text-right">Ações</th></tr>
              </thead>
              <tbody>
                @for (r of pagedResets(); track r.id) {
                  <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                    <td class="px-4 py-3 text-white">{{ r.officerName }}</td>
                    <td class="px-4 py-3 font-mono text-gold-400">{{ r.username }}</td>
                    <td class="px-4 py-3"><span class="chip" [class]="resetCls(r.status)">{{ r.status }}</span></td>
                    <td class="px-4 py-3 text-slate-400 hidden md:table-cell">{{ r.handledBy || '—' }}</td>
                    <td class="px-4 py-3">
                      @if (r.status === 'Pendente') {
                        <input [value]="tempPass[r.id] ?? ''" (input)="tempPass[r.id] = $any($event.target).value" class="field !py-1 text-xs w-32" placeholder="nova temp." />
                      } @else { <span class="text-slate-600">—</span> }
                    </td>
                    <td class="px-4 py-3">
                      <div class="flex justify-end gap-1.5">
                        <button (click)="approveReset(r.id)" [disabled]="r.status !== 'Pendente'" class="btn-ghost !py-1 !px-2 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300 disabled:opacity-40">Aprovar</button>
                        <button (click)="rejectReset(r.id)" [disabled]="r.status !== 'Pendente'" class="btn-ghost !py-1 !px-2 text-xs hover:!border-red-500/50 hover:!text-red-300 disabled:opacity-40">Rejeitar</button>
                      </div>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="px-4 py-10 text-center text-slate-500">Sem pedidos de reposição.</td></tr>
                }
              </tbody>
            </table>
          </div>
          <app-paginator [total]="data.resetRequests().length" [page]="pgReset()" [pageSize]="pageSize" (pageChange)="pgReset.set($event)" />
        </div>
      }

      <!-- FÉRIAS / AUSÊNCIAS -->
      @if (tab() === 'absences') {
        <h3 class="font-display text-lg text-white mb-1">Férias e Ausências</h3>
        <p class="text-sm text-slate-400 mb-4">
          Pedidos do efetivo. Aceitar põe o aviso no canal de ausências e avisa o agente; recusar deixa-o
          na lista dele como recusado.
        </p>

        @if (ausenciasPendentes().length) {
          <div class="gov-card overflow-hidden mb-4 border-gold-500/25">
            <div class="px-5 py-3 bg-navy-800 font-display text-white text-sm">
              Por decidir ({{ ausenciasPendentes().length }})
            </div>
            <div class="divide-y divide-white/5">
              @for (a of ausenciasPendentes(); track a.id) {
                <div class="px-5 py-3 flex items-start justify-between gap-3 flex-wrap">
                  <div class="min-w-0">
                    <div class="text-white font-medium">{{ data.officerLabel(a.officerId, a.officerName) }}</div>
                    <div class="text-xs text-slate-400">
                      {{ fmtDia(a.startDate) }} a {{ fmtDia(a.endDate) }} · {{ diasDeAusencia(a) }} dia(s)
                      @if (a.reason) { <span> · {{ a.reason }}</span> }
                    </div>
                  </div>
                  <div class="flex gap-1.5 shrink-0">
                    <button (click)="decidirAusencia(a, 'Aceite')" class="btn-ghost !py-1 !px-2 text-xs hover:!border-emerald-500/50 hover:!text-emerald-300">Aceitar</button>
                    <button (click)="decidirAusencia(a, 'Recusada')" class="btn-ghost !py-1 !px-2 text-xs hover:!border-red-500/50 hover:!text-red-300">Recusar</button>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <div class="gov-card overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-navy-800 text-slate-300 text-left">
                <tr><th class="px-4 py-3">Agente</th><th class="px-4 py-3">Datas</th><th class="px-4 py-3 hidden md:table-cell">Motivo</th><th class="px-4 py-3">Estado</th><th class="px-4 py-3 hidden md:table-cell">Decidido por</th></tr>
              </thead>
              <tbody>
                @for (a of data.absences(); track a.id) {
                  <tr class="border-t border-white/5 hover:bg-white/[0.03]">
                    <td class="px-4 py-3 text-white">{{ data.officerLabel(a.officerId, a.officerName) }}</td>
                    <td class="px-4 py-3 text-slate-300">{{ fmtDia(a.startDate) }} a {{ fmtDia(a.endDate) }}</td>
                    <td class="px-4 py-3 text-slate-400 hidden md:table-cell">{{ a.reason || '—' }}</td>
                    <td class="px-4 py-3"><span class="chip" [class]="ausenciaCls(a.status)">{{ a.status }}</span></td>
                    <td class="px-4 py-3 text-slate-400 hidden md:table-cell">{{ a.handledBy || '—' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="5" class="px-4 py-10 text-center text-slate-500">Sem pedidos de ausência.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- AUDIT LOG -->
      @if (tab() === 'audit') {
        <app-audit-log />
      }
    </section>

    <!-- OFFICER MODAL -->
    @if (officerDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" (click)="officerDraft.set(null)">
        <div [class]="d.id ? 'gov-card w-full max-w-6xl max-h-[92vh] flex flex-col' : 'gov-card w-full max-w-lg max-h-[92vh] flex flex-col'" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-3 border-b border-white/10 shrink-0">
            <h3 class="font-display text-lg text-white">{{ d.id ? 'Editar Agente' : 'Registar Novo Agente' }}</h3>
            <button (click)="officerDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>

          <!-- Corpo com scroll interno -->
          <div class="overflow-y-auto">
          <!-- Passos (apenas na criação) -->
          @if (!d.id) {
            <div class="flex items-center gap-1.5 px-6 pt-4 flex-wrap">
              @for (s of wizardSteps; track s; let i = $index) {
                <div class="flex items-center gap-1.5 text-[11px]">
                  <span class="w-5 h-5 rounded-full grid place-items-center font-semibold"
                        [class]="i === wizardStep() ? 'bg-gold-500 text-navy-950' : i < wizardStep() ? 'bg-emerald-500/20 text-emerald-300' : 'bg-navy-800 text-slate-400'">{{ i < wizardStep() ? '✓' : i + 1 }}</span>
                  <span [class]="i === wizardStep() ? 'text-white' : 'text-slate-400'">{{ s }}</span>
                  @if (i < wizardSteps.length - 1) { <span class="text-slate-600 mx-0.5">›</span> }
                </div>
              }
            </div>
          }

          <div [class]="d.id ? 'p-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'p-6 grid gap-4 sm:grid-cols-2'">
            <!-- Passo 3 / edição: Foto -->
            @if (d.id || wizardStep() === 3) {
              <div class="sm:col-span-full flex items-center gap-4">
                <app-avatar [name]="d.name || '? ?'" [color]="d.photo" [photoUrl]="d.photoUrl" [size]="72" />
                <div class="flex-1">
                  <label class="gov-label">Fotografia do Agente</label>
                  <div class="flex flex-wrap items-center gap-2 mt-1">
                    <label class="btn-ghost !py-1.5 text-xs cursor-pointer">
                      Carregar foto (.png / .jpg)
                      <input type="file" accept="image/png,image/jpeg" class="hidden" (change)="onPhotoSelected($event)" />
                    </label>
                    @if (d.photoUrl) {
                      <button type="button" (click)="clearPhoto()" class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300">Remover</button>
                    }
                  </div>
                  @if (photoError()) { <p class="text-xs text-red-300 mt-1">{{ photoError() }}</p> }
                  <p class="text-[11px] text-slate-500 mt-1">Sem foto, é usado um avatar com as iniciais.</p>
                </div>
              </div>
            }
            <!-- Passo 0 / edição: Identificação -->
            @if (d.id || wizardStep() === 0) {
              <div class="sm:col-span-full">
                <label class="gov-label">Nome Oficial</label>
                <input [value]="d.name" (input)="onOfficerName(d, $any($event.target).value)" class="field mt-1" [style.border-color]="officerErr('name') ? '#f87171' : null" />
                @if (officerErr('name')) { <p class="text-xs text-red-300 mt-1">{{ officerErr('name') }}</p> }
              </div>
              <div>
                <label class="gov-label">Nº Distintivo</label>
                <input [value]="d.badge" (input)="d.badge = $any($event.target).value" class="field mt-1" [style.border-color]="officerErr('badge') ? '#f87171' : null" />
                @if (officerErr('badge')) { <p class="text-xs text-red-300 mt-1">{{ officerErr('badge') }}</p> }
              </div>
              @if (!d.id) {
                <div class="hidden sm:block"></div>
                <div class="sm:col-span-full text-xs text-slate-500">O utilizador e o email são gerados automaticamente a partir do nome (podes editá-los no passo de acesso).</div>
              }
            }
            <!-- Passo 1 / edição: Cargo & Unidades -->
            @if (d.id || wizardStep() === 1) {
              <div><label class="gov-label">Patente</label><select [value]="d.rank" (change)="d.rank = $any($event.target).value" class="field mt-1">@for (r of ranks; track r) { <option [value]="r" [selected]="r === d.rank">{{ r }}</option> }</select></div>
              <div><label class="gov-label">Divisão principal</label><select [value]="d.division" (change)="d.division = $any($event.target).value" class="field mt-1">@for (dv of divisions; track dv) { <option [value]="dv" [selected]="dv === d.division">{{ dv }}</option> }</select></div>
              <div class="sm:col-span-full">
                <label class="gov-label">Unidades — progressão de carreira (pode ter várias)</label>
                <div class="flex flex-wrap gap-2 mt-1">
                  @for (u of careerUnits; track u) {
                    <label class="flex items-center gap-1.5 rounded-lg border border-white/10 bg-navy-950/60 px-3 py-1.5 text-sm cursor-pointer" [class.!border-gold-500]="hasUnit(d, u)">
                      <input type="checkbox" [checked]="hasUnit(d, u)" (change)="toggleUnit(d, u)" class="accent-gold-500 w-4 h-4" />
                      {{ u }}
                    </label>
                  }
                </div>
              </div>
            }
            <!-- Passo 2 / edição: Acesso & Permissões -->
            @if (d.id || wizardStep() === 2) {
              <div><label class="gov-label">Estado</label><select [value]="d.status" (change)="d.status = $any($event.target).value" class="field mt-1">@for (s of statuses; track s) { <option [value]="s" [selected]="s === d.status">{{ s }}</option> }</select></div>
              <div>
                <label class="gov-label">Utilizador (login)</label>
                <input [value]="d.username" (input)="onOfficerUsername(d, $any($event.target).value)" class="field mt-1" [style.border-color]="officerErr('username') ? '#f87171' : null" />
                @if (officerErr('username')) { <p class="text-xs text-red-300 mt-1">{{ officerErr('username') }}</p> }
              </div>
              <div class="sm:col-span-full">
                <label class="gov-label">Email institucional</label>
                <input [value]="d.email || ''" (input)="onOfficerEmail(d, $any($event.target).value)" class="field mt-1" placeholder="nome.apelido@dpva.rp" [style.border-color]="officerErr('email') ? '#f87171' : null" />
                @if (officerErr('email')) { <p class="text-xs text-red-300 mt-1">{{ officerErr('email') }}</p> }
              </div>
              @if (!d.id) {
                <div class="sm:col-span-full rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2.5 text-xs text-slate-400">
                  Password inicial: <span class="text-gold-400 font-mono">dpva123</span> — o agente terá de a mudar no primeiro login.
                </div>
              }
              <div class="sm:col-span-full">
                <label class="gov-label">Nível de Permissão</label>
                <label class="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2.5 cursor-pointer text-sm text-slate-200 mt-1" [class.!border-red-500]="d.role === 'admin'">
                  <input type="checkbox" [checked]="d.role === 'admin'" (change)="toggleAdmin(d, $any($event.target).checked)" class="accent-red-500 w-4 h-4" />
                  <span>Administrador do painel <span class="text-slate-500">(acesso total)</span></span>
                </label>
                @if (adminWarn()) { <p class="text-xs text-amber-300 mt-1">{{ adminWarn() }}</p> }
              </div>
              <div class="sm:col-span-full grid grid-cols-2 gap-3">
                <label class="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2.5 cursor-pointer text-sm text-slate-200">
                  <input type="checkbox" [checked]="d.isFTO" (change)="d.isFTO = $any($event.target).checked" class="accent-gold-500 w-4 h-4" />
                  Instrutor de Campo (FTO)
                </label>
                <label class="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2.5 cursor-pointer text-sm text-slate-200">
                  <input type="checkbox" [checked]="d.isProvisional" (change)="d.isProvisional = $any($event.target).checked" class="accent-gold-500 w-4 h-4" />
                  Agente Provisório
                </label>
                <label class="flex items-center gap-2 rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2.5 cursor-pointer text-sm text-slate-200 col-span-2">
                  <input type="checkbox" [checked]="d.isPR" (change)="d.isPR = $any($event.target).checked" class="accent-gold-500 w-4 h-4" />
                  <span>Relações Públicas <span class="text-slate-500">(escreve notícias, confirmadas pela supervisão)</span></span>
                </label>
              </div>
            }
            <!-- Passo 3 / edição: Biografia -->
            @if (d.id || wizardStep() === 3) {
              <div class="sm:col-span-full"><label class="gov-label">Biografia</label><textarea [value]="d.bio" (input)="d.bio = $any($event.target).value" rows="3" class="field mt-1"></textarea></div>
            }
            <!-- Passo 4: Revisão -->
            @if (!d.id && wizardStep() === 4) {
              <div class="sm:col-span-full flex items-center gap-4 pb-2">
                <app-avatar [name]="d.name || '? ?'" [color]="d.photo" [photoUrl]="d.photoUrl" [size]="56" />
                <div><div class="text-white font-semibold">{{ d.name || '—' }}</div><div class="text-xs text-gold-400">{{ d.rank }} · {{ d.division }} · #{{ d.badge || '—' }}</div></div>
              </div>
              <div class="sm:col-span-full grid grid-cols-2 gap-x-4 gap-y-2 text-sm rounded-lg border border-white/10 bg-navy-950/40 p-4">
                <div><div class="gov-label">Utilizador</div><div class="text-slate-200 mt-0.5">{{ d.username || '—' }}</div></div>
                <div><div class="gov-label">Email</div><div class="text-slate-200 mt-0.5 truncate">{{ d.email || '—' }}</div></div>
                <div><div class="gov-label">Estado</div><div class="text-slate-200 mt-0.5">{{ d.status }}</div></div>
                <div><div class="gov-label">Unidades</div><div class="text-slate-200 mt-0.5">{{ (d.units && d.units.length) ? d.units.join(', ') : '—' }}</div></div>
                <div><div class="gov-label">Permissão</div><div class="text-slate-200 mt-0.5">{{ d.role === 'admin' ? 'Administrador' : 'Agente' }}</div></div>
                <div><div class="gov-label">Perfis</div><div class="text-slate-200 mt-0.5">{{ d.isFTO ? 'FTO ' : '' }}{{ d.isPR ? 'Relações Públicas ' : '' }}{{ d.isProvisional ? 'Provisório' : '' }}{{ !d.isFTO && !d.isPR && !d.isProvisional ? '—' : '' }}</div></div>
              </div>
              <div class="sm:col-span-full text-xs text-slate-400">Password inicial <span class="text-gold-400 font-mono">dpva123</span>, de mudança obrigatória no 1.º login. Confirma os dados e cria o agente.</div>
            }
          </div>
          </div><!-- /corpo com scroll -->

          <!-- Rodapé -->
          <div class="flex items-center justify-between gap-2 px-6 py-4 border-t border-white/10 shrink-0">
            <button (click)="officerDraft.set(null)" class="btn-ghost">Cancelar</button>
            @if (d.id) {
              <button (click)="saveOfficer()" class="btn-gold" [disabled]="!officerValid()" [class.opacity-40]="!officerValid()" [class.pointer-events-none]="!officerValid()">Guardar Alterações</button>
            } @else {
              <div class="flex gap-2">
                @if (wizardStep() > 0) { <button (click)="wizardPrev()" class="btn-ghost">‹ Anterior</button> }
                @if (wizardStep() < 4) {
                  <button (click)="wizardNext()" class="btn-gold" [disabled]="!stepValid(wizardStep())" [class.opacity-40]="!stepValid(wizardStep())" [class.pointer-events-none]="!stepValid(wizardStep())">Seguinte ›</button>
                } @else {
                  <button (click)="saveOfficer()" class="btn-gold" [disabled]="!officerValid()" [class.opacity-40]="!officerValid()" [class.pointer-events-none]="!officerValid()">Criar Agente</button>
                }
              </div>
            }
          </div>
        </div>
      </div>
    }

    <!-- CIVIL: CRIAR -->
    <!-- VER RELATÓRIO DE PATRULHA -->
    <!-- PROMOÇÃO: indicativo proposto, para a supervisão confirmar -->
    @if (promocao(); as p) {
      <div class="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center gap-3 px-6 py-4 border-b border-white/10">
            <div class="w-10 h-10 rounded-lg bg-gold-500/15 text-gold-400 grid place-items-center shrink-0">
              <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
            </div>
            <div>
              <h3 class="font-display text-lg text-white">Confirmar promoção</h3>
              <p class="text-xs text-slate-400">Confere os dados antes de gravar.</p>
            </div>
          </div>

          <div class="p-6 space-y-4">
            <div class="rounded-lg border border-white/10 bg-navy-950/50 p-4">
              <div class="text-white font-semibold">{{ p.nome }}</div>
              <div class="grid grid-cols-2 gap-3 mt-3 text-sm">
                <div>
                  <div class="gov-label">Antes</div>
                  <div class="text-slate-400 mt-1">{{ p.patenteAntiga }}</div>
                  <div class="font-mono text-slate-400">#{{ p.indicativoAntigo }}</div>
                </div>
                <div>
                  <div class="gov-label">Depois</div>
                  <div class="text-white mt-1">{{ p.patenteNova }}</div>
                  <div class="font-mono text-gold-400">#{{ p.indicativo || '—' }}</div>
                </div>
              </div>
            </div>

            @if (p.gama) {
              <p class="text-xs text-slate-400">
                Gama de {{ p.patenteNova }}: <span class="font-mono text-slate-300">{{ p.gama }}</span>
                · {{ p.livres.length }} indicativo(s) livre(s)
              </p>
            }

            <div>
              <label class="gov-label">Indicativo a atribuir</label>
              <div class="flex gap-2 mt-1">
                <input [value]="p.indicativo" (input)="mudarIndicativo($any($event.target).value)"
                       class="field !py-2 font-mono w-32" placeholder="—" />
                @if (p.livres.length) {
                  <select (change)="mudarIndicativo($any($event.target).value)" class="field !py-2 text-sm flex-1">
                    <option value="">Outros livres…</option>
                    @for (n of p.livres; track n) { <option [value]="n">#{{ n }}</option> }
                  </select>
                }
              </div>
              @if (!p.indicativo) {
                <p class="text-xs text-amber-300 mt-1.5">A gama está cheia. Escreve um indicativo à mão ou liberta um número.</p>
              } @else if (p.livres.length && !p.livres.includes(p.indicativo)) {
                <p class="text-xs text-amber-300 mt-1.5">Atenção: #{{ p.indicativo }} está fora dos livres desta gama.</p>
              }
            </div>
          </div>

          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="promocao.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="confirmarPromocao()" class="btn-gold">Confirmar promoção</button>
          </div>
        </div>
      </div>
    }

    @if (promDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="promDraft.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">Sugerir promoção</h3>
            <button (click)="promDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div>
              <label class="gov-label">Agente</label>
              <select [value]="d.officerId" (change)="d.officerId = $any($event.target).value" class="field mt-1">
                <option value="">Selecionar…</option>
                @for (o of data.officers(); track o.id) { <option [value]="o.id">{{ o.rank }} {{ o.name }} · #{{ o.badge }}</option> }
              </select>
            </div>
            <div>
              <label class="gov-label">Nova patente</label>
              <select [value]="d.proposedRank" (change)="d.proposedRank = $any($event.target).value" class="field mt-1">
                @for (r of ranks; track r) { <option [value]="r">{{ r }}</option> }
              </select>
            </div>
            <div>
              <label class="gov-label">Fundamentação</label>
              <textarea [value]="d.reason" (input)="d.reason = $any($event.target).value" rows="4" class="field mt-1"
                        placeholder="Porque é que este agente merece a subida."></textarea>
            </div>
            @if (promErro()) { <p class="text-sm text-red-300">{{ promErro() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="promDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="guardarPromocao()" class="btn-gold">Abrir votação</button>
          </div>
        </div>
      </div>
    }

    @if (newsView(); as n) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="newsView.set(null)">
        <div class="gov-card w-full max-w-2xl my-8 overflow-hidden" (click)="$event.stopPropagation()">
          @if (n.imageUrl) { <img [src]="n.imageUrl" alt="" class="w-full max-h-72 object-cover border-b border-white/10" /> }
          <div class="p-6 md:p-8">
            <div class="flex items-start justify-between gap-3">
              <h2 class="font-display text-2xl text-white">{{ n.title }}</h2>
              <button (click)="newsView.set(null)" class="text-slate-400 hover:text-white text-2xl leading-none shrink-0">×</button>
            </div>
            <div class="text-xs text-slate-500 mt-1">{{ fmt(n.createdAt) }} · {{ n.author }}</div>
            <p class="text-slate-300 leading-relaxed mt-5 whitespace-pre-line">{{ n.body }}</p>
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="newsView.set(null)" class="btn-ghost">Fechar</button>
            @if (n.status === 'Pendente') {
              <button (click)="recusarNoticia(n); newsView.set(null)" class="btn-ghost !text-red-300 hover:!border-red-500/40">Recusar</button>
              <button (click)="confirmarNoticia(n); newsView.set(null)" class="btn-gold">Confirmar e publicar</button>
            }
          </div>
        </div>
      </div>
    }

    @if (patrolView(); as r) {
      <app-patrol-report-details [report]="r" (close)="patrolView.set(null)" />
    }

    <!-- DETALHES DO CIVIL (modal partilhado com o Dashboard do Agente) -->
    @if (civDetails(); as c) {
      <app-civilian-details [civilian]="c" (close)="civDetails.set(null)" />
    }

    @if (civCreate(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" (click)="civCreate.set(null)">
        <div class="gov-card w-full max-w-md" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">Criar Civil</h3>
            <button (click)="civCreate.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div><label class="gov-label">Nome completo</label><input [value]="d.fullName" (input)="d.fullName = $any($event.target).value" class="field mt-1" placeholder="Ex: Carlos Mendes" /></div>
            <div><label class="gov-label">NSS</label><input [value]="d.nss" (input)="d.nss = $any($event.target).value" class="field mt-1" placeholder="Ex: 10023456" /></div>
            @if (civFormErr()) { <p class="text-sm text-red-300">{{ civFormErr() }}</p> }
            <div class="rounded-lg border border-white/10 bg-navy-950/60 px-3 py-2.5 text-xs text-slate-400">Fica logo válido. Password inicial <span class="text-gold-400 font-mono">civil123</span> (mudança obrigatória no 1.º acesso).</div>
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="civCreate.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveCreateCivil()" class="btn-gold">Criar</button>
          </div>
        </div>
      </div>
    }

    <!-- CIVIL: EDITAR -->
    @if (civEdit(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" (click)="civEdit.set(null)">
        <div class="gov-card w-full max-w-md" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">Editar Civil</h3>
            <button (click)="civEdit.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div><label class="gov-label">Nome completo</label><input [value]="d.fullName" (input)="d.fullName = $any($event.target).value" class="field mt-1" /></div>
            <div><label class="gov-label">NSS</label><input [value]="d.nss" (input)="d.nss = $any($event.target).value" class="field mt-1" /></div>
            <div><label class="gov-label">Estado</label><select [value]="d.status" (change)="d.status = $any($event.target).value" class="field mt-1">@for (s of civStatuses; track s) { <option [value]="s" [selected]="s === d.status">{{ s }}</option> }</select></div>
            @if (civFormErr()) { <p class="text-sm text-red-300">{{ civFormErr() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="civEdit.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveEditCivil()" class="btn-gold">Guardar</button>
          </div>
        </div>
      </div>
    }

    <!-- VEHICLE MODAL -->
    @if (vehicleDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="vehicleDraft.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">{{ d.id ? 'Editar Viatura' : 'Adicionar Viatura' }}</h3>
            <button (click)="vehicleDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 grid sm:grid-cols-2 gap-4">
            <div class="sm:col-span-full flex items-center gap-4">
              @if (d.photoUrl) { <img [src]="d.photoUrl" alt="" class="w-24 h-16 object-cover rounded-lg border border-white/10" /> }
              @else { <div class="w-24 h-16 rounded-lg border border-white/10 bg-navy-950/60 grid place-items-center text-slate-600"><svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 24 24"><path d="M14 16H9m10 0h2.5a1.5 1.5 0 0 0 1.5-1.5V11l-2.5-4.5H5L2 11v3.5A1.5 1.5 0 0 0 3.5 16H6"/></svg></div> }
              <div class="flex-1">
                <label class="gov-label">Foto da viatura (opcional)</label>
                <div class="flex flex-wrap items-center gap-2 mt-1">
                  <label class="btn-ghost !py-1.5 text-xs cursor-pointer">Carregar foto<input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onVehiclePhoto($event)" /></label>
                  @if (d.photoUrl) { <button type="button" (click)="d.photoUrl = undefined" class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300">Remover</button> }
                </div>
              </div>
            </div>
            <div class="sm:col-span-full"><label class="gov-label">Modelo / Nome</label><input [value]="d.name" (input)="d.name = $any($event.target).value" class="field mt-1" /></div>
            <div><label class="gov-label">Unidade Afeta</label><input [value]="d.unit" (input)="d.unit = $any($event.target).value" class="field mt-1" /></div>
            <div><label class="gov-label">Categoria</label><select [value]="d.category" (change)="d.category = $any($event.target).value" class="field mt-1">@for (c of vehCategories; track c) { <option [value]="c">{{ c }}</option> }</select></div>
            <div><label class="gov-label">Vel. Máx. (km/h)</label><input type="number" [value]="d.topSpeed" (input)="d.topSpeed = +$any($event.target).value" class="field mt-1" /></div>
            <div><label class="gov-label">Tripulação</label><input type="number" [value]="d.crew" (input)="d.crew = +$any($event.target).value" class="field mt-1" /></div>
            <div class="sm:col-span-full"><label class="gov-label">Operação</label><input [value]="d.operation" (input)="d.operation = $any($event.target).value" class="field mt-1" /></div>
            <div class="sm:col-span-full"><label class="gov-label">Descrição</label><textarea [value]="d.description" (input)="d.description = $any($event.target).value" rows="2" class="field mt-1"></textarea></div>

            <!-- Patente mínima. O acesso é cumulativo: quem está acima conduz. -->
            <div class="sm:col-span-full">
              <label class="gov-label">Patente mínima para conduzir</label>
              <select [value]="d.minRank ?? ''" (change)="d.minRank = $any($event.target).value || undefined" class="field mt-1">
                <option value="">Qualquer patente (exceto Agente Provisório)</option>
                @for (r of ranksConducao; track r) { <option [value]="r">{{ r }} e acima</option> }
              </select>
              <p class="text-[11px] text-slate-500 mt-1.5">
                Quem sobe de patente mantém as viaturas de baixo. O Agente Provisório não conduz nenhuma.
                Só os agentes veem esta informação.
              </p>
            </div>
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="vehicleDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveVehicle()" class="btn-gold">{{ d.id ? 'Guardar' : 'Adicionar' }}</button>
          </div>
        </div>
      </div>
    }

    <!-- JANELA DE CANDIDATURAS -->
    @if (janela(); as j) {
      <div class="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto"
           (mousedown)="janela.set(null)">
        <div class="gov-card w-full max-w-md my-8" (mousedown)="$event.stopPropagation()">
          <div class="px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">Candidaturas de recrutamento</h3>
            <p class="text-[11px] text-slate-500 mt-0.5">Abre por um período; fecham-se sozinhas no fim.</p>
          </div>

          <div class="p-6 space-y-4">
            <div class="flex gap-2">
              <button (click)="janela.set({ open: true, closesAt: j.closesAt })" class="chip cursor-pointer flex-1 justify-center !py-2"
                      [class]="j.open ? 'bg-emerald-500 text-navy-950 border border-emerald-500' : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-emerald-500/40'">
                Abertas
              </button>
              <button (click)="janela.set({ open: false, closesAt: '' })" class="chip cursor-pointer flex-1 justify-center !py-2"
                      [class]="!j.open ? 'bg-red-500/80 text-white border border-red-500' : 'bg-navy-800 text-slate-300 border border-white/10 hover:border-red-500/40'">
                Fechadas
              </button>
            </div>

            @if (j.open) {
              <div>
                <label class="gov-label">Fecham automaticamente em</label>
                <input type="datetime-local" [value]="j.closesAt"
                       (input)="janela.set({ open: true, closesAt: $any($event.target).value })" class="field mt-1" />
                <p class="text-[11px] text-slate-500 mt-1">
                  Deixa vazio para ficarem abertas até alguém as fechar.
                </p>
              </div>

              <div class="flex flex-wrap gap-1.5">
                @for (d of prazos; track d.dias) {
                  <button (click)="prazoRapido(d.dias)" class="chip cursor-pointer bg-navy-800 text-slate-300 border border-white/10 hover:border-gold-500/40">
                    {{ d.label }}
                  </button>
                }
              </div>
            }

            @if (janelaErro()) { <p class="text-sm text-red-300">{{ janelaErro() }}</p> }
          </div>

          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="janela.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="guardarJanela()" [disabled]="aGuardarJanela()" class="btn-gold">
              {{ aGuardarJanela() ? 'A guardar…' : 'Guardar' }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- CONFIRMAÇÃO DE UMA DECISÃO SOBRE A CANDIDATURA -->
    @if (decisao(); as d) {
      <div class="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto"
           (mousedown)="fecharDecisao()">
        <div class="gov-card w-full max-w-md my-8" (mousedown)="$event.stopPropagation()" role="dialog" aria-modal="true">
          <div class="px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">{{ d.titulo }}</h3>
            <p class="text-[11px] text-slate-500 mt-0.5">{{ d.candidato }}</p>
          </div>
          <div class="p-6 space-y-4">
            <div class="flex items-center gap-2 text-sm">
              <span class="chip" [class]="appCls(d.de)">{{ d.de }}</span>
              <svg width="16" height="16" class="text-slate-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
              <span class="chip" [class]="appCls(d.para)">{{ d.para }}</span>
            </div>
            <p class="text-sm leading-relaxed rounded-lg px-3 py-2.5 border"
               [class]="d.perigo ? 'border-red-500/30 bg-red-500/10 text-red-200' : 'border-white/10 bg-navy-950/60 text-slate-300'">{{ d.aviso }}</p>
            <div>
              <label class="gov-label">{{ d.motivoObrigatorio ? 'Motivo' : 'Nota (opcional)' }}</label>
              <textarea [value]="motivoTexto()" (input)="motivoTexto.set($any($event.target).value)" rows="3"
                        class="field mt-1" [placeholder]="d.placeholder"></textarea>
            </div>
            @if (motivoErro()) { <p class="text-sm text-red-300">{{ motivoErro() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="fecharDecisao()" class="btn-ghost">Cancelar</button>
            <button (click)="confirmarDecisao()" [disabled]="aMover()"
                    [class]="d.perigo ? 'btn-ghost !border-red-500/60 !text-red-200 hover:!bg-red-500/20' : 'btn-gold'">
              {{ aMover() ? 'A guardar…' : d.confirmar }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- DOCUMENTO DA CANDIDATURA -->
    @if (docAberto(); as d) {
      <div class="fixed inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
           (mousedown)="fecharDoc()">
        <div class="gov-card w-full max-w-4xl my-6 flex flex-col" style="max-height: 92vh" (mousedown)="$event.stopPropagation()">
          <div class="flex items-center justify-between gap-3 px-5 py-3 border-b border-white/10 shrink-0">
            <div class="min-w-0">
              <div class="gov-label">{{ d.titulo }}</div>
              <div class="text-white text-sm truncate">{{ d.candidato }}</div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <a [href]="d.url" [download]="d.ficheiro" class="btn-ghost !py-1.5 text-xs">Descarregar</a>
              <button (click)="fecharDoc()" class="text-slate-400 hover:text-white text-xl leading-none">&times;</button>
            </div>
          </div>

          <div class="flex-1 overflow-auto bg-navy-950/60 grid place-items-center p-3">
            @if (d.imagem) {
              <img [src]="d.url" alt="" class="max-w-full rounded-lg border border-white/10" />
            } @else {
              <iframe [src]="d.seguro" class="w-full bg-white rounded-lg" style="height: 76vh; border: 0" title="Documento da candidatura"></iframe>
            }
          </div>
        </div>
      </div>
    }
  `
})
export class AdminComponent {
  readonly data = inject(DataService);
  readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly iconCache = new Map<string, SafeHtml>();
  safeIcon(html: string): SafeHtml {
    let s = this.iconCache.get(html);
    if (!s) { s = this.sanitizer.bypassSecurityTrustHtml(html); this.iconCache.set(html, s); }
    return s;
  }

  constructor() {
    this.data.loadResetRequests();
    this.data.loadPatrolReports();
    this.data.loadPromotions();

    // O separador fica no endereço, para os avisos do sino abrirem já no sítio
    // certo e para o painel reabrir onde estavas.
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((q) => {
      const t = q.get('t') as Tab | null;
      this.tab.set(t && this.separadorConhecido(t) ? t : 'overview');
    });
  }

  /**
   * Nem todos os separadores estão na lista de topo — alguns só se abrem pelos
   * cartões do painel. Os avisos do sino apontam para qualquer um deles.
   */
  private separadorConhecido(t: Tab): boolean {
    return this.tabs.some((x) => x.id === t) || this.adminCards.some((c) => c.tab === t);
  }

  /** Muda de separador guardando-o no endereço. */
  irPara(t: Tab): void {
    this.tab.set(t);
    this.router.navigate([], { relativeTo: this.route, queryParams: t === 'overview' ? {} : { t } });
  }

  fmt(d: string): string { return new Date(d).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' }); }

  readonly tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Resumo' },
    { id: 'officers', label: 'Agentes' },
    { id: 'ranks', label: 'Cargos (Drag & Drop)' },
    { id: 'units', label: 'Unidades' },
    { id: 'fleet', label: 'Frota' },
    { id: 'alert', label: 'Nível de Alerta' },
    { id: 'civilians', label: 'Validação de Civis' },
    { id: 'legal', label: 'Validação de Advogados' },
    { id: 'patrols', label: 'Logs de Patrulha' },
    { id: 'stats', label: 'Estatísticas' },
    { id: 'promotions', label: 'Sugestões de Promoção' },
    { id: 'news', label: 'Notícias por Confirmar' },
    { id: 'absences', label: 'Férias / Ausências' },
    { id: 'resets', label: 'Pedidos de Password' },
    { id: 'audit', label: 'Registo de Atividade' }
  ];
  readonly tab = signal<Tab>('overview');
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Nome do agente que registou o civil, para a supervisão saber de quem veio. */
  registouCivil(c: Civilian): string {
    if (!c.registeredBy) return '';
    return this.data.officers().find((o) => o.id === c.registeredBy)?.name ?? '';
  }

  readonly pendingLegalPros = computed(() => this.data.legals().filter((l) => l.status === 'Pendente').length);

  // ---- Cargos do Departamento de Justiça --------------------------------
  readonly cargosDoj = LEGAL_ROLES;

  /**
   * Muda o cargo de um membro do DOJ.
   *
   * No registo é o próprio que indica o cargo; quem o confirma — ou o corrige,
   * quando alguém é nomeado para outro lugar — é o administrador.
   */
  mudarCargo(l: { id: string; fullName: string; type: string }, cargo: string): void {
    if (!cargo || cargo === l.type) return;
    this.data.setLegalRole(l.id, cargo as LegalType, this.auth.currentUser()?.name ?? 'Comando');
  }

  // ---- Sugestões de promoção -------------------------------------------
  readonly promDraft = signal<{ officerId: string; proposedRank: string; reason: string } | null>(null);
  readonly promErro = signal('');
  readonly debateAberto = signal<Record<string, boolean>>({});

  aFavor(p: PromotionProposal): number { return p.votes.filter((v) => v.vote === 'A favor').length; }
  contra(p: PromotionProposal): number { return p.votes.filter((v) => v.vote === 'Contra').length; }

  /** O voto de quem está a ver — para o botão ficar marcado. */
  meuVoto(p: PromotionProposal): string | undefined {
    const eu = this.auth.currentUser();
    return p.votes.find((v) => v.officerId === eu?.id)?.vote;
  }

  promCls(status: string): string {
    return status === 'Aprovada' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : status === 'Recusada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  abrirPromocao(): void {
    this.promErro.set('');
    this.promDraft.set({ officerId: '', proposedRank: this.ranks[0], reason: '' });
  }

  guardarPromocao(): void {
    const d = this.promDraft();
    if (!d) return;
    if (!d.officerId) { this.promErro.set('Escolhe o agente.'); return; }
    const agente = this.data.officers().find((o) => o.id === d.officerId);
    if (agente?.rank === d.proposedRank) { this.promErro.set('O agente já tem essa patente.'); return; }
    this.data.addPromotion(d.officerId, d.proposedRank, d.reason.trim() || undefined);
    this.promDraft.set(null);
  }

  alternarDebate(id: string): void {
    this.debateAberto.update((d) => ({ ...d, [id]: !d[id] }));
  }

  /**
   * O campo do debate é lido do próprio elemento e limpo aqui: com um valor
   * ligado, o texto ficava no ecrã depois de enviado.
   */
  enviarComentario(id: string, campo: HTMLInputElement): void {
    const texto = campo.value.trim();
    if (!texto) return;
    this.data.commentPromotion(id, texto);
    campo.value = '';
  }

  async decidirPromocao(p: PromotionProposal, status: 'Aprovada' | 'Recusada'): Promise<void> {
    const ok = await this.confirm.ask({
      title: status === 'Aprovada' ? 'Aprovar sugestão' : 'Recusar sugestão',
      message: status === 'Aprovada'
        ? `Aprovar a subida de ${p.officerName} a ${p.proposedRank}? A patente não muda agora — aplica-se depois na ficha do agente.`
        : `Recusar a sugestão de promoção de ${p.officerName}?`,
      confirmText: status === 'Aprovada' ? 'Aprovar' : 'Recusar',
    });
    if (ok) this.data.decidePromotion(p.id, status);
  }

  /** A sugestão é de quem a criou; a chefia também a pode retirar. */
  podeEliminarPromocao(p: PromotionProposal): boolean {
    const eu = this.auth.currentUser();
    if (!eu) return false;
    return p.proposedBy.trim().toLowerCase() === eu.name.trim().toLowerCase()
      || eu.role === 'admin' || eu.rank === 'Chefe' || eu.rank === 'Comandante';
  }

  async eliminarPromocao(p: PromotionProposal): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminar sugestão',
      message: `Eliminar a sugestão de promoção de ${p.officerName}? Os votos e o debate desaparecem com ela.`,
      confirmText: 'Eliminar',
    });
    if (ok) this.data.deletePromotion(p.id);
  }

  // ---- Notícias por confirmar ------------------------------------------
  readonly newsView = signal<NewsPost | null>(null);
  readonly newsRecusadas = computed(() => this.data.news().filter((n) => n.status === 'Recusada'));

  async confirmarNoticia(n: NewsPost): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Publicar notícia', message: `Publicar "${n.title}" na página inicial?`, confirmText: 'Publicar' });
    if (ok) this.data.reviewNews(n.id, 'Publicada');
  }

  /** Recusar sem dizer porquê deixa o autor sem saber o que corrigir. */
  async recusarNoticia(n: NewsPost): Promise<void> {
    const motivo = window.prompt(`Motivo para recusar "${n.title}" (o autor é avisado):`, '');
    if (motivo === null) return;
    this.data.reviewNews(n.id, 'Recusada', motivo.trim() || undefined);
  }

  sectionLabel(): string { return this.tabs.find((t) => t.id === this.tab())?.label ?? ''; }

  readonly adminCards: { tab: Tab; title: string; desc: string; icon: string; tint: string }[] = [
    { tab: 'officers', title: 'Agentes', desc: 'Criar, editar e filtrar o efetivo.', tint: 'bg-gold-500/15 text-gold-400', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm14 10v-2a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11"/></svg>' },
    { tab: 'ranks', title: 'Cargos (Drag & Drop)', desc: 'Arrastar agentes entre patentes.', tint: 'bg-sky-500/15 text-sky-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>' },
    { tab: 'units', title: 'Unidades', desc: 'Criar e gerir unidades/divisões.', tint: 'bg-indigo-500/15 text-indigo-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01"/></svg>' },
    { tab: 'fleet', title: 'Frota', desc: 'Gerir as viaturas do departamento.', tint: 'bg-sky-500/15 text-sky-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 16H9m10 0h2.5a1.5 1.5 0 0 0 1.5-1.5V11l-2.5-4.5H5L2 11v3.5A1.5 1.5 0 0 0 3.5 16H6"/></svg>' },
    { tab: 'civilians', title: 'Validação de Civis', desc: 'Aprovar/rejeitar cidadãos.', tint: 'bg-emerald-500/15 text-emerald-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm11-3 2 2 4-4"/></svg>' },
    { tab: 'legal', title: 'Validação de Advogados', desc: 'Aprovar advogados/procuradores.', tint: 'bg-gold-500/15 text-gold-400', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 3v18M3 7l9-4 9 4M5 10v6M19 10v6M3 16h4M17 16h4"/></svg>' },
    { tab: 'patrols', title: 'Logs de Patrulha', desc: 'Relatórios de patrulha dos agentes.', tint: 'bg-slate-500/15 text-slate-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 3v18h18M7 14l3-3 3 3 5-5"/></svg>' },
    { tab: 'assets', title: 'Equipamento do Efetivo', desc: 'Viaturas, armas e equipamento dos agentes.', tint: 'bg-emerald-500/15 text-emerald-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 7h-4V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM10 5h4v2h-4z"/></svg>' },
    { tab: 'stats', title: 'Estatísticas', desc: 'Desempenho dos agentes por patrulhas.', tint: 'bg-emerald-500/15 text-emerald-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 3v18h18M8 17V9M13 17V5M18 17v-6"/></svg>' },
    { tab: 'applications', title: 'Candidaturas', desc: 'Recrutamento — ver e gerir candidaturas.', tint: 'bg-gold-500/15 text-gold-400', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/></svg>' },
    { tab: 'exams', title: 'Exames de Provisórios', desc: 'Agendar exames e designar examinador.', tint: 'bg-sky-500/15 text-sky-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>' },
    { tab: 'warrants', title: 'Pedidos de Mandado', desc: 'Assinar ou recusar mandados pedidos pelos agentes.', tint: 'bg-indigo-500/15 text-indigo-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15h6M9 11h3"/></svg>' },
    { tab: 'promotions', title: 'Sugestões de Promoção', desc: 'Propor, votar e debater subidas de patente.', tint: 'bg-emerald-500/15 text-emerald-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg>' },
    { tab: 'news', title: 'Notícias por Confirmar', desc: 'Confirmar comunicados de Relações Públicas.', tint: 'bg-gold-500/15 text-gold-400', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9h4"/><path d="M18 14h-8M15 18h-5M10 6h8v4h-8V6Z"/></svg>' },
    { tab: 'absences', title: 'Férias / Ausências', desc: 'Aceitar ou recusar ausências do efetivo.', tint: 'bg-sky-500/15 text-sky-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/></svg>' },
    { tab: 'resets', title: 'Pedidos de Password', desc: 'Reposições pendentes de aprovação.', tint: 'bg-red-500/15 text-red-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M7 11V7a5 5 0 0 1 10 0v4M5 11h14v10H5z"/></svg>' },
    { tab: 'audit', title: 'Registo de Atividade', desc: 'Tudo o que é feito no portal, ao detalhe.', tint: 'bg-slate-500/15 text-slate-300', icon: '<svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>' }
  ];

  /**
   * Assuntos do painel. Cada grupo junta o que se trata ao mesmo tempo, para
   * não ser preciso varrer dezasseis cartões à procura de um.
   */
  private readonly grupos: { nome: string; cor: string; tabs: Tab[] }[] = [
    { nome: 'Efetivo', cor: 'text-gold-400', tabs: ['officers', 'ranks', 'units', 'promotions', 'assets'] },
    { nome: 'Operação', cor: 'text-sky-300', tabs: ['fleet', 'patrols', 'stats'] },
    { nome: 'Validações', cor: 'text-emerald-300', tabs: ['civilians', 'legal', 'applications', 'exams', 'news', 'warrants', 'absences', 'resets'] },
    { nome: 'Departamento', cor: 'text-indigo-300', tabs: ['audit'] },
  ];

  /** Os grupos, já sem o que este utilizador não pode ver. */
  readonly gruposVisiveis = computed(() => {
    const visiveis = this.visibleCards();
    return this.grupos
      .map((g) => ({
        nome: g.nome,
        cor: g.cor,
        cartoes: g.tabs
          .map((t) => visiveis.find((c) => c.tab === t))
          .filter((c): c is NonNullable<typeof c> => !!c),
      }))
      .filter((g) => g.cartoes.length > 0);
  });

  /** Cartões visíveis consoante as permissões do utilizador. */
  readonly visibleCards = computed(() => this.adminCards.filter((c) => {
    if (c.tab === 'officers') return this.auth.canManageAgents();
    if (c.tab === 'ranks') return this.auth.canManageRanks();
    if (c.tab === 'units') return this.auth.canManageUnits();
    if (c.tab === 'applications') return this.auth.canManageNews();
    if (c.tab === 'news') return this.auth.isSupervision();
    if (c.tab === 'promotions') return this.auth.isSupervision();
    if (c.tab === 'warrants') return this.auth.isSupervision();
    if (c.tab === 'exams') return this.auth.canApproveTraining();
    return true;
  }));

  readonly ranks: Rank[] = RANKS;
  // Divisão principal: só as 4 divisões estruturais. Unidades: progressão de carreira.
  readonly divisions: Division[] = MAIN_DIVISIONS;
  readonly careerUnits: Division[] = CAREER_UNITS;
  readonly statuses: OfficerStatus[] = ['EM SERVIÇO', 'FORA DE SERVIÇO', 'LICENÇA'];

  // ---- Gestão de unidades ----
  readonly newUnitName = signal('');
  readonly newUnitHidden = signal(false);
  createUnit(): void {
    if (!this.newUnitName().trim()) return;
    this.data.addUnit(this.newUnitName(), this.newUnitHidden());
    this.newUnitName.set(''); this.newUnitHidden.set(false);
  }
  async removeUnit(u: { id: string; name: string }): Promise<void> {
    if (this.unitCount(u.name) > 0) {
      this.confirm.ask({ title: 'Não permitido', message: 'Não podes eliminar uma unidade com agentes atribuídos.', confirmText: 'Entendido', danger: false });
      return;
    }
    const ok = await this.confirm.ask({ title: 'Eliminar unidade', message: `Eliminar a unidade ${u.name}?`, confirmText: 'Eliminar' });
    if (ok) this.data.deleteUnit(u.id);
  }
  unitCount(name: string): number {
    return this.data.officers().filter((o) => (o.units ?? [o.division]).includes(name)).length;
  }

  // ---- Permissões / administradores ----
  readonly adminCount = computed(() => this.data.officers().filter((o) => o.role === 'admin').length);
  readonly adminWarn = signal('');
  readonly vehCategories: VehicleCategory[] = ['Patrulha', 'Interceção', 'SUV', 'Aéreo', 'Tático / SWAT'];
  readonly levels: AlertLevel[] = ['VERDE', 'AMARELO', 'VERMELHO'];

  // ---- Filtros da gestão de agentes ----
  readonly fName = signal('');
  readonly fRank = signal<string>('Todas');
  readonly fDivision = signal<string>('Todas');
  readonly fStatus = signal<string>('Todos');
  readonly fPerm = signal<string>('Todos');
  readonly hideOffDuty = signal(false);

  readonly filteredOfficers = computed(() => {
    const q = this.fName().trim().toLowerCase();
    const r = this.fRank(), d = this.fDivision(), s = this.fStatus(), p = this.fPerm();
    return this.data.officers().filter((o) => {
      if (q && !(o.name.toLowerCase().includes(q) || o.badge.includes(q))) return false;
      if (r !== 'Todas' && o.rank !== r) return false;
      if (d !== 'Todas' && o.division !== d) return false;
      if (s !== 'Todos' && o.status !== s) return false;
      if (p !== 'Todos' && o.role !== p) return false;
      if (this.hideOffDuty() && o.status === 'FORA DE SERVIÇO') return false;
      return true;
    }).sort(byBadgeAsc);
  });

  clearOfficerFilters(): void {
    this.fName.set(''); this.fRank.set('Todas'); this.fDivision.set('Todas');
    this.fStatus.set('Todos'); this.fPerm.set('Todos'); this.hideOffDuty.set(false);
    this.pgOfficers.set(1);
  }

  // ---- Paginação (todas as tabelas) ----
  // Registos por página: preferência do utilizador, escolhida no paginador.
  private readonly pageSizes = inject(PageSizeService);
  get pageSize(): number { return this.pageSizes.size(); }
  readonly pgOfficers = signal(1);
  readonly pgCivil = signal(1);
  readonly pgLegal = signal(1);
  readonly pgPatrol = signal(1);
  readonly pgReset = signal(1);
  readonly pgUnit = signal(1);
  readonly pgStats = signal(1);
  readonly pagedOfficers = computed(() => pageSlice(this.filteredOfficers(), this.pgOfficers(), this.pageSize));
  readonly civSearch = signal('');
  readonly civStatuses: CivilianStatus[] = ['Pendente', 'Válido', 'Rejeitado'];
  readonly filteredCivilians = computed(() => {
    const q = this.civSearch().trim().toLowerCase();
    const list = this.data.civilians();
    return q ? list.filter((c) => c.fullName.toLowerCase().includes(q) || c.nss.toLowerCase().includes(q)) : list;
  });
  readonly pagedCivilians = computed(() => pageSlice(this.filteredCivilians(), this.pgCivil(), this.pageSize));
  // Criar / editar civil
  readonly civCreate = signal<{ fullName: string; nss: string } | null>(null);
  readonly civEdit = signal<{ id: string; fullName: string; nss: string; status: CivilianStatus } | null>(null);
  readonly civFormErr = signal('');
  readonly civDetails = signal<Civilian | null>(null);
  readonly patrolView = signal<PatrolReport | null>(null);
  openCreateCivil(): void { this.civFormErr.set(''); this.civCreate.set({ fullName: '', nss: '' }); }
  saveCreateCivil(): void {
    const d = this.civCreate();
    if (!d) return;
    const name = d.fullName.trim(), nss = d.nss.trim();
    if (!name || !nss) { this.civFormErr.set('Preenche o nome e o NSS.'); return; }
    if (this.data.findCivilianByNss(nss)) { this.civFormErr.set('Já existe um civil com este NSS.'); return; }
    this.data.registerCivilian(name, nss).subscribe({
      next: () => this.civCreate.set(null),
      error: () => this.civFormErr.set('Falha ao criar o civil (NSS já usado?).')
    });
  }
  /**
   * Apaga um civil, mostrando primeiro o que fica afetado.
   *
   * As provas (queixas e apreensões) mantêm-se, porque guardam cópia
   * do nome e do NSS; os carros ficam sem dono e podem ser reatribuídos.
   */
  async removeCivil(c: { id: string; fullName: string }): Promise<void> {
    const r = await this.data.civilianImpact(c.id);
    const linhas = [
      r.vehicles ? `${r.vehicles} veículo(s) — ficam sem dono` : '',
      r.complaints ? `${r.complaints} queixa(s)` : '',
      r.impounds ? `${r.impounds} apreensão(ões)` : '',
      r.appointments ? `${r.appointments} marcação(ões)` : '',
      r.applications ? `${r.applications} candidatura(s)` : ''
    ].filter(Boolean);

    const message = linhas.length
      ? `Vais apagar ${c.fullName}. Está associado a:\n\n· ${linhas.join('\n· ')}\n\nOs registos de prova mantêm-se (guardam o nome e o NSS), mas deixam de estar ligados a uma ficha. Esta ação é permanente.`
      : `Apagar ${c.fullName}? Não tem registos associados. Esta ação é permanente.`;

    const ok = await this.confirm.ask({ title: 'Apagar civil', message, confirmText: 'Apagar', danger: true });
    if (ok) this.data.deleteCivilian(c.id);
  }

  openEditCivil(c: { id: string; fullName: string; nss: string; status: CivilianStatus }): void {
    this.civFormErr.set('');
    this.civEdit.set({ id: c.id, fullName: c.fullName, nss: c.nss, status: c.status });
  }
  saveEditCivil(): void {
    const d = this.civEdit();
    if (!d) return;
    const name = d.fullName.trim(), nss = d.nss.trim();
    if (!name || !nss) { this.civFormErr.set('O nome e o NSS são obrigatórios.'); return; }
    const dup = this.data.civilians().find((c) => c.nss.trim() === nss && c.id !== d.id);
    if (dup) { this.civFormErr.set('Já existe outro civil com este NSS.'); return; }
    this.data.updateCivilian(d.id, { fullName: name, nss, status: d.status });
    this.civEdit.set(null);
  }
  readonly pagedLegals = computed(() => pageSlice(this.data.legals(), this.pgLegal(), this.pageSize));
  readonly pagedPatrols = computed(() => pageSlice(this.data.patrolReports(), this.pgPatrol(), this.pageSize));
  readonly pagedResets = computed(() => pageSlice(this.data.resetRequests(), this.pgReset(), this.pageSize));
  readonly pagedUnits = computed(() => pageSlice(this.data.units(), this.pgUnit(), this.pageSize));

  // ---- Estatísticas por agente (a partir dos Logs de Patrulha) ----
  readonly officerStats = computed(() => {
    const map = new Map<string, { name: string; count: number; hours: number; transito: number; last: string }>();
    for (const r of this.data.patrolReports()) {
      const e = map.get(r.officerName) ?? { name: r.officerName, count: 0, hours: 0, transito: 0, last: '' };
      e.count++;
      const dur = (new Date(r.exitAt).getTime() - new Date(r.entryAt).getTime()) / 3600000;
      if (isFinite(dur) && dur > 0) e.hours += dur;
      if (r.patrolType && r.patrolType !== 'Normal') e.transito++;
      if (!e.last || new Date(r.entryAt) > new Date(e.last)) e.last = r.entryAt;
      map.set(r.officerName, e);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  });
  readonly pagedStats = computed(() => pageSlice(this.officerStats(), this.pgStats(), this.pageSize));
  /** Posição do primeiro da página (a página é limitada à última, como em `pageSlice`). */
  readonly statsStart = computed(() => {
    const last = Math.max(1, Math.ceil(this.officerStats().length / this.pageSize));
    return (Math.min(Math.max(1, this.pgStats()), last) - 1) * this.pageSize;
  });

  // ---- Exames de provisórios ----
  // Examinador só pode ser de Coordenador para cima (patentes de comando).
  readonly examiners = computed(() => this.data.officers().filter((o) => COMMAND_RANKS.includes(o.rank)));
  readonly examExaminer: Record<string, string> = {};
  readonly examDate: Record<string, string> = {};
  scheduleExam(id: string): void {
    const examiner = (this.examExaminer[id] ?? '').trim();
    const date = this.examDate[id] ?? '';
    if (!examiner || !date) { this.confirm.ask({ title: 'Dados em falta', message: 'Indica a data do exame e o agente examinador.', confirmText: 'Entendido', danger: false }); return; }
    const me = this.auth.currentUser();
    this.data.handleExamRequest(id, { status: 'Agendado', examiner, scheduledAt: new Date(date).toISOString(), handledBy: me ? `${me.rank} ${me.name}` : 'Supervisão' });
  }
  refuseExam(id: string): void {
    const me = this.auth.currentUser();
    this.data.handleExamRequest(id, { status: 'Recusado', handledBy: me ? `${me.rank} ${me.name}` : 'Supervisão' });
  }
  /** O examinador designado — ou a chefia, se ele já cá não estiver. */
  souExaminador(x: ExamRequest): boolean {
    const eu = this.auth.currentUser();
    if (!eu) return false;
    if (eu.role === 'admin' || eu.rank === 'Chefe' || eu.rank === 'Comandante') return true;
    return (x.examiner ?? '').toLowerCase().includes(eu.name.toLowerCase());
  }

  /** Exames em que o examinador abriu o campo da justificação. */
  readonly reprovar = signal<Record<string, boolean>>({});
  readonly examErro = signal<Record<string, string>>({});
  examNota: Record<string, string> = {};

  aprovarExame(id: string): void {
    this.data.setExamResult(id, 'Aprovado');
  }

  abrirReprovacao(id: string): void {
    this.reprovar.update((r) => ({ ...r, [id]: true }));
    this.examErro.update((e) => ({ ...e, [id]: '' }));
  }

  cancelarReprovacao(id: string): void {
    this.reprovar.update((r) => ({ ...r, [id]: false }));
    this.examErro.update((e) => ({ ...e, [id]: '' }));
  }

  confirmarReprovacao(id: string): void {
    const nota = (this.examNota[id] ?? '').trim();
    if (!nota) {
      this.examErro.update((e) => ({ ...e, [id]: 'Para reprovar tens de justificar.' }));
      return;
    }
    this.data.setExamResult(id, 'Reprovado', nota);
    this.cancelarReprovacao(id);
  }

  /**
   * Propõe ao provisório a data escrita no campo, em vez de agendar já — ele
   * aceita ou volta a propor.
   */
  proporData(id: string): void {
    const quando = this.examDate[id];
    if (!quando) { this.toast.error('Escolhe primeiro a data que queres propor.'); return; }
    this.data.counterExamDate(id, quando);
  }

  concludeExam(id: string): void {
    const me = this.auth.currentUser();
    this.data.handleExamRequest(id, { status: 'Concluído', handledBy: me ? `${me.rank} ${me.name}` : 'Supervisão' });
  }
  async removeExam(id: string, name: string): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar marcação', message: `Eliminar a marcação de exame de ${name}?`, confirmText: 'Eliminar' });
    if (ok) this.data.deleteExamRequest(id);
  }

  // ---- Certificados / Formações ----
  readonly certModalOpen = signal(false);
  readonly certKind = signal<CertificateKind>('Certificado');
  readonly certTitle = signal('');
  readonly certDesc = signal('');
  readonly certAll = signal(false);
  readonly certOfficers = signal<string[]>([]); // officer ids
  readonly certErr = signal('');
  openCertModal(): void {
    this.certKind.set('Certificado'); this.certTitle.set(''); this.certDesc.set('');
    this.certAll.set(false); this.certOfficers.set([]); this.certErr.set('');
    this.certModalOpen.set(true);
  }
  closeCertModal(): void { this.certModalOpen.set(false); }
  toggleCertOfficer(id: string): void {
    const set = new Set(this.certOfficers());
    set.has(id) ? set.delete(id) : set.add(id);
    this.certOfficers.set(Array.from(set));
  }
  issueCertificate(): void {
    if (!this.certTitle().trim()) { this.certErr.set('Indica o título do certificado.'); return; }
    const targets = this.certAll()
      ? this.data.officers().map((o) => ({ id: o.id, name: o.name }))
      : this.data.officers().filter((o) => this.certOfficers().includes(o.id)).map((o) => ({ id: o.id, name: o.name }));
    if (!targets.length) { this.certErr.set('Seleciona pelo menos um agente (ou "todos").'); return; }
    const me = this.auth.currentUser();
    this.data.issueCertificate(this.certTitle().trim(), this.certDesc().trim(), targets, me ? `${me.rank} ${me.name}` : 'Comando', this.certKind());
    this.certTitle.set(''); this.certDesc.set(''); this.certAll.set(false); this.certOfficers.set([]); this.certErr.set('');
    this.certModalOpen.set(false);
  }
  async removeCert(id: string, title: string): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Remover registo', message: `Remover "${title}"?`, confirmText: 'Remover' });
    if (ok) this.data.deleteCertificate(id);
  }
  // Filtros + paginação da tabela de emitidos
  // ---- Equipamento do efetivo ----
  readonly assetQuery = signal('');
  readonly assetKind = signal<'Todos' | AssetKind>('Todos');
  readonly assetStatusF = signal<'Todos' | AssetStatus>('Todos');
  readonly pgAsset = signal(1);
  readonly filteredAssets = computed(() => {
    const q = this.assetQuery().trim().toLowerCase();
    const k = this.assetKind();
    const s = this.assetStatusF();
    return this.data.assets().filter((a) => {
      if (k !== 'Todos' && a.kind !== k) return false;
      if (s !== 'Todos' && a.status !== s) return false;
      if (!q) return true;
      const hay = [a.officerName, a.model, a.plate, a.serial, a.unit, a.gearType].filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
  });
  readonly pagedAssets = computed(() => pageSlice(this.filteredAssets(), this.pgAsset(), this.pageSize));
  /** Contagem por tipo, para os cartões de resumo. */
  assetCount(kind: AssetKind): number {
    return this.data.assets().filter((a) => a.kind === kind).length;
  }
  /** Descrição curta do bem, conforme o tipo. */
  assetLabel(a: AgentAsset): string {
    if (a.kind === 'Veículo') return [a.model, a.plate ? `· ${a.plate}` : '', a.unit ? `· ${a.unit}` : ''].filter(Boolean).join(' ');
    if (a.kind === 'Arma') return [a.model, a.weaponClass ? `· Classe ${a.weaponClass}` : '', a.serial ? `· ${a.serial}` : ''].filter(Boolean).join(' ');
    return [a.gearType, a.serial ? `· ${a.serial}` : ''].filter(Boolean).join(' ');
  }
  assetKindCls(k: string): string {
    return k === 'Veículo' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : k === 'Arma' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
  }
  assetStatusCls(s: string): string {
    return s === 'Ativo' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Roubado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  readonly certQuery = signal('');
  readonly certFilterKind = signal<'Todos' | CertificateKind>('Todos');
  readonly pgCert = signal(1);
  readonly filteredCerts = computed(() => {
    const q = this.certQuery().trim().toLowerCase();
    const k = this.certFilterKind();
    return this.data.certificates().filter((c) => {
      if (k !== 'Todos' && c.kind !== k) return false;
      if (q && !(c.officerName.toLowerCase().includes(q) || c.title.toLowerCase().includes(q))) return false;
      return true;
    });
  });
  readonly pagedCerts = computed(() => pageSlice(this.filteredCerts(), this.pgCert(), this.pageSize));
  // Edição de um certificado/formação
  readonly certEdit = signal<{ id: string; officerName: string; title: string; kind: CertificateKind; description?: string } | null>(null);
  openEditCert(c: { id: string; officerName: string; title: string; kind: CertificateKind; description?: string }): void {
    this.certEdit.set({ id: c.id, officerName: c.officerName, title: c.title, kind: c.kind, description: c.description });
  }
  saveEditCert(): void {
    const e = this.certEdit();
    if (!e) return;
    if (!e.title.trim()) { this.toast.error('O título é obrigatório.'); return; }
    this.data.updateCertificate(e.id, { title: e.title.trim(), kind: e.kind, description: (e.description ?? '').trim() || undefined });
    this.certEdit.set(null);
  }

  // ---- Candidaturas de recrutamento ----
  readonly pgApps = signal(1);
  /**
   * Filtros da lista. "Pendentes" é o que está à espera de uma decisão do
   * comando antes de o candidato seguir (análise e entrevista); "Em curso" já
   * passou a entrevista; o resto é histórico.
   */
  readonly appFilters: { key: AppFilter; label: string; estados: RecruitmentStatus[] | null; ativo: string }[] = [
    { key: 'todas', label: 'Todas', estados: null, ativo: 'bg-gold-500/15 text-gold-300 border-gold-500/50' },
    { key: 'pendentes', label: 'Pendentes', estados: ['Nova', 'Em Análise', 'Entrevista'], ativo: 'bg-amber-500/15 text-amber-300 border-amber-500/50' },
    { key: 'curso', label: 'Em curso', estados: ['Recrutamento', 'Exame'], ativo: 'bg-purple-500/15 text-purple-300 border-purple-500/50' },
    { key: 'aprovadas', label: 'Aprovadas', estados: ['Aprovada'], ativo: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/50' },
    { key: 'fechadas', label: 'Recusadas / Reprovadas', estados: ['Recusada', 'Reprovada'], ativo: 'bg-red-500/15 text-red-300 border-red-500/50' },
  ];
  readonly appFilter = signal<AppFilter>('todas');
  /** Ordem das fases: pendentes no topo, candidaturas fechadas no fim. */
  private appRank(s: RecruitmentStatus): number {
    return ['Nova', 'Em Análise', 'Entrevista'].includes(s) ? 0
      : ['Recrutamento', 'Exame'].includes(s) ? 1
      : 2;
  }
  isAppPending(s: RecruitmentStatus): boolean { return this.appRank(s) === 0; }
  isAppClosed(s: RecruitmentStatus): boolean { return this.appRank(s) === 2; }
  appCount(key: AppFilter): number {
    const estados = this.appFilters.find((f) => f.key === key)?.estados;
    return estados ? this.data.applications().filter((a) => estados.includes(a.status)).length : this.data.applications().length;
  }
  setAppFilter(key: AppFilter): void { this.appFilter.set(key); this.pgApps.set(1); }
  /** Por fase e, dentro de cada fase, a mais recente primeiro. */
  readonly filteredApplications = computed(() => {
    const estados = this.appFilters.find((f) => f.key === this.appFilter())?.estados;
    const lista = estados ? this.data.applications().filter((a) => estados.includes(a.status)) : this.data.applications();
    return lista.slice().sort((a, b) =>
      this.appRank(a.status) - this.appRank(b.status) || +new Date(b.createdAt) - +new Date(a.createdAt));
  });
  /** Onde começa o histórico, na vista "Todas" (para pôr o separador). */
  readonly firstClosedAppId = computed(() => {
    if (this.appFilter() !== 'todas') return null;
    const l = this.filteredApplications();
    const i = l.findIndex((a) => this.isAppClosed(a.status));
    return i > 0 ? l[i].id : null;
  });
  readonly pagedApplications = computed(() => pageSlice(this.filteredApplications(), this.pgApps(), this.pageSize));
  readonly appView = signal<string | null>(null);
  readonly appDetail = computed(() => this.data.applications().find((a) => a.id === this.appView()) ?? null);
  readonly canOpenRecruitment = computed(() => this.auth.isAdmin() || this.auth.currentUser()?.rank === 'Chefe');
  // ---- Janela de candidaturas ------------------------------------------
  readonly janela = signal<{ open: boolean; closesAt: string } | null>(null);
  readonly janelaErro = signal('');
  readonly aGuardarJanela = signal(false);
  readonly prazos = [
    { dias: 3, label: '3 dias' },
    { dias: 7, label: '1 semana' },
    { dias: 14, label: '2 semanas' },
    { dias: 30, label: '1 mês' },
  ];

  abrirJanela(): void {
    this.janelaErro.set('');
    this.janela.set({
      open: this.data.recruitmentOpen(),
      closesAt: this.paraCampo(this.data.recruitmentClosesAt()),
    });
  }

  /** Prazo a contar de agora — o caminho mais curto para o caso comum. */
  prazoRapido(dias: number): void {
    const d = new Date();
    d.setDate(d.getDate() + dias);
    this.janela.set({ open: true, closesAt: this.paraCampo(d.toISOString()) });
  }

  private paraCampo(iso?: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(+d)) return '';
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  guardarJanela(): void {
    const j = this.janela();
    if (!j) return;

    this.aGuardarJanela.set(true);
    this.janelaErro.set('');
    this.data.definirJanelaRecrutamento(j.open, j.closesAt || undefined).subscribe({
      next: () => { this.aGuardarJanela.set(false); this.janela.set(null); },
      error: (e) => {
        this.aGuardarJanela.set(false);
        this.janelaErro.set(e?.error?.errors?.closes_at?.[0] ?? e?.error?.message ?? 'Não foi possível guardar.');
      }
    });
  }

  // ---- Percurso da candidatura -----------------------------------------
  readonly verHistorico = signal<string | null>(null);
  readonly conversaAberta = signal<string | null>(null);
  private sondaConversa?: ReturnType<typeof setInterval>;

  /**
   * Abre (ou fecha) a conversa com o candidato.
   *
   * Com ela aberta, as candidaturas são relidas de tempos a tempos: a resposta
   * do candidato aparece sem ser preciso recarregar o painel.
   */
  abrirConversa(id: string): void {
    const aberta = this.conversaAberta() === id;
    clearInterval(this.sondaConversa);
    this.sondaConversa = undefined;
    this.conversaAberta.set(aberta ? null : id);
    if (!aberta) this.sondaConversa = setInterval(() => this.data.refreshCandidaturas(), 10000);
  }
  readonly aMover = signal(false);
  /** Decisão à espera de confirmação (avançar ou anular um passo). */
  readonly decisao = signal<DecisaoCandidatura | null>(null);
  readonly motivoTexto = signal('');
  readonly motivoErro = signal('');

  /** Os passos possíveis a partir do estado em que a candidatura está. */
  passosDe(a: RecruitmentApplication): { to: RecruitmentStatus; label: string }[] {
    return RECRUITMENT_STEPS[a.status] ?? [];
  }

  /**
   * Estado para onde a candidatura volta se o último passo for anulado — a
   * mesma regra do servidor: o penúltimo passo que não foi anulado.
   */
  estadoAnterior(a: RecruitmentApplication): RecruitmentStatus | null {
    const passos = (a.events ?? []).filter((e) => e.kind !== 'anulacao' && !e.revertedAt);
    return passos.length >= 2 ? passos[passos.length - 2].status : null;
  }

  /**
   * Faz a candidatura andar — depois de confirmar.
   *
   * Todas as decisões passam por uma confirmação que diz o que vai acontecer;
   * as negativas exigem ainda o motivo, que é o que o candidato vai ler.
   */
  moverCandidatura(a: RecruitmentApplication, para: RecruitmentStatus): void {
    const passo = this.passosDe(a).find((p) => p.to === para);
    const negativa = RECRUITMENT_WITH_REASON.includes(para);
    this.abrirDecisao({
      id: a.id, tipo: 'avancar', de: a.status, para, candidato: a.fullName,
      titulo: passo?.label ?? `Passar a ${para}`,
      confirmar: negativa ? (para === 'Recusada' ? 'Recusar' : 'Reprovar') : 'Confirmar',
      motivoObrigatorio: negativa,
      perigo: negativa,
      placeholder: negativa ? 'É isto que o candidato vai ler.' : 'Fica no percurso da candidatura.',
      aviso: para === 'Aprovada'
        ? `${a.fullName} vai entrar no efetivo como Agente Provisório e recebe na candidatura o utilizador e a password inicial.`
        : negativa
          ? 'A candidatura fica fechada. O candidato é avisado com o motivo que escreveres.'
          : `A candidatura passa a «${para}» e o candidato vê a mudança no portal.`,
    });
  }

  /** Anular o último passo — uma decisão tomada por engano. */
  pedirAnulacao(a: RecruitmentApplication): void {
    const para = this.estadoAnterior(a);
    if (!para) return;
    let aviso = `A candidatura volta a «${para}». O passo anulado fica marcado no percurso e o candidato é avisado.`;
    let perigo = false;
    if (a.status === 'Aprovada') {
      const agente = a.officerId ? this.data.officers().find((o) => o.id === a.officerId) : undefined;
      perigo = !!agente;
      if (!agente) {
        aviso += ' Não há nenhum agente ligado a esta aprovação — se foi criado à mão, remove-o no separador Agentes.';
      } else if (!agente.isProvisional && agente.rank !== 'Agente Provisório') {
        aviso = `${agente.name} já não é Agente Provisório (${agente.rank}), por isso a aprovação não pode ser anulada daqui. Trata primeiro do agente no separador Agentes.`;
      } else {
        aviso = `O agente provisório ${agente.name} (#${agente.badge}), criado por esta aprovação, vai ser removido do efetivo e a conta dele deixa de funcionar. ` + aviso;
      }
    }
    this.abrirDecisao({
      id: a.id, tipo: 'anular', de: a.status, para, candidato: a.fullName,
      titulo: 'Anular último passo', confirmar: 'Anular passo',
      motivoObrigatorio: true, perigo, aviso,
      placeholder: 'Porque é que o passo vai ser anulado? Fica no percurso e no registo de auditoria.',
    });
  }

  private abrirDecisao(d: DecisaoCandidatura): void {
    this.motivoTexto.set('');
    this.motivoErro.set('');
    this.decisao.set(d);
  }

  fecharDecisao(): void {
    if (!this.aMover()) this.decisao.set(null);
  }

  confirmarDecisao(): void {
    const d = this.decisao();
    if (!d) return;
    const nota = this.motivoTexto().trim();
    if (d.motivoObrigatorio && !nota) {
      this.motivoErro.set(d.tipo === 'anular' ? 'Explica porque é que o passo vai ser anulado.' : 'Escreve o motivo da decisão.');
      return;
    }
    this.aMover.set(true);
    const pedido = d.tipo === 'anular'
      ? this.data.anularPassoCandidatura(d.id, nota)
      : this.data.moverCandidatura(d.id, d.para, nota || undefined);
    pedido.subscribe({
      next: () => { this.aMover.set(false); this.decisao.set(null); },
      error: (e) => {
        this.aMover.set(false);
        this.motivoErro.set(e?.error?.errors?.note?.[0] ?? e?.error?.message ?? 'Não foi possível guardar a decisão.');
      }
    });
  }
  async removeApp(id: string, name: string): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar candidatura', message: `Eliminar a candidatura de ${name}?`, confirmText: 'Eliminar' });
    if (ok) { this.data.deleteApplication(id); if (this.appView() === id) this.appView.set(null); }
  }
  appCls(s: string): string {
    return s === 'Aprovada' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Reprovada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : s === 'Entrevista' ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
      : s === 'Recrutamento' ? 'bg-gold-500/15 text-gold-300 border border-gold-500/30'
      : s === 'Exame' ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
      : s === 'Nova' ? 'bg-navy-700 text-slate-200 border border-white/15'
      : s === 'Recusada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }
  readonly fileLoading = signal(false);
  readonly fileErro = signal('');

  /** O documento em vista — abre dentro do portal, não numa janela nova. */
  readonly docAberto = signal<{
    titulo: string; candidato: string; url: string; ficheiro: string;
    imagem: boolean; seguro: SafeResourceUrl;
  } | null>(null);

  /**
   * Abre um anexo da candidatura.
   *
   * O ficheiro só chega a pedido, e a resposta vem depois do clique: abrir
   * uma janela aí era tratado como popup e o browser bloqueava-a sem dizer
   * nada — daí os documentos "não abrirem". Agora mostra-se aqui mesmo.
   */
  openAppFile(a: RecruitmentApplication, which: 'psych' | 'docs' | number): void {
    this.fileErro.set('');
    const ficheiroDe = (x: RecruitmentApplication) => which === 'psych' ? x.psychFile
      : which === 'docs' ? x.docsFile
      : x.documents?.find((d) => d.index === which)?.data;
    const jaTem = ficheiroDe(a);
    if (jaTem) { this.mostrarDoc(a, which, jaTem); return; }

    this.fileLoading.set(true);
    this.data.loadApplicationFiles(a.id, (full) => {
      this.fileLoading.set(false);
      const url = ficheiroDe(full);
      if (!url) { this.fileErro.set('A candidatura não tem este documento.'); return; }
      this.mostrarDoc(a, which, url);
    }, () => {
      this.fileLoading.set(false);
      this.fileErro.set('Não foi possível abrir o documento.');
    });
  }

  docLabel(k: RecruitmentDocKind): string {
    return RECRUITMENT_DOC_LABELS[k] ?? 'Documento';
  }

  private mostrarDoc(a: RecruitmentApplication, which: 'psych' | 'docs' | number, dataUrl: string): void {
    const doc = typeof which === 'number' ? a.documents?.find((d) => d.index === which) : undefined;
    const titulo = which === 'psych' ? 'Exame psicotécnico'
      : which === 'docs' ? 'Documentos complementares'
      : this.docLabel(doc?.kind ?? 'outros') + (doc?.name ? ' · ' + doc.name : '');
    const prefixo = which === 'psych' ? 'psicotecnico' : which === 'docs' ? 'documentos' : (doc?.kind ?? 'documento') + '-' + which;
    const imagem = dataUrl.startsWith('data:image/');
    const extensao = imagem ? (dataUrl.slice(11, dataUrl.indexOf(';')) || 'png') : 'pdf';

    // Blob em vez do data: URL — um exame psicotécnico em PDF dá um endereço
    // com milhões de caracteres, que o leitor de PDF do browser engasga.
    const url = this.paraBlob(dataUrl);
    this.fecharDoc(false);

    this.docAberto.set({
      titulo,
      candidato: a.fullName,
      url,
      ficheiro: `${prefixo}-${a.nss}.${extensao}`,
      imagem,
      seguro: this.sanitizer.bypassSecurityTrustResourceUrl(url),
    });
  }

  /** Converte o data: URL guardado num endereço de blob temporário. */
  private paraBlob(dataUrl: string): string {
    const [cabecalho, dados] = dataUrl.split(',');
    const tipo = cabecalho.slice(5, cabecalho.indexOf(';')) || 'application/octet-stream';
    const bin = atob(dados);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes], { type: tipo }));
  }

  /** Fecha o documento e liberta o blob — senão fica em memória até recarregar. */
  fecharDoc(limpar = true): void {
    const d = this.docAberto();
    if (d?.url.startsWith('blob:')) URL.revokeObjectURL(d.url);
    if (limpar) this.docAberto.set(null);
  }

  // Vista detalhada (gráficos) de um agente
  readonly statOfficer = signal<string | null>(null);
  readonly statDetail = computed(() => {
    const name = this.statOfficer();
    if (!name) return null;
    const reports = this.data.patrolReports()
      .filter((r) => r.officerName === name)
      .sort((a, b) => +new Date(a.entryAt) - +new Date(b.entryAt));
    const byType = new Map<string, number>();
    for (const r of reports) byType.set(r.patrolType, (byType.get(r.patrolType) ?? 0) + 1);
    const maxType = Math.max(1, ...Array.from(byType.values()));
    const typeBars = Array.from(byType.entries()).map(([label, count]) => ({ label, count, pct: Math.round((count / maxType) * 100) }));
    const dur = (r: PatrolReport) => Math.max(0, (+new Date(r.exitAt) - +new Date(r.entryAt)) / 3600000);
    const totalHours = reports.reduce((s, r) => s + (isFinite(dur(r)) ? dur(r) : 0), 0);
    const last = reports.slice(-12);
    const maxHour = Math.max(1, ...last.map(dur));
    const hourBars = last.map((r) => ({ date: r.entryAt, hours: dur(r), pct: Math.round((dur(r) / maxHour) * 100) }));
    const transito = reports.filter((r) => r.patrolType !== 'Normal').length;

    // Viaturas mais usadas e parceiros mais frequentes. Os dois campos são texto
    // livre separado por vírgulas, por isso conta-se cada entrada de per si.
    const contar = (valores: (string | undefined)[]) => {
      const m = new Map<string, number>();
      for (const v of valores) {
        for (const item of (v ?? '').split(',').map((x) => x.trim()).filter(Boolean)) {
          m.set(item, (m.get(item) ?? 0) + 1);
        }
      }
      return m;
    };
    const topN = (m: Map<string, number>, n = 6) => {
      const ordenado = Array.from(m.entries()).sort((a, b) => b[1] - a[1]).slice(0, n);
      const max = Math.max(1, ...ordenado.map(([, c]) => c));
      return ordenado.map(([label, count]) => ({ label, count, pct: Math.round((count / max) * 100) }));
    };

    const vehicleBars = topN(contar(reports.map((r) => r.vehicles)));
    const partnerBars = topN(contar(reports.map((r) => r.accompaniedBy)));
    const zoneBars = topN(contar(reports.map((r) => r.zone)), 5);

    // Distribuição por dia da semana (quando é que este agente costuma patrulhar).
    const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const porDia = new Array(7).fill(0);
    for (const r of reports) porDia[new Date(r.entryAt).getDay()]++;
    const maxDia = Math.max(1, ...porDia);
    // Semana a começar na segunda-feira, como é hábito por cá.
    const weekBars = [1, 2, 3, 4, 5, 6, 0].map((i) => ({
      label: dias[i], count: porDia[i], pct: Math.round((porDia[i] / maxDia) * 100)
    }));

    const soloCount = reports.filter((r) => !(r.accompaniedBy ?? '').trim()).length;

    return {
      name, count: reports.length, totalHours,
      avg: reports.length ? totalHours / reports.length : 0,
      transito, typeBars, hourBars,
      vehicleBars, partnerBars, zoneBars, weekBars,
      soloCount, soloPct: reports.length ? Math.round((soloCount / reports.length) * 100) : 0,
      topVehicle: vehicleBars[0]?.label ?? '—',
      topPartner: partnerBars[0]?.label ?? '—'
    };
  });

  readonly officerDraft = signal<OfficerDraft | null>(null);
  readonly vehicleDraft = signal<VehicleDraft | null>(null);
  readonly alertSaved = signal(false);
  readonly photoError = signal('');

  draftAlert = { level: this.data.alert().level as AlertLevel, message: this.data.alert().message };

  readonly divisionStats = computed(() => {
    const list = this.data.officers();
    const total = list.length || 1;
    return this.divisions.map((name) => {
      const count = list.filter((o) => o.division === name).length;
      return { name, count, pct: Math.round((count / total) * 100) };
    });
  });

  // Agentes por unidade (progressão de carreira). Um agente pode estar em várias.
  readonly unitStats = computed(() => {
    const list = this.data.officers();
    const max = Math.max(1, ...this.careerUnits.map((u) => list.filter((o) => (o.units ?? []).includes(u)).length));
    return this.careerUnits.map((name) => {
      const count = list.filter((o) => (o.units ?? []).includes(name)).length;
      return { name, count, pct: Math.round((count / max) * 100) };
    });
  });
  readonly officersInAnyUnit = computed(() =>
    this.data.officers().filter((o) => (o.units ?? []).length > 0).length
  );

  // ---- Officers CRUD ----
  // Bloqueiam o preenchimento automático quando o utilizador edita à mão.
  readonly usernameLocked = signal(false);
  readonly emailLocked = signal(false);
  private slugName(name: string): string {
    const clean = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/['’]/g, '');
    const toks = clean.split(/\s+/).filter(Boolean);
    if (!toks.length) return '';
    return toks.length === 1 ? toks[0] : `${toks[0]}.${toks[toks.length - 1]}`;
  }
  openOfficer(o?: Officer): void {
    this.photoError.set('');
    this.adminWarn.set('');
    this.wizardStep.set(0);
    // Ao editar, os campos já estão preenchidos → bloqueia o auto-preenchimento.
    this.usernameLocked.set(!!o);
    this.emailLocked.set(!!o);
    this.officerDraft.set(
      o ? { ...o }
        : { name: '', rank: 'Agente Provisório', badge: '', division: 'Patrulha', status: 'EM SERVIÇO', photo: '#1c3160', bio: '', joined: new Date().toISOString().slice(0, 10), role: 'agent' as Role, username: '', email: '', password: 'dpva123', isFTO: false, isPR: false, isProvisional: true, mustChangePassword: true }
    );
  }
  // Ao escrever o nome, gera automaticamente utilizador e email (se não editados à mão).
  onOfficerName(d: OfficerDraft, value: string): void {
    d.name = value;
    const slug = this.slugName(value);
    if (!d.id && !this.usernameLocked()) d.username = slug;
    if (!d.id && !this.emailLocked()) d.email = slug ? `${slug}@dpva.rp` : '';
  }
  onOfficerUsername(d: OfficerDraft, value: string): void { d.username = value; this.usernameLocked.set(true); }
  onOfficerEmail(d: OfficerDraft, value: string): void { d.email = value; this.emailLocked.set(true); }

  // Validação em tempo real. É um método (não computed) para reagir também às
  // mutações diretas do objeto do formulário, sem depender de officerDraft.set().
  officerErrors(): Record<string, string> {
    const d = this.officerDraft();
    const e: Record<string, string> = {};
    if (!d) return e;
    const others = this.data.officers().filter((o) => o.id !== d.id);
    const norm = (s?: string) => (s ?? '').trim().toLowerCase();
    if (!d.name.trim()) e['name'] = 'O nome é obrigatório.';
    if (!d.badge.trim()) e['badge'] = 'O distintivo é obrigatório.';
    else if (others.some((o) => o.badge.trim() === d.badge.trim())) e['badge'] = 'Já existe um agente com este distintivo.';
    if (!d.username.trim()) e['username'] = 'O utilizador é obrigatório.';
    else if (others.some((o) => norm(o.username) === norm(d.username))) e['username'] = 'Este utilizador já está em uso.';
    if (d.email && d.email.trim()) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) e['email'] = 'Email inválido.';
      else if (others.some((o) => norm(o.email) === norm(d.email))) e['email'] = 'Este email já está em uso.';
    }
    return e;
  }
  officerValid(): boolean { return Object.keys(this.officerErrors()).length === 0; }
  officerErr(field: string): string { return this.officerErrors()[field] ?? ''; }

  // ---- Assistente de criação por passos ----
  readonly wizardStep = signal(0);
  readonly wizardSteps = ['Identificação', 'Cargo & Unidades', 'Acesso & Permissões', 'Foto & Biografia', 'Revisão'];
  stepValid(step: number): boolean {
    const e = this.officerErrors();
    if (step === 0) return !e['name'] && !e['badge'];
    if (step === 2) return !e['username'] && !e['email'];
    return true;
  }
  wizardNext(): void { if (this.stepValid(this.wizardStep())) this.wizardStep.update((s) => Math.min(s + 1, this.wizardSteps.length - 1)); }
  wizardPrev(): void { this.wizardStep.update((s) => Math.max(s - 1, 0)); }

  /** Checkbox único de Admin — garante sempre ≥ 1 administrador no painel. */
  toggleAdmin(d: OfficerDraft, checked: boolean): void {
    if (checked) { d.role = 'admin'; this.adminWarn.set(''); return; }
    if (d.role === 'admin' && this.adminCount() <= 1) {
      this.adminWarn.set('Tem de existir pelo menos um administrador no painel. Promove outro agente antes de retirar este.');
      return; // mantém admin
    }
    d.role = 'agent'; this.adminWarn.set('');
  }

  onPhotoSelected(event: Event): void {
    this.photoError.set('');
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      this.photoError.set('Formato inválido. Usa .png ou .jpg.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      this.photoError.set('Ficheiro demasiado grande (máx. 8 MB).');
      return;
    }
    // A foto é reduzida no browser e guardada embutida na base de dados (fiável no Railway).
    this.photoError.set('A processar…');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 420;
        let { width, height } = img;
        if (width > height && width > max) { height = Math.round((height * max) / width); width = max; }
        else if (height >= width && height > max) { width = Math.round((width * max) / height); height = max; }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { this.photoError.set('Falha a processar a imagem.'); return; }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const d = this.officerDraft();
        if (d) this.officerDraft.set({ ...d, photoUrl: dataUrl });
        this.photoError.set('');
      };
      img.onerror = () => this.photoError.set('Falha a ler a imagem.');
      img.src = reader.result as string;
    };
    reader.onerror = () => this.photoError.set('Falha a ler o ficheiro.');
    reader.readAsDataURL(file);
    input.value = '';
  }

  clearPhoto(): void {
    const d = this.officerDraft();
    if (d) this.officerDraft.set({ ...d, photoUrl: undefined });
  }

  onVehiclePhoto(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return;
    if (file.size > 8 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 700;
        let { width, height } = img;
        if (width > height && width > max) { height = Math.round((height * max) / width); width = max; }
        else if (height >= width && height > max) { width = Math.round((width * max) / height); height = max; }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
        const d = this.vehicleDraft();
        if (d) this.vehicleDraft.set({ ...d, photoUrl: canvas.toDataURL('image/jpeg', 0.82) });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }
  saveOfficer(): void {
    const d = this.officerDraft();
    if (!d || !this.officerValid()) return;

    if (d.id) {
      const antes = this.data.getOfficer(d.id);
      const { id, ...patch } = d;
      // Mudou de patente: o indicativo passa a ser o da gama nova, mas quem
      // confirma é a supervisão — pode haver um número específico em mente.
      if (antes && antes.rank !== d.rank) {
        this.officerDraft.set(null);
        this.pedirIndicativo(antes, d.rank, patch);
        return;
      }
      this.data.updateOfficer(id, patch);
    } else {
      const { id, ...create } = d;
      this.data.addOfficer(create);
    }
    this.officerDraft.set(null);
  }

  // ---- Promoção: indicativo automático, confirmado por uma pessoa ----
  readonly promocao = signal<{
    id: string; nome: string;
    patenteAntiga: string; indicativoAntigo: string;
    patenteNova: string; indicativo: string;
    gama: string | null; livres: string[];
    patch: Partial<Officer>;
  } | null>(null);

  /** Pergunta ao servidor o indicativo livre e abre a confirmação. */
  private pedirIndicativo(antes: Officer, patenteNova: Rank, patch: Partial<Officer>): void {
    this.api.nextBadge(patenteNova, antes.id).subscribe({
      next: (r) => this.promocao.set({
        id: antes.id, nome: antes.name,
        patenteAntiga: antes.rank ?? '—', indicativoAntigo: antes.badge,
        patenteNova, indicativo: r.badge ?? '',
        gama: r.range, livres: r.free,
        patch: { ...patch, rank: patenteNova, isProvisional: patenteNova === 'Agente Provisório' },
      }),
      error: (e) => {
        console.error('[DPVA] Falha a obter o indicativo:', e);
        // Sem proposta do servidor, promove-se na mesma — sem mudar o número.
        this.data.updateOfficer(antes.id, { ...patch, rank: patenteNova });
        this.toast.error('Não foi possível propor um indicativo. A patente foi alterada; confirma o indicativo à mão.');
      },
    });
  }

  mudarIndicativo(valor: string): void {
    const p = this.promocao();
    if (p && valor) this.promocao.set({ ...p, indicativo: valor.trim() });
  }

  confirmarPromocao(): void {
    const p = this.promocao();
    if (!p) return;
    this.data.updateOfficer(p.id, { ...p.patch, badge: p.indicativo || undefined });
    this.promocao.set(null);
  }
  /** Repõe a password de um agente, sem ele ter de a pedir. */
  async resetOfficer(o: Officer): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Repor password',
      message: `Repor a password de ${o.rank} ${o.name} para "dpva123"? Terá de a mudar no próximo acesso, e fica avisado no portal.`,
      confirmText: 'Repor',
    });
    if (ok) this.data.resetOfficerPassword(o.id);
  }

  async removeOfficer(o: Officer): Promise<void> {
    if (o.role === 'admin' && this.adminCount() <= 1) {
      this.confirm.ask({ title: 'Não permitido', message: 'Não podes eliminar o único administrador do painel.', confirmText: 'Entendido', danger: false });
      return;
    }
    const ok = await this.confirm.ask({ title: 'Eliminar agente', message: `Eliminar o agente ${o.name} (#${o.badge})? Esta ação é permanente.`, confirmText: 'Eliminar' });
    if (ok) this.data.deleteOfficer(o.id);
  }

  async removePatrol(r: PatrolReport): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar relatório', message: `Eliminar o relatório de patrulha de ${r.officerName} (${this.fmt(r.entryAt)})?`, confirmText: 'Eliminar' });
    if (ok) this.data.deletePatrolReport(r.id);
  }

  // ---- Vehicles CRUD ----
  openVehicle(v?: Vehicle): void {
    this.vehicleDraft.set(
      v ? { ...v }
        : { name: '', unit: '', category: 'Patrulha', topSpeed: 200, operation: '', crew: 2, description: '', accent: '#3b82f6' }
    );
  }
  /** Patentes que podem ser mínimo de condução — o provisório não conduz. */
  readonly ranksConducao = RANKS.filter((r) => r !== PROVISIONAL_RANK);

  saveVehicle(): void {
    const d = this.vehicleDraft();
    if (!d || !d.name.trim()) return;
    if (d.id) { const { id, ...patch } = d; this.data.updateVehicle(id, patch); }
    else { const { id, ...create } = d; this.data.addVehicle(create); }
    this.vehicleDraft.set(null);
  }
  async removeVehicle(v: Vehicle): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar viatura', message: `Eliminar a viatura ${v.name}?`, confirmText: 'Eliminar' });
    if (ok) this.data.deleteVehicle(v.id);
  }

  // ---- Alert ----
  saveAlert(): void {
    this.data.setAlert(this.draftAlert.level, this.draftAlert.message, this.auth.currentUser()?.name ?? 'Comando');
    this.alertSaved.set(true);
    setTimeout(() => this.alertSaved.set(false), 2500);
  }

  // ---- Pedidos de reposição de password ----
  tempPass: Record<string, string> = {};
  approveReset(id: string): void {
    const temp = (this.tempPass[id] ?? '').trim();
    if (temp.length < 4) { alert('Define uma password temporária (mín. 4 caracteres).'); return; }
    this.data.handlePasswordReset(id, 'Aprovado', this.auth.currentUser()?.name ?? 'Comando', temp);
  }
  rejectReset(id: string): void {
    this.data.handlePasswordReset(id, 'Rejeitado', this.auth.currentUser()?.name ?? 'Comando');
  }
  // ---- Férias e ausências ----------------------------------------------
  /** Os pedidos por decidir, do mais antigo ao mais recente. */
  readonly ausenciasPendentes = computed(() =>
    this.data.absences()
      .filter((a) => a.status === 'Pendente')
      .sort((a, b) => +new Date(a.startDate) - +new Date(b.startDate)));

  /** Dias de ausência, contando o primeiro e o último. */
  diasDeAusencia(a: AbsenceRequest): number {
    const dia = 86400000;
    const ini = new Date(a.startDate).setHours(0, 0, 0, 0);
    const fim = new Date(a.endDate).setHours(0, 0, 0, 0);

    return Math.max(1, Math.round((fim - ini) / dia) + 1);
  }

  decidirAusencia(a: AbsenceRequest, status: AbsenceStatus): void {
    const eu = this.auth.currentUser();
    this.data.setAbsenceStatus(a.id, status, eu ? `${eu.rank} ${eu.name}` : 'Supervisão');
  }

  ausenciaCls(s: string): string {
    return s === 'Aceite' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Recusada' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  fmtDia(d: string): string { return new Date(d).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }); }

  resetCls(s: string): string {
    return s === 'Aprovado' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Pendente' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-red-500/15 text-red-300 border border-red-500/30';
  }

  // ---- Unidades (progressão de carreira; independentes da divisão) ----
  hasUnit(d: OfficerDraft, u: Division): boolean {
    return (d.units ?? []).includes(u);
  }
  toggleUnit(d: OfficerDraft, u: Division): void {
    const cur = new Set(d.units ?? []);
    cur.has(u) ? cur.delete(u) : cur.add(u);
    d.units = Array.from(cur);
  }

  // ---- Drag & drop de cargos ----
  readonly dragId = signal<string | null>(null);
  readonly dragOver = signal<Rank | null>(null);
  byRank(r: Rank): Officer[] {
    return this.data.officers().filter((o) => o.rank === r);
  }
  allowDrop(e: DragEvent, r: Rank): void {
    e.preventDefault();
    if (this.dragOver() !== r) this.dragOver.set(r);
  }
  onDrop(rank: Rank): void {
    const id = this.dragId();
    this.dragOver.set(null);
    if (!id) return;
    const o = this.data.getOfficer(id);
    if (o && o.rank !== rank) {
      // Arrastar é uma mudança de patente como outra qualquer: passa pelo
      // ecrã de confirmação do indicativo.
      this.pedirIndicativo(o, rank, {});
    }
    this.dragId.set(null);
  }

  // ---- Advogados / Procuradores ----
  approveLegal(id: string): void {
    this.data.setLegalStatus(id, 'Válido', this.auth.currentUser()?.name ?? 'Comando');
  }
  rejectLegal(id: string): void {
    this.data.setLegalStatus(id, 'Rejeitado', this.auth.currentUser()?.name ?? 'Comando');
  }

  // ---- Civis ----
  async resetCivil(id: string, name: string): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Repor password', message: `Repor a password de ${name} para "dpva123"? Terá de a mudar no próximo login.`, confirmText: 'Repor', danger: false });
    if (ok) this.data.resetCivilianPassword(id);
  }
  async resetLegal(id: string, name: string): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Repor password', message: `Repor a password de ${name} para "dpva123"? Terá de a mudar no próximo login.`, confirmText: 'Repor', danger: false });
    if (ok) this.data.resetLegalPassword(id);
  }
  approve(id: string): void {
    this.data.setCivilianStatus(id, 'Válido', this.auth.currentUser()?.name ?? 'Comando');
  }
  reject(id: string): void {
    this.data.setCivilianStatus(id, 'Rejeitado', this.auth.currentUser()?.name ?? 'Comando');
  }
  civCls(s: string): string {
    return s === 'Válido' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : s === 'Pendente' ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
      : 'bg-red-500/15 text-red-300 border border-red-500/30';
  }

  alertTxt(): string {
    const l = this.data.alert().level;
    return l === 'VERDE' ? 'text-emerald-400' : l === 'AMARELO' ? 'text-amber-400' : 'text-red-400';
  }
  levelActive(l: AlertLevel): string {
    return l === 'VERDE' ? 'border-emerald-500 bg-emerald-500/10 text-emerald-300'
      : l === 'AMARELO' ? 'border-amber-500 bg-amber-500/10 text-amber-300'
      : 'border-red-500 bg-red-500/10 text-red-300';
  }
}
