import { Component, signal, inject, computed } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { RECRUITMENT_DOC_LABELS, RecruitmentDocKind } from '../../core/models/models';

type Anexo = { name: string; data: string };

@Component({
  selector: 'app-recruitment',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet],
  template: `
    <section class="relative border-b border-white/10">
      <div class="absolute inset-0" style="background:radial-gradient(800px 300px at 30% -10%, #1c316055, transparent), #0a1122"></div>
      <div class="relative max-w-7xl mx-auto px-4 py-14">
        <span class="gov-label">Carreira</span>
        <h1 class="font-display text-3xl md:text-4xl text-white mt-1">Recrutamento & Candidaturas</h1>
        <p class="text-slate-400 mt-2 max-w-2xl">O DPVA procura homens e mulheres com sentido de dever, integridade e vontade de servir Vila Aurora.</p>
      </div>
    </section>

    <section class="max-w-7xl mx-auto px-4 py-12 grid lg:grid-cols-[1.2fr,1fr] gap-8">
      <div>
        <h2 class="font-display text-2xl text-white mb-5">Processo de Candidatura</h2>
        <ol class="space-y-4">
          @for (s of steps; track s.n) {
            <li class="gov-card p-5 flex gap-4">
              <div class="w-10 h-10 rounded-lg bg-gold-500 text-navy-950 font-display font-bold grid place-items-center shrink-0">{{ s.n }}</div>
              <div><div class="font-semibold text-white">{{ s.title }}</div><p class="text-sm text-slate-400 mt-1">{{ s.desc }}</p></div>
            </li>
          }
        </ol>

        <h2 class="font-display text-2xl text-white mt-10 mb-5">Requisitos</h2>
        <div class="gov-card p-6 grid sm:grid-cols-2 gap-3">
          @for (r of requirements; track r) {
            <div class="flex items-start gap-2 text-sm text-slate-300">
              <svg class="text-emerald-400 mt-0.5 shrink-0" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>
              {{ r }}
            </div>
          }
        </div>
      </div>

      <!-- Formulário de candidatura -->
      <div>
        <div class="gov-card p-6 sticky top-24">
          <h3 class="font-display text-xl text-white mb-4">Formulário de Candidatura</h3>

          @if (!data.recruitmentOpen()) {
            <div class="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-200">
              As candidaturas encontram-se <strong>fechadas</strong> de momento. Fica atento aos comunicados do Departamento.
            </div>
          } @else if (submitted()) {
            <div class="text-center py-8">
              <div class="w-14 h-14 rounded-full bg-emerald-500/15 text-emerald-400 grid place-items-center mx-auto mb-3">
                <svg width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>
              </div>
              <div class="font-semibold text-white">Candidatura submetida!</div>
              <p class="text-sm text-slate-400 mt-1">Podes acompanhar o resultado na tua conta (Portal do Cidadão).</p>
              <a routerLink="/cidadao" class="btn-ghost mt-4">Ir para a minha conta</a>
            </div>
          } @else {
            <!-- Passos do formulário: cada categoria no seu ecrã -->
            <ol class="grid grid-cols-4 gap-1.5 mb-5">
              @for (p of passos; track p.n) {
                <li class="min-w-0">
                  <button type="button" (click)="irPara(p.n)" [disabled]="p.n > passo()"
                          class="w-full text-left disabled:cursor-default group">
                    <div class="h-1 rounded-full transition-colors"
                         [class]="p.n <= passo() ? 'bg-gold-500' : 'bg-white/10'"></div>
                    <div class="text-[11px] mt-1.5 leading-tight truncate"
                         [class]="p.n === passo() ? 'text-gold-400 font-semibold' : (p.n < passo() ? 'text-slate-300 group-hover:text-gold-400' : 'text-slate-500')">
<span class="hidden sm:inline">{{ p.n }}. </span>{{ p.titulo }}
                    </div>
                  </button>
                </li>
              }
            </ol>

            <form (submit)="submit($event)" class="space-y-3">
              @switch (passo()) {
                @case (1) {
                  <h4 class="font-semibold text-white">Dados pessoais</h4>
                  <div><label class="gov-label">Nome Completo *</label><input [value]="fullName()" (input)="fullName.set($any($event.target).value)" class="field mt-1" /></div>
                  <div class="grid grid-cols-2 gap-3">
                    <div><label class="gov-label">NSS *</label><input [value]="nss()" (input)="nss.set($any($event.target).value)" class="field mt-1" placeholder="Ex: 10023456" /></div>
                    <div><label class="gov-label">Idade *</label><input type="number" min="18" [value]="age() ?? ''" (input)="age.set(+$any($event.target).value || null)" class="field mt-1" /></div>
                  </div>
                  <div class="grid sm:grid-cols-2 gap-3">
                    <div><label class="gov-label">Contacto telefónico *</label><input type="tel" [value]="phone()" (input)="phone.set($any($event.target).value)" class="field mt-1" placeholder="Ex: 912 345 678" /></div>
                    <div><label class="gov-label">Discord *</label><input [value]="discord()" (input)="discord.set($any($event.target).value)" class="field mt-1" placeholder="nome#0000" /></div>
                  </div>
                  <div><label class="gov-label">Nível Habilitacional *</label><input [value]="education()" (input)="education.set($any($event.target).value)" class="field mt-1" placeholder="Ex: 12.º ano / Licenciatura" /></div>
                }

                @case (2) {
                  <h4 class="font-semibold text-white">Informações da candidatura</h4>
                  <div>
                    <label class="gov-label">Apresentação pessoal *</label>
                    <p class="text-[11px] text-slate-400 mt-0.5">Faça uma breve apresentação sobre si, o seu percurso de vida e as suas experiências anteriores.</p>
                    <textarea rows="4" [value]="presentation()" (input)="presentation.set($any($event.target).value)" class="field mt-1"></textarea>
                  </div>
                  <div>
                    <label class="gov-label">Motivação *</label>
                    <p class="text-[11px] text-slate-400 mt-0.5">Quais são as suas motivações para ingressar no Departamento de Polícia?</p>
                    <textarea rows="3" [value]="motivations()" (input)="motivations.set($any($event.target).value)" class="field mt-1"></textarea>
                  </div>
                  <div>
                    <label class="gov-label">Objetivos profissionais *</label>
                    <p class="text-[11px] text-slate-400 mt-0.5">Quais são as suas expectativas e objetivos caso venha a integrar o Departamento de Polícia?</p>
                    <textarea rows="3" [value]="objectives()" (input)="objectives.set($any($event.target).value)" class="field mt-1"></textarea>
                  </div>
                  <div>
                    <label class="gov-label">Informações complementares (opcional)</label>
                    <p class="text-[11px] text-slate-400 mt-0.5">Pretende acrescentar alguma informação que considere relevante para a análise da sua candidatura?</p>
                    <textarea rows="2" [value]="other()" (input)="other.set($any($event.target).value)" class="field mt-1"></textarea>
                  </div>
                }

                @case (3) {
                  <h4 class="font-semibold text-white">Documentação obrigatória</h4>
                  @for (k of docsObrigatorios; track k) {
                    <ng-container *ngTemplateOutlet="anexo; context: { $implicit: k, obrigatorio: true }" />
                  }
                  <h4 class="font-semibold text-white pt-3">Documentação opcional</h4>
                  <p class="text-[11px] text-slate-400 -mt-1">A apresentação da documentação opcional não é obrigatória e a sua ausência não constitui motivo de exclusão da candidatura.</p>
                  @for (k of docsOpcionais; track k) {
                    <ng-container *ngTemplateOutlet="anexo; context: { $implicit: k, obrigatorio: false }" />
                  }
                  <p class="text-[11px] text-slate-500">PDF ou imagem, até 5 MB por ficheiro.</p>
                }

                @case (4) {
                  <h4 class="font-semibold text-white">Disposições finais</h4>
                  <ol class="list-decimal pl-5 space-y-1.5 text-sm text-slate-300">
                    <li>Todas as candidaturas serão analisadas pela direção do departamento.</li>
                    <li>Os candidatos selecionados serão posteriormente contactados para agendamento de entrevista.</li>
                    <li>A submissão de uma candidatura não garante a admissão no departamento.</li>
                    <li>O preenchimento do formulário deverá ser realizado com seriedade, rigor e honestidade.</li>
                  </ol>

                  <div class="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-xs text-slate-400 space-y-1">
                    <div><span class="text-slate-500">Candidato: </span><span class="text-slate-200">{{ fullName() }}</span> · NSS {{ nss() }} · {{ age() }} anos</div>
                    <div><span class="text-slate-500">Contactos: </span>{{ phone() }} · {{ discord() }}</div>
                    <div><span class="text-slate-500">Documentos anexados: </span>{{ totalDocs() }}</div>
                  </div>

                  <label class="flex items-start gap-2 text-xs text-slate-300 cursor-pointer pt-1">
                    <input type="checkbox" [checked]="truth()" (change)="truth.set($any($event.target).checked)" class="accent-gold-500 w-4 h-4 mt-0.5" />
                    <span>Declaro que li as disposições finais, que toda a informação prestada é verdadeira e que assumo responsabilidade pela sua veracidade.</span>
                  </label>
                }
              }

              @if (error()) { <p class="text-sm text-red-300">{{ error() }}</p> }

              <div class="flex gap-2 pt-2">
                @if (passo() > 1) {
                  <button type="button" (click)="anterior()" class="btn-ghost">Anterior</button>
                }
                @if (passo() < passos.length) {
                  <button type="button" (click)="seguinte()" class="btn-gold flex-1 justify-center">Seguinte</button>
                } @else {
                  <button type="submit" class="btn-gold flex-1 justify-center">Submeter Candidatura</button>
                }
              </div>
            </form>
          }

          <!-- Um tipo de documento: escolher ficheiros e ver os já anexados -->
          <ng-template #anexo let-k let-obrigatorio="obrigatorio">
            <div class="rounded-lg border border-white/10 p-3">
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm text-slate-200">{{ docLabel(k) }}@if (obrigatorio) {<span class="text-gold-400"> *</span>}</span>
                <label class="btn-ghost !py-1 !px-2.5 text-[11px] cursor-pointer shrink-0">
                  Anexar
                  <input type="file" multiple accept=".pdf,image/*" (change)="onFile($event, k)" class="hidden" />
                </label>
              </div>
              @for (f of anexosDe(k); track $index) {
                <div class="flex items-center justify-between gap-2 mt-1.5 text-[11px]">
                  <span class="text-emerald-300 truncate">✓ {{ f.name }}</span>
                  <button type="button" (click)="removerDoc(k, $index)" class="text-slate-500 hover:text-red-300 shrink-0">Remover</button>
                </div>
              }
            </div>
          </ng-template>
        </div>
      </div>
    </section>
  `
})
export class RecruitmentComponent {
  readonly data = inject(DataService);
  readonly auth = inject(AuthService);

