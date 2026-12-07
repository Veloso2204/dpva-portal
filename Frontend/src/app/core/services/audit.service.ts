import { Injectable, inject, signal } from '@angular/core';
import { AuditFilters, AuditLog } from '../models/models';
import { ApiService } from './api.service';
import { environment } from '../../../environments/environment';
import { PageSizeService } from '../../shared/paginator.component';

/**
 * Registo de atividade.
 *
 * Com a API, é o servidor que regista tudo — cada criação, alteração e
 * eliminação, com o que mudou, quem fez e de onde — e o portal só consulta,
 * página a página e com filtros. `record()` só guarda alguma coisa no modo de
 * demonstração (sem API).
 */
@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly api = inject(ApiService);
  private readonly sizes = inject(PageSizeService);
  private readonly useApi = environment.useApi;

  private readonly _logs = signal<AuditLog[]>([]);
  readonly logs = this._logs.asReadonly();

  readonly total = signal(0);
  readonly page = signal(1);
  readonly loading = signal(false);
  readonly erro = signal('');
  readonly filters = signal<AuditFilters>({});
  readonly actions = signal<string[]>([]);
  readonly entities = signal<string[]>([]);
  readonly fields = signal<Record<string, string>>({});
  readonly retentionDays = signal(30);

  private actor = 'Sistema';
  setActor(name: string): void { this.actor = name; }

  /** Carrega a página atual com os filtros atuais. */
  load(): void {
    if (!this.useApi) { this.total.set(this._logs().length); return; }
    this.loading.set(true);
    this.erro.set('');
    this.api.getAuditLogs(this.filters(), this.page(), this.sizes.size()).subscribe({
      next: (r) => {
        this._logs.set(r.items);
        this.total.set(r.total);
        this.page.set(r.page);
        this.actions.set(r.actions);
        this.entities.set(r.entities);
        this.fields.set(r.fields);
        this.retentionDays.set(r.retentionDays);
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); this.erro.set('Não foi possível carregar o registo de atividade.'); }
    });
  }

  setPage(p: number): void {
    this.page.set(p);
    this.load();
  }

  /** Junta filtros aos atuais (um valor vazio tira esse filtro) e volta à página 1. */
  setFilters(f: Partial<AuditFilters>): void {
    const novos = { ...this.filters(), ...f };
    for (const k of Object.keys(novos) as (keyof AuditFilters)[]) if (!novos[k]) delete novos[k];
    this.filters.set(novos);
    this.setPage(1);
  }

  clearFilters(): void {
    this.filters.set({});
    this.setPage(1);
  }

  /** Só no modo de demonstração; com a API quem regista é o servidor. */
  record(action: string, entity: string, detail: string): void {
    if (this.useApi) return;
    const log: AuditLog = {
      id: 'l-' + Math.random().toString(36).slice(2, 8),
      actor: this.actor, action, entity, detail, createdAt: new Date().toISOString()
    };
    this._logs.update((l) => [log, ...l]);
  }
}
