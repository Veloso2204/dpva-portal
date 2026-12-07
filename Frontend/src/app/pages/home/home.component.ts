import { Component, inject, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfirmService } from '../../core/services/ui.service';
import { AlertLevel, NewsPost } from '../../core/models/models';
import { LogoComponent } from '../../shared/logo.component';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, LogoComponent],
  template: `
    <!-- Hero -->
    <section class="relative overflow-hidden border-b border-white/10">
      <div class="absolute inset-0"
           style="background:radial-gradient(1000px 400px at 20% -10%, #1c316055, transparent), radial-gradient(800px 400px at 90% 10%, #e6b64c22, transparent), #0a1122"></div>
      <div class="absolute inset-0 opacity-[0.06]"
           style="background-image:linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px);background-size:40px 40px"></div>
      <div class="relative max-w-7xl mx-auto px-4 py-16 md:py-24 grid lg:grid-cols-2 gap-10 items-center">
        <div>
          <span class="chip bg-gold-500/15 text-gold-400 border border-gold-500/30 mb-4">Portal Oficial</span>
          <h1 class="font-display text-4xl md:text-6xl font-bold text-white leading-[1.05]">
            Departamento de Polícia de <span class="text-gold-400">Vila Aurora</span>
          </h1>
          <p class="mt-5 text-slate-300 text-lg max-w-xl leading-relaxed">
            Ao serviço da cidade. Segurança, ordem e proximidade — 24 horas por dia, sete dias por semana.
          </p>
          <div class="mt-8 flex flex-wrap gap-3">
            <a routerLink="/efetivo" class="btn-gold">Ver o Efetivo</a>
            <a routerLink="/cidadao" class="btn-ghost">Denunciar um Crime</a>
            <a routerLink="/recrutamento" class="btn-ghost">Junta-te a Nós</a>
          </div>
          <div class="mt-10 grid grid-cols-3 gap-4 max-w-md">
            <div><div class="font-display text-3xl text-white">{{ data.officers().length }}</div><div class="gov-label">Agentes</div></div>
            <div><div class="font-display text-3xl text-emerald-400">{{ data.onDutyCount() }}</div><div class="gov-label">Em Serviço</div></div>
            <div><div class="font-display text-3xl text-white">{{ data.vehicles().length }}</div><div class="gov-label">Viaturas</div></div>
          </div>
        </div>

        <!-- Alert panel -->
        <div class="gov-card p-6 md:p-8">
          <div class="flex items-center justify-between mb-4">
            <span class="gov-label">Nível de Alerta da Cidade</span>
            <span class="text-[10px] text-slate-500">Atualizado {{ updated() }}</span>
          </div>
          <div class="rounded-xl border p-5 mb-4" [class]="alertBox()">
            <div class="flex items-center gap-3">
              <span class="w-3.5 h-3.5 rounded-full" [class]="dot()"></span>
              <span class="font-display text-3xl font-bold" [class]="txt()">ALERTA {{ alert().level }}</span>
            </div>
            <p class="mt-3 text-sm text-slate-300 leading-relaxed">{{ alert().message }}</p>
            <p class="mt-3 text-[11px] text-slate-500">Emitido por {{ alert().updatedBy }}</p>
          </div>
          <div class="grid grid-cols-3 gap-2 text-center text-xs">
            <div class="rounded-lg py-2 border" [class]="alert().level === 'VERDE' ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-white/10 text-slate-500'">VERDE<br><span class="text-[10px]">Normal</span></div>
            <div class="rounded-lg py-2 border" [class]="alert().level === 'AMARELO' ? 'border-amber-500/50 bg-amber-500/10 text-amber-300' : 'border-white/10 text-slate-500'">AMARELO<br><span class="text-[10px]">Elevado</span></div>
            <div class="rounded-lg py-2 border" [class]="alert().level === 'VERMELHO' ? 'border-red-500/50 bg-red-500/10 text-red-300' : 'border-white/10 text-slate-500'">VERMELHO<br><span class="text-[10px]">Crítico</span></div>
          </div>
        </div>
      </div>
    </section>

    <!-- Notícias / Comunicados -->
    <section class="max-w-7xl mx-auto px-4 py-14">
      <div class="flex items-end justify-between gap-3 mb-5">
        <div>
          <span class="gov-label">Sala de Imprensa</span>
          <h2 class="font-display text-2xl md:text-3xl text-white mt-1">Notícias & Comunicados</h2>
        </div>
        @if (auth.canManageNews()) {
          <button (click)="openNews()" class="btn-gold text-sm shrink-0">+ Nova Notícia</button>
        }
      </div>

      @if (data.newsPublicadas().length) {
        <div class="grid md:grid-cols-2 gap-5">
          @for (n of data.newsPublicadas(); track n.id) {
            <article class="gov-card overflow-hidden">
              @if (n.imageUrl) {
                <img [src]="n.imageUrl" alt="" class="w-full h-48 object-cover border-b border-white/10" />
              }
              <div class="p-6">
              <div class="flex items-start justify-between gap-3">
                <h3 class="font-display text-lg text-white">{{ n.title }}</h3>
                @if (auth.canManageNews()) {
                  <div class="flex gap-1 shrink-0">
                    <button (click)="openNews(n)" class="p-1.5 rounded hover:bg-white/10 text-slate-300" title="Editar"><svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
                    <button (click)="removeNews(n)" class="p-1.5 rounded hover:bg-red-500/20 text-red-300" title="Eliminar"><svg width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
                  </div>
                }
              </div>
              <div class="text-[11px] text-slate-500 mt-1">{{ fmtNews(n.createdAt) }} · {{ n.author }}</div>
              <p class="text-sm text-slate-300 leading-relaxed mt-3 whitespace-pre-line line-clamp-3">{{ n.body }}</p>
              <button (click)="newsView.set(n)" class="text-sm text-gold-400 hover:text-gold-300 mt-3 inline-flex items-center gap-1">Ler mais
                <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>
              </button>
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="gov-card p-10 text-center text-slate-500">
          Ainda não há comunicados publicados.
          @if (auth.canManageNews()) { <span class="block mt-1 text-sm">Clica em "+ Nova Notícia" para publicar o primeiro.</span> }
        </div>
      }
    </section>

    <!-- Chief message -->
    <section class="max-w-7xl mx-auto px-4 py-14">
      <div class="gov-card p-8 md:p-10 grid md:grid-cols-[auto,1fr] gap-8 items-start">
        <div class="flex flex-col items-center text-center shrink-0 w-40 mx-auto">
          <div class="w-28 h-28 rounded-full flex items-center justify-center font-display text-3xl text-navy-950 ring-4 ring-gold-500/30"
               style="background:linear-gradient(135deg,#c8952b,#f5d485)">LC</div>
          <div class="mt-3 font-semibold text-white">Beatriz Lobato</div>
          <div class="text-xs text-gold-500">Chefe de Polícia</div>
        </div>
        <div>
          <div class="flex items-center gap-2 mb-3"><app-logo [size]="26" /><span class="gov-label">Mensagem do Chefe de Polícia</span></div>
          <blockquote class="text-slate-200 text-lg leading-relaxed italic">
            "Cidadãos de Vila Aurora, o vosso departamento existe para vos servir e proteger. Comprometemo-nos com a
            transparência, a integridade e a presença nas ruas. Cada agente veste este distintivo com orgulho e responsabilidade.
            Contem connosco — e nós contamos com a vossa colaboração para uma cidade mais segura."
          </blockquote>
          <div class="mt-4 text-sm text-slate-400">— Chefe R. Marvão, Comando do DPVA</div>
        </div>
      </div>
    </section>

    <!-- Quick actions -->
    <section id="denuncia" class="max-w-7xl mx-auto px-4 pb-4">
      <h2 class="font-display text-2xl text-white mb-5">Atalhos Rápidos</h2>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        @for (a of actions; track a.title) {
          <a [routerLink]="a.link" class="gov-card p-5 hover:border-gold-500/40 transition-colors group">
            <div class="w-11 h-11 rounded-lg bg-navy-700 grid place-items-center text-gold-400 mb-3 group-hover:scale-105 transition-transform" [innerHTML]="safeIcon(a.icon)"></div>
            <div class="font-semibold text-white">{{ a.title }}</div>
            <div class="text-sm text-slate-400 mt-1">{{ a.desc }}</div>
          </a>
        }
      </div>
    </section>

    <!-- Divisions -->
    <section class="max-w-7xl mx-auto px-4 py-14">
      <h2 class="font-display text-2xl text-white mb-5">Divisões Operacionais</h2>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        @for (d of divisions; track d.name) {
          <div class="gov-card p-6">
            <div class="w-11 h-11 rounded-lg bg-navy-700 grid place-items-center text-gold-400 mb-3" [innerHTML]="safeIcon(d.icon)"></div>
            <div class="font-display text-lg text-gold-400">{{ d.name }}</div>
            <p class="text-sm text-slate-400 mt-2 leading-relaxed">{{ d.desc }}</p>
          </div>
        }
      </div>
    </section>

    <!-- Modal de leitura da notícia -->
    @if (newsView(); as n) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="newsView.set(null)">
        <div class="gov-card w-full max-w-2xl my-8 overflow-hidden" (click)="$event.stopPropagation()">
          @if (n.imageUrl) { <img [src]="n.imageUrl" alt="" class="w-full max-h-72 object-cover border-b border-white/10" /> }
          <div class="p-6 md:p-8">
            <div class="flex items-start justify-between gap-3">
              <h2 class="font-display text-2xl text-white">{{ n.title }}</h2>
              <button (click)="newsView.set(null)" class="text-slate-400 hover:text-white text-2xl leading-none shrink-0">×</button>
            </div>
            <div class="text-xs text-slate-500 mt-1">{{ fmtNews(n.createdAt) }} · {{ n.author }}</div>
            <p class="text-slate-300 leading-relaxed mt-5 whitespace-pre-line">{{ n.body }}</p>
          </div>
        </div>
      </div>
    }

    <!-- Modal de notícia (criar/editar) -->
    @if (newsDraft(); as d) {
      <div class="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start md:items-center justify-center p-4 overflow-y-auto" (click)="newsDraft.set(null)">
        <div class="gov-card w-full max-w-lg my-8" (click)="$event.stopPropagation()">
          <div class="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <h3 class="font-display text-lg text-white">{{ d.id ? 'Editar Notícia' : 'Nova Notícia' }}</h3>
            <button (click)="newsDraft.set(null)" class="text-slate-400 hover:text-white text-xl leading-none">×</button>
          </div>
          <div class="p-6 space-y-4">
            <div><label class="gov-label">Título</label><input [value]="d.title" (input)="d.title = $any($event.target).value" class="field mt-1" placeholder="Título do comunicado" /></div>
            <div><label class="gov-label">Conteúdo</label><textarea [value]="d.body" (input)="d.body = $any($event.target).value" rows="6" class="field mt-1" placeholder="Escreve a notícia…"></textarea></div>
            <div>
              <label class="gov-label">Imagem (opcional)</label>
              <div class="flex items-center gap-3 mt-1">
                @if (d.imageUrl) { <img [src]="d.imageUrl" alt="" class="w-24 h-16 object-cover rounded-lg border border-white/10" /> }
                <label class="btn-ghost !py-1.5 text-xs cursor-pointer">
                  {{ d.imageUrl ? 'Trocar imagem' : 'Carregar imagem' }}
                  <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" (change)="onNewsImage($event)" />
                </label>
                @if (d.imageUrl) { <button type="button" (click)="clearNewsImage()" class="btn-ghost !py-1.5 text-xs hover:!border-red-500/50 hover:!text-red-300">Remover</button> }
              </div>
            </div>
            @if (newsError()) { <p class="text-sm text-red-300">{{ newsError() }}</p> }
          </div>
          <div class="flex justify-end gap-2 px-6 py-4 border-t border-white/10">
            <button (click)="newsDraft.set(null)" class="btn-ghost">Cancelar</button>
            <button (click)="saveNews()" class="btn-gold">{{ d.id ? 'Guardar' : 'Publicar' }}</button>
          </div>
        </div>
      </div>
    }
  `
})
export class HomeComponent {
  private readonly sanitizer = inject(DomSanitizer);
  readonly data = inject(DataService);
  readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmService);
  readonly alert = this.data.alert;

  // ---- Notícias ----
  readonly newsView = signal<NewsPost | null>(null);
  readonly newsDraft = signal<{ id?: string; title: string; body: string; imageUrl?: string } | null>(null);
  readonly newsError = signal('');
  openNews(n?: NewsPost): void {
    this.newsError.set('');
    this.newsDraft.set(n ? { id: n.id, title: n.title, body: n.body, imageUrl: n.imageUrl } : { title: '', body: '' });
  }
  onNewsImage(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { this.newsError.set('Imagem inválida (.png/.jpg/.webp).'); return; }
    if (file.size > 8 * 1024 * 1024) { this.newsError.set('Imagem demasiado grande (máx. 8 MB).'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 900;
        let { width, height } = img;
        if (width > height && width > max) { height = Math.round((height * max) / width); width = max; }
        else if (height >= width && height > max) { width = Math.round((width * max) / height); height = max; }
        const canvas = document.createElement('canvas');
        canvas.width = width; canvas.height = height;
        canvas.getContext('2d')!.drawImage(img, 0, 0, width, height);
        const d = this.newsDraft();
        if (d) this.newsDraft.set({ ...d, imageUrl: canvas.toDataURL('image/jpeg', 0.82) });
        this.newsError.set('');
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }
  clearNewsImage(): void { const d = this.newsDraft(); if (d) this.newsDraft.set({ ...d, imageUrl: undefined }); }
  saveNews(): void {
    const d = this.newsDraft();
    if (!d) return;
    if (!d.title.trim() || !d.body.trim()) { this.newsError.set('Preenche o título e o conteúdo.'); return; }
    if (d.id) {
      this.data.updateNews(d.id, { title: d.title.trim(), body: d.body.trim(), imageUrl: d.imageUrl });
    } else {
      const me = this.auth.currentUser();
      this.data.addNews({ title: d.title.trim(), body: d.body.trim(), imageUrl: d.imageUrl, author: me ? `${me.rank} ${me.name}` : 'Comando do DPVA' });
    }
    this.newsDraft.set(null);
  }
  async removeNews(n: NewsPost): Promise<void> {
    const ok = await this.confirm.ask({ title: 'Eliminar notícia', message: `Eliminar a notícia "${n.title}"?`, confirmText: 'Eliminar' });
    if (ok) this.data.deleteNews(n.id);
  }
  fmtNews(d: string): string { return new Date(d).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long', year: 'numeric' }); }

  actions = [
    { title: 'Denunciar um Crime', desc: 'Reporta uma ocorrência (Portal do Cidadão).', link: '/cidadao', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg>' },
    { title: 'Ver Efetivo', desc: 'Consulta os agentes ao serviço.', link: '/efetivo', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm14 10v-2a4 4 0 0 0-3-3.87M16 3.13A4 4 0 0 1 16 11"/></svg>' },
    { title: 'Frota do DPVA', desc: 'Viaturas e unidades especiais.', link: '/frota', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 16H9m10 0h2.5a1.5 1.5 0 0 0 1.5-1.5V11l-2.5-4.5H5L2 11v3.5A1.5 1.5 0 0 0 3.5 16H6m10 0a2 2 0 1 1-4 0m4 0a2 2 0 1 0-4 0M6 16a2 2 0 1 1-4 0"/></svg>' },
    { title: 'Recrutamento', desc: 'Candidata-te ao departamento.', link: '/recrutamento', icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm10-3v6m3-3h-6"/></svg>' }
  ];

  // Cada divisão com o seu símbolo: o distintivo da patrulha, a lupa da
  // investigação, o semáforo do trânsito e o escudo da UEP.
  divisions = [
    { name: 'Patrulha', desc: 'Resposta a ocorrências, policiamento de proximidade e presença nas ruas.',
      icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5z"/><path d="m9 12 2 2 4-4"/></svg>' },
    { name: 'Investigação', desc: 'Crime organizado, recolha de prova e resolução de casos complexos.',
      icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>' },
    { name: 'Unidade de Trânsito', desc: 'Fiscalização rodoviária, acidentes e segurança nas vias da cidade.',
      icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><rect x="8" y="2" width="8" height="20" rx="3"/><circle cx="12" cy="7" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="17" r="1.2"/></svg>' },
    { name: 'Tático (UEP)', desc: 'Intervenção de alto risco, reféns e operações especiais.',
      icon: '<svg width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 2 3 6v6c0 5.2 3.8 9.4 9 10 5.2-.6 9-4.8 9-10V6z"/><path d="M12 8v8M8 12h8"/></svg>' }
  ];

  /**
   * Ícone pronto para `[innerHTML]`.
   *
   * Sem isto o Angular sanitiza o SVG e deita-o fora — os cartões ficavam com
   * o quadrado vazio. São ícones escritos aqui no código, não conteúdo vindo
   * de fora. Fica em cache: são sempre os mesmos oito.
   */
  private readonly iconCache = new Map<string, SafeHtml>();
  safeIcon(html: string): SafeHtml {
    let s = this.iconCache.get(html);
    if (!s) { s = this.sanitizer.bypassSecurityTrustHtml(html); this.iconCache.set(html, s); }
    return s;
  }

  updated(): string {
    return new Date(this.alert().updatedAt).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
  }
  private lvl(): AlertLevel { return this.alert().level; }
  dot(): string { return this.lvl() === 'VERDE' ? 'bg-emerald-400' : this.lvl() === 'AMARELO' ? 'bg-amber-400' : 'bg-red-500 animate-pulse'; }
  txt(): string { return this.lvl() === 'VERDE' ? 'text-emerald-400' : this.lvl() === 'AMARELO' ? 'text-amber-400' : 'text-red-400'; }
  alertBox(): string {
    return this.lvl() === 'VERDE' ? 'border-emerald-500/30 bg-emerald-500/5'
      : this.lvl() === 'AMARELO' ? 'border-amber-500/30 bg-amber-500/5'
      : 'border-red-500/40 bg-red-500/5';
  }
}