  readonly submitted = signal(false);
  readonly error = signal('');

  readonly fullName = signal('');
  readonly nss = signal('');
  readonly age = signal<number | null>(null);
  readonly phone = signal('');
  readonly discord = signal('');
  readonly education = signal('');
  readonly presentation = signal('');
  readonly motivations = signal('');
  readonly objectives = signal('');
  readonly other = signal('');
  readonly truth = signal(false);

  /** O formulário vai por categorias, um passo de cada vez. */
  readonly passos = [
    { n: 1, titulo: 'Dados' },
    { n: 2, titulo: 'Candidatura' },
    { n: 3, titulo: 'Documentos' },
    { n: 4, titulo: 'Finalizar' },
  ];
  readonly passo = signal(1);

  readonly docsObrigatorios: RecruitmentDocKind[] = ['identificacao', 'carta'];
  readonly docsOpcionais: RecruitmentDocKind[] = ['cv', 'formacao', 'habilitacoes', 'outros'];
  /** Ficheiros anexados, por tipo de documento (cada tipo pode ter vários, ex.: frente e verso). */
  readonly docs = signal<Partial<Record<RecruitmentDocKind, Anexo[]>>>({});
  readonly totalDocs = computed(() => Object.values(this.docs()).reduce((n, l) => n + (l?.length ?? 0), 0));

