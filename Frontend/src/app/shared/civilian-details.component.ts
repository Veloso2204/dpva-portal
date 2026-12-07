import { Component, EventEmitter, Input, Output, inject, signal, computed } from '@angular/core';
import { AuthService } from '../core/services/auth.service';
import { DataService } from '../core/services/data.service';
import { ToastService } from '../core/services/ui.service';
import { AvatarComponent } from './avatar.component';
import { VehicleDetailsComponent } from './vehicle-details.component';
import { Civilian, CivilianVehicle } from '../core/models/models';

/**
 * Detalhes de um civil, em modal.
 *
 * Reúne o perfil (data de nascimento, telemóvel e foto), os carros registados
 * em nome da pessoa e, ao clicar num carro, o respetivo detalhe — contagem de
 * apreensões, histórico e observações. Partilhado pelo Dashboard do Agente e
 * pelo Painel de Comando, para os dois mostrarem exatamente o mesmo.
 */
@Component({
  selector: 'app-civilian-details',
  standalone: true,
  imports: [AvatarComponent, VehicleDetailsComponent],
  template: `
    <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 overflow-y-auto"
         (click)="close.emit()">
      <div class="gov-card w-full max-w-3xl my-8" (click)="$event.stopPropagation()">

        <!-- Cabeçalho -->
        <div class="p-6 border-b border-white/10 flex items-start gap-4">
          <app-avatar [name]="civilian.fullName" [photoUrl]="photo() || civilian.photoUrl" [size]="64" />
          <div class="flex-1 min-w-0">
            <h3 class="font-display text-xl text-white truncate">{{ civilian.fullName }}</h3>
            <div class="text-sm font-mono text-gold-400">NSS {{ civilian.nss }}</div>
            <span class="chip mt-2 inline-block" [class]="statusCls()">{{ civilian.status }}</span>
          </div>
          <button (click)="close.emit()" class="text-slate-400 hover:text-white text-2xl leading-none">×</button>
        </div>

        <!-- ================= PERFIL ================= -->
        <div class="p-6 border-b border-white/10">
          <h4 class="font-display text-base text-white mb-3">Perfil</h4>
          @if (canEdit()) {
            <div class="grid sm:grid-cols-2 gap-4">
              <div>
                <label class="gov-label">Data de nascimento</label>
                <input type="date" [value]="birthDate()" (input)="birthDate.set($any($event.target).value)" class="field mt-1" [max]="today" />
              </div>
              <div>
                <label class="gov-label">Número de telemóvel</label>
                <input [value]="phone()" (input)="phone.set($any($event.target).value)" class="field mt-1" placeholder="Ex: 912 345 678" />
              </div>
              <div class="sm:col-span-2">
                <label class="gov-label">Fotografia</label>
                <input type="file" accept="image/png,image/jpeg" (change)="pickPhoto($event)"
                       class="field mt-1 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-navy-700 file:text-slate-200 file:text-xs" />
                @if (uploading()) { <p class="text-xs text-slate-400 mt-1">A enviar a fotografia…</p> }
              </div>
            </div>
            @if (err()) { <p class="text-sm text-red-300 mt-3">{{ err() }}</p> }
            <div class="flex justify-end mt-4">
              <button (click)="saveProfile()" [disabled]="uploading()" class="btn-gold text-sm">Guardar perfil</button>
            </div>
          } @else {
            <div class="grid sm:grid-cols-2 gap-4 text-sm">
              <div><div class="gov-label">Data de nascimento</div><div class="text-white mt-1">{{ civilian.birthDate || '—' }}</div></div>
              <div><div class="gov-label">Telemóvel</div><div class="text-white mt-1">{{ civilian.phone || '—' }}</div></div>
            </div>
          }
        </div>

        <!-- ================= VEÍCULOS ================= -->
        <div class="p-6">
          <h4 class="font-display text-base text-white mb-3">
            Veículos associados
            <span class="text-slate-500 text-sm font-sans">({{ vehicles().length }})</span>
          </h4>

          @if (vehicles().length) {
            <div class="rounded-lg border border-white/10 overflow-hidden">
              <table class="w-full text-sm">
                <thead class="bg-navy-800 text-slate-300 text-left">
                  <tr><th class="px-4 py-2">Matrícula</th><th class="px-4 py-2">Viatura</th><th class="px-4 py-2 text-right">Apreensões</th></tr>
                </thead>
                <tbody>
                  @for (v of vehicles(); track v.id) {
                    <tr (click)="openVehicle(v)" class="border-t border-white/5 hover:bg-white/[0.04] cursor-pointer">
                      <td class="px-4 py-2.5 font-mono text-gold-400">{{ v.plate }}</td>
                      <td class="px-4 py-2.5 text-white">{{ describe(v) }}<span class="text-slate-500 text-xs">{{ v.color ? ' · ' + v.color : '' }}</span></td>
                      <td class="px-4 py-2.5 text-right">
                        <span class="chip" [class]="v.impoundCount ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' : 'bg-navy-700 text-slate-400 border border-white/10'">{{ v.impoundCount }}</span>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="text-sm text-slate-500 py-4 text-center rounded-lg border border-dashed border-white/10">
              Sem veículos registados em nome deste civil.
            </p>
          }
        </div>
      </div>
    </div>

    <!-- Detalhe do veículo (componente partilhado com a aba de Veículos) -->
    @if (vehicle(); as v) {
      <app-vehicle-details [vehicle]="v" [showOwnerLink]="false" (close)="vehicle.set(null)" />
    }
  `
})
export class CivilianDetailsComponent {
  private readonly data = inject(DataService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  @Input({ required: true }) civilian!: Civilian;
  @Output() close = new EventEmitter<void>();

  readonly today = new Date().toISOString().slice(0, 10);

  // ---- perfil ----
  readonly birthDate = signal('');
  readonly phone = signal('');
  readonly photo = signal('');
  readonly uploading = signal(false);
  readonly err = signal('');

  // ---- veículo aberto ----
  readonly vehicle = signal<CivilianVehicle | null>(null);

  /** Só a supervisão edita o perfil e as observações. */
  readonly canEdit = computed(() => this.auth.isSupervision());

  readonly vehicles = computed(() => this.data.vehiclesOfCivilian(this.civilian.id));

  ngOnInit(): void {
    this.birthDate.set(this.civilian.birthDate ?? '');
    this.phone.set(this.civilian.phone ?? '');
    this.photo.set(this.civilian.photoUrl ?? '');
  }

  statusCls(): string {
    return this.civilian.status === 'Válido' ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
      : this.civilian.status === 'Rejeitado' ? 'bg-red-500/15 text-red-300 border border-red-500/30'
      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
  }

  /** "Marca Modelo" ou travessão quando ainda não se sabe a viatura. */
  describe(v: CivilianVehicle): string {
    return [v.make, v.model].filter(Boolean).join(' ') || '—';
  }

  fmt(iso: string): string {
    const d = new Date(iso);
    return isNaN(+d) ? '—' : d.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
  }

  pickPhoto(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.err.set('');
    this.uploading.set(true);
    this.data.uploadCivilianPhoto(file).subscribe({
      next: (url) => { this.photo.set(url); this.uploading.set(false); this.toast.success('Fotografia carregada.'); },
      error: () => { this.uploading.set(false); this.err.set('Não foi possível enviar a fotografia (máx. 3 MB, PNG ou JPG).'); }
    });
  }

  saveProfile(): void {
    this.err.set('');
    this.data.updateCivilian(this.civilian.id, {
      birthDate: this.birthDate() || undefined,
      phone: this.phone() || undefined,
      photoUrl: this.photo() || undefined
    });
  }

  /** Abre o detalhe do carro, indo buscar o histórico completo à API. */
  openVehicle(v: CivilianVehicle): void {
    this.vehicle.set(v);
    this.data.loadCivilianVehicle(v.id).subscribe({
      next: (full) => this.vehicle.set(full),
      error: () => { /* fica o resumo que já temos */ }
    });
  }
}