  steps = [
    { n: 1, title: 'Candidatura Online', desc: 'Preenche o formulário e anexa os documentos pedidos.' },
    { n: 2, title: 'Entrevista com o Comando', desc: 'Avaliação de perfil, motivação e conhecimento das regras.' },
    { n: 3, title: 'Academia', desc: 'Formação em legislação, procedimentos, condução e uso da força.' },
    { n: 4, title: 'Período Experimental', desc: 'Serviço supervisionado como recruta até avaliação final.' }
  ];
  requirements = [
    'Idade mínima de 18 anos', 'Discord ativo', 'Documento de identificação e carta de condução',
    'Registo de cidadão (NSS)', 'Disponibilidade e assiduidade', 'Espírito de equipa e maturidade'
  ];

  docLabel(k: RecruitmentDocKind): string {
    return RECRUITMENT_DOC_LABELS[k];
  }

  anexosDe(k: RecruitmentDocKind): Anexo[] {
    return this.docs()[k] ?? [];
  }

  onFile(event: Event, kind: RecruitmentDocKind): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = ''; // deixa voltar a escolher o mesmo ficheiro depois de o remover
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) { this.error.set('"' + file.name + '" é demasiado grande (máx. 5 MB).'); continue; }
      if (this.totalDocs() >= 20) { this.error.set('Máximo de 20 documentos por candidatura.'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        this.docs.update((d) => ({ ...d, [kind]: [...(d[kind] ?? []), { name: file.name, data: reader.result as string }] }));
        this.error.set('');
      };
      reader.readAsDataURL(file);
    }
  }

  removerDoc(kind: RecruitmentDocKind, i: number): void {
    this.docs.update((d) => ({ ...d, [kind]: (d[kind] ?? []).filter((_, j) => j !== i) }));
  }

  /** O que falta no passo, ou '' se está tudo. */
  private faltaNoPasso(n: number): string {
    switch (n) {
      case 1:
        if (!this.fullName().trim() || !this.nss().trim() || !this.age() || !this.phone().trim()
          || !this.discord().trim() || !this.education().trim()) return 'Preenche todos os dados pessoais.';
        if (this.age()! < 18) return 'A idade mínima é de 18 anos.';
        return '';
      case 2:
        if (!this.presentation().trim() || !this.motivations().trim() || !this.objectives().trim())
          return 'Responde à apresentação pessoal, à motivação e aos objetivos profissionais.';
        return '';
      case 3: {
        const falta = this.docsObrigatorios.filter((k) => !this.docs()[k]?.length);
        return falta.length ? 'Falta anexar: ' + falta.map((k) => this.docLabel(k)).join(' e ') + '.' : '';
      }
      default:
        return this.truth() ? '' : 'Tens de confirmar que a informação é verdadeira.';
    }
  }

  seguinte(): void {
    const falta = this.faltaNoPasso(this.passo());
    if (falta) { this.error.set(falta); return; }
    this.error.set('');
    this.passo.update((p) => Math.min(p + 1, this.passos.length));
  }

  anterior(): void {
    this.error.set('');
    this.passo.update((p) => Math.max(p - 1, 1));
  }

  /** Só se volta atrás pela barra — para a frente é pelo "Seguinte", que valida. */
  irPara(n: number): void {
    if (n < this.passo()) { this.error.set(''); this.passo.set(n); }
  }

  submit(e: Event): void {
    e.preventDefault();
    for (const n of [1, 2, 3, 4]) {
      const falta = this.faltaNoPasso(n);
      if (falta) { this.error.set(falta); if (n < 4) this.passo.set(n); return; }
    }

    const documents = (Object.entries(this.docs()) as [RecruitmentDocKind, Anexo[]][])
      .flatMap(([kind, l]) => l.map((f) => ({ kind, name: f.name, data: f.data })))
      .map((d, index) => ({ ...d, index }));

    const civ = this.auth.civilianUser(); // opcional — associa se tiver conta
    this.data.addApplication({
      civilianId: civ?.id, civilianName: civ?.fullName ?? this.fullName().trim(),
      fullName: this.fullName().trim(), nss: this.nss().trim(), age: this.age()!, phone: this.phone().trim(),
      discord: this.discord().trim(), education: this.education().trim(),
      presentation: this.presentation().trim(), motivations: this.motivations().trim(),
      objectives: this.objectives().trim(), experience: '', other: this.other().trim() || undefined,
      documents
    });
    this.submitted.set(true);
  }
}
