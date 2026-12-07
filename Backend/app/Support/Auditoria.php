<?php

namespace App\Support;

use App\Models\AuditLog;
use App\Models\Civilian;
use App\Models\LegalProfessional;
use App\Models\Officer;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Registo de atividade.
 *
 * Cada criação, alteração e eliminação de um registo fica guardada sozinha
 * (ver AppServiceProvider), com o que mudou campo a campo. As ações que não
 * mudam um registo — entrar no portal, falhar a password, abrir um documento,
 * ser barrado — registam-se à mão com `registar()`.
 *
 * Tudo leva o contexto do pedido: quem fez (tipo e id da conta), IP,
 * navegador, método, caminho e um id comum às linhas da mesma ação.
 *
 * Nunca lança exceção: uma falha a registar não pode fazer cair o pedido.
 */
class Auditoria
{
    /** Modelos que não se registam: o próprio registo e ruído técnico. */
    private const IGNORADOS = [
        AuditLog::class,
        \App\Models\Notification::class,
        \App\Models\CivilianValidationCode::class,
    ];

    /** Campos que não interessam ao registo. */
    private const CAMPOS_IGNORADOS = [
        'id', 'created_at', 'updated_at', 'remember_token',
        'discord_notice_id', 'discord_message_id',
    ];

    /** Campos cujo valor nunca se guarda (só se diz que mudou). */
    private const CAMPOS_SECRETOS = ['password', 'code_hash', 'token', 'secret'];

    /** Nome de cada modelo no registo. */
    private const ENTIDADES = [
        'Officer' => 'Agente',
        'Civilian' => 'Civil',
        'Complaint' => 'Queixa',
        'ComplaintMessage' => 'Mensagem de queixa',
        'RecruitmentApplication' => 'Candidatura',
        'RecruitmentApplicationEvent' => 'Passo de candidatura',
        'RecruitmentApplicationMessage' => 'Mensagem de candidatura',
        'ImpoundedVehicle' => 'Apreensão',
        'CivilianVehicle' => 'Viatura de civil',
        'Appointment' => 'Marcação',
        'AppointmentMessage' => 'Mensagem de marcação',
        'LegalProfessional' => 'Profissional do foro',
        'LegalRequest' => 'Pedido jurídico',
        'LegalRequestMessage' => 'Mensagem de pedido jurídico',
        'AgentAsset' => 'Equipamento',
        'TrainingEvent' => 'Evento do calendário',
        'TrainingReport' => 'Relatório FTO',
        'MopSection' => 'Secção do MOP',
        'UniformEntry' => 'Fardamento',
        'CommCode' => 'Código de comunicação',
        'AbsenceRequest' => 'Ausência',
        'Bodycam' => 'Bodycam',
        'Certificate' => 'Certificado',
        'ExamRequest' => 'Exame',
        'CoercionMeasure' => 'Medida de coação',
        'CoercionCheckin' => 'Apresentação (coação)',
        'CivilianMeeting' => 'Reunião com civil',
        'CivilianMeetingMessage' => 'Mensagem de reunião',
        'EventRequest' => 'Pedido de evento',
        'EventRequestMessage' => 'Mensagem de pedido de evento',
        'Warrant' => 'Mandado',
        'WarrantMessage' => 'Mensagem de mandado',
        'PromotionProposal' => 'Proposta de promoção',
        'PromotionVote' => 'Voto de promoção',
        'PromotionComment' => 'Comentário de promoção',
        'PasswordResetRequest' => 'Pedido de reposição de password',
        'PatrolReport' => 'Relatório de patrulha',
        'News' => 'Notícia',
        'AlertState' => 'Nível de alerta',
        'Unit' => 'Unidade',
        'Vehicle' => 'Viatura da frota',
        'PenalArticle' => 'Artigo penal',
        'Setting' => 'Definição',
    ];

    /** Nome legível de cada campo (o resto mostra-se com o nome técnico). */
    private const CAMPOS = [
        'name' => 'Nome', 'full_name' => 'Nome completo', 'rank' => 'Patente', 'badge' => 'Indicativo',
        'division' => 'Divisão', 'units' => 'Unidades', 'unit_roles' => 'Cargos nas unidades', 'status' => 'Estado',
        'photo' => 'Cor do avatar', 'photo_url' => 'Fotografia', 'bio' => 'Biografia', 'joined' => 'Data de admissão',
        'role' => 'Perfil', 'username' => 'Utilizador', 'uid' => 'UID', 'email' => 'Email', 'password' => 'Password',
        'is_fto' => 'FTO', 'is_pr' => 'Relações Públicas', 'is_provisional' => 'Provisório',
        'must_change_password' => 'Obrigado a mudar a password', 'discord_id' => 'Discord',
        'nss' => 'NSS', 'birth_date' => 'Data de nascimento', 'phone' => 'Telefone', 'age' => 'Idade',
        'civilian_id' => 'Civil (id)', 'civilian_name' => 'Civil', 'officer_id' => 'Agente (id)', 'officer_name' => 'Agente',
        'officer' => 'Agente', 'reference' => 'Referência', 'subject' => 'Assunto', 'category' => 'Categoria',
        'description' => 'Descrição', 'response' => 'Resposta', 'responded_by' => 'Respondido por',
        'body' => 'Mensagem', 'sender' => 'Remetente', 'sender_name' => 'Enviado por', 'image_url' => 'Imagem',
        'note' => 'Nota', 'notes' => 'Notas', 'reason' => 'Motivo', 'title' => 'Título', 'kind' => 'Tipo', 'type' => 'Tipo',
        'make' => 'Marca', 'model' => 'Modelo', 'plate' => 'Matrícula', 'color' => 'Cor', 'seats' => 'Lugares',
        'impounded_at' => 'Apreendida em', 'release_at' => 'Libertação', 'owner_name' => 'Dono', 'owner_nss' => 'NSS do dono',
        'owner_id' => 'Dono (id)', 'scheduled_at' => 'Marcado para', 'counter_at' => 'Contraproposta para',
        'counter_note' => 'Nota da contraproposta', 'location' => 'Local', 'starts_at' => 'Início', 'ends_at' => 'Fim',
        'start_date' => 'Início', 'end_date' => 'Fim', 'date' => 'Data', 'frequency' => 'Periodicidade',
        'process' => 'Processo', 'created_by' => 'Criado por', 'closed_by' => 'Fechado por', 'reviewed_by' => 'Revisto por',
        'review_note' => 'Nota da revisão', 'decision_note' => 'Nota da decisão', 'decided_by' => 'Decidido por',
        'participants' => 'Participantes', 'attendees' => 'Presentes', 'attendance' => 'Presenças',
        'legal_participants' => 'Participantes do foro', 'proposed_by' => 'Proposto por', 'proposed_rank' => 'Patente proposta',
        'current_rank' => 'Patente atual', 'vote' => 'Voto', 'level' => 'Nível', 'message' => 'Mensagem',
        'updated_by' => 'Atualizado por', 'result' => 'Resultado', 'result_note' => 'Nota do resultado',
        'examiner' => 'Examinador', 'recommendation' => 'Recomendação', 'scores' => 'Avaliação', 'patrol' => 'Patrulha',
        'summary' => 'Resumo', 'strengths' => 'Pontos fortes', 'improvements' => 'A melhorar', 'trainee_name' => 'Provisório',
        'fto_name' => 'FTO', 'archived_at' => 'Arquivado em', 'reverted_at' => 'Anulado em',
        'subject_name' => 'Visado', 'subject_nss' => 'NSS do visado', 'signed_by' => 'Assinado por',
        'motivations' => 'Motivações', 'experience' => 'Experiência', 'education' => 'Habilitações', 'discord' => 'Discord',
        'psych_file' => 'Exame psicotécnico', 'docs_file' => 'Documentos', 'documents' => 'Documentos anexos',
        'presentation' => 'Apresentação pessoal', 'objectives' => 'Objetivos profissionais', 'file_url' => 'Ficheiro', 'file_name' => 'Nome do ficheiro',
        'serial' => 'N.º de série', 'weapon_class' => 'Classe da arma', 'gear_type' => 'Tipo de equipamento',
        'min_rank' => 'Patente mínima', 'value' => 'Valor', 'key' => 'Chave', 'label' => 'Etiqueta', 'position' => 'Posição',
        'article_no' => 'Artigo n.º', 'fine' => 'Multa', 'jail' => 'Prisão', 'severity' => 'Gravidade',
        'bar_number' => 'N.º de cédula', 'handled_by' => 'Tratado por', 'type_needed' => 'Tipo pedido',
        'expected_people' => 'Pessoas esperadas', 'contact' => 'Contacto', 'preferred_at' => 'Data preferida',
        'confirmed_at' => 'Confirmado em', 'completed_at' => 'Concluído em', 'completed_by' => 'Concluído por',
        'code_attempts' => 'Tentativas de código', 'code_expires_at' => 'Código expira em', 'code_issued_by' => 'Código emitido por',
        'code_used_at' => 'Código usado em', 'registered_by' => 'Registado por', 'occurred_at' => 'Ocorreu em',
        'report_ref' => 'Relatório', 'hidden' => 'Oculto', 'url' => 'Ligação', 'link' => 'Ligação',
        'actor' => 'Autor', 'author' => 'Autor', 'action' => 'Ação', 'entity' => 'Registo', 'detail' => 'Detalhe',
        'issued_by' => 'Emitido por', 'issued_at' => 'Emitido em', 'expires_at' => 'Expira em', 'scope' => 'Âmbito',
        'operation' => 'Operação', 'crew' => 'Tripulação', 'zone' => 'Zona', 'unit' => 'Unidade', 'vehicles' => 'Viaturas',
        'evidence' => 'Provas', 'articles' => 'Artigos', 'items' => 'Itens', 'needs' => 'Necessidades', 'plan' => 'Plano',
        'details' => 'Detalhes', 'proposal_note' => 'Nota da proposta', 'proposed_at' => 'Proposto em',
        'counter_by' => 'Contraproposta de', 'entry_at' => 'Entrada', 'exit_at' => 'Saída', 'day' => 'Dia',
        'mime' => 'Tipo de ficheiro', 'file_size' => 'Tamanho do ficheiro', 'photos' => 'Fotografias',
        'has_incident' => 'Houve incidente', 'incident_note' => 'Nota do incidente', 'patrol_type' => 'Tipo de patrulha',
        'top_speed' => 'Velocidade máxima', 'purchase_date' => 'Data de compra', 'buyer' => 'Comprador',
        'no_plate' => 'Sem matrícula', 'meaning' => 'Significado', 'code' => 'Código', 'accent' => 'Destaque',
        'read_at' => 'Lida em', 'submitted_by' => 'Submetido por', 'accompanied_by' => 'Acompanhado por',
        'private_lawyer_name' => 'Advogado privado', 'detainee_name' => 'Detido', 'detainee_nss' => 'NSS do detido',
        'record_kind' => 'Tipo de registo', 'record_ref' => 'Referência do registo', 'supervision_on_duty' => 'Supervisão de serviço',
        'targets' => 'Destinatários', 'origin' => 'Origem', 'lat' => 'Latitude', 'lng' => 'Longitude',
        // Ligações a outros registos
        'complaint_id' => 'Queixa (id)', 'recruitment_application_id' => 'Candidatura (id)', 'appointment_id' => 'Marcação (id)',
        'legal_request_id' => 'Pedido jurídico (id)', 'civilian_meeting_id' => 'Reunião (id)', 'event_request_id' => 'Pedido de evento (id)',
        'warrant_id' => 'Mandado (id)', 'measure_id' => 'Medida de coação (id)', 'proposal_id' => 'Proposta (id)',
        'impound_id' => 'Apreensão (id)', 'vehicle_id' => 'Viatura (id)', 'training_event_id' => 'Evento (id)',
        'trainee_id' => 'Provisório (id)', 'fto_id' => 'FTO (id)', 'private_lawyer_id' => 'Advogado (id)', 'detainee_id' => 'Detido (id)',
    ];

    private static ?string $pedido = null;

    // ------------------------------------------------------------------
    //  Registo manual
    // ------------------------------------------------------------------

    /**
     * Regista uma ação.
     *
     * @param  array{entity_id?: string|int|null, entity_label?: string|null, changes?: array|null,
     *               actor?: string, actor_type?: string, actor_id?: int|null}  $extra
     */
    public static function registar(string $acao, string $entidade, ?string $detalhe = null, array $extra = []): void
    {
        if (! self::ativo()) {
            return;
        }

        try {
            AuditLog::create(array_merge([
                'action' => mb_substr($acao, 0, 255),
                'entity' => mb_substr($entidade, 0, 255),
                'detail' => $detalhe,
            ], array_filter($extra, fn ($v) => $v !== null)));
        } catch (\Throwable $e) {
            report($e);
        }
    }

    /** Contexto do pedido e de quem o fez — preenche cada linha nova. */
    public static function contexto(): array
    {
        $ctx = self::ator();

        if (! app()->runningInConsole() || app()->runningUnitTests()) {
            $req = request();
            $ctx += [
                'ip' => $req->ip(),
                'user_agent' => mb_substr((string) $req->userAgent(), 0, 255) ?: null,
                'method' => $req->method(),
                'path' => mb_substr('/'.ltrim($req->path(), '/'), 0, 255),
            ];
        }

        return $ctx + ['request_id' => self::pedido()];
    }

    /** Id comum a todas as linhas do mesmo pedido. */
    public static function pedido(): string
    {
        return self::$pedido ??= (string) Str::uuid();
    }

    /** Quem está a fazer o pedido. */
    public static function ator(): array
    {
        if (app()->runningInConsole() && ! app()->runningUnitTests()) {
            return ['actor' => 'Sistema', 'actor_type' => 'sistema', 'actor_id' => null];
        }

        try {
            $user = auth('sanctum')->user();
        } catch (\Throwable) {
            $user = null;
        }

        return match (true) {
            $user instanceof Officer => ['actor' => trim($user->rank.' '.$user->name), 'actor_type' => 'agente', 'actor_id' => $user->id],
            $user instanceof Civilian => ['actor' => $user->full_name, 'actor_type' => 'civil', 'actor_id' => $user->id],
            $user instanceof LegalProfessional => ['actor' => trim($user->type.' '.$user->full_name), 'actor_type' => 'foro', 'actor_id' => $user->id],
            default => ['actor' => 'Visitante', 'actor_type' => 'visitante', 'actor_id' => null],
        };
    }

    // ------------------------------------------------------------------
    //  Registo automático dos modelos
    // ------------------------------------------------------------------

    public static function modeloCriado(Model $m): void
    {
        self::modelo('Criou', $m, self::instantaneo($m, false));
    }

    public static function modeloAtualizado(Model $m): void
    {
        $alteracoes = [];
        foreach (array_keys($m->getChanges()) as $campo) {
            if (in_array($campo, self::CAMPOS_IGNORADOS, true)) {
                continue;
            }
            $alteracoes[$campo] = [
                'de' => self::valor($m, $campo, $m->getRawOriginal($campo)),
                'para' => self::valor($m, $campo, $m->getAttributes()[$campo] ?? null),
            ];
        }
        if ($alteracoes) {
            self::modelo('Atualizou', $m, $alteracoes);
        }
    }

    public static function modeloEliminado(Model $m): void
    {
        self::modelo('Eliminou', $m, self::instantaneo($m, true));
    }

    private static function modelo(string $acao, Model $m, array $alteracoes): void
    {
        if (! self::audita($m)) {
            return;
        }

        $entidade = self::ENTIDADES[class_basename($m)] ?? Str::headline(class_basename($m));
        $rotulo = self::rotulo($m);

        self::registar($acao, $entidade, self::resumo($alteracoes), [
            'entity_id' => (string) $m->getKey(),
            'entity_label' => $rotulo,
            'changes' => $alteracoes ?: null,
        ]);
    }

    public static function audita(Model $m): bool
    {
        return self::ativo()
            && str_starts_with($m::class, 'App\\Models\\')
            && ! in_array($m::class, self::IGNORADOS, true);
    }

    private static function ativo(): bool
    {
        return ! app()->runningInConsole() || app()->runningUnitTests() || config('auditoria.consola');
    }

    /** Todos os campos com valor (criação: de → nada; eliminação: valor → nada). */
    private static function instantaneo(Model $m, bool $eliminado): array
    {
        $out = [];
        foreach ($m->getAttributes() as $campo => $raw) {
            if (in_array($campo, self::CAMPOS_IGNORADOS, true) || $raw === null || $raw === '' || $raw === '[]') {
                continue;
            }
            $v = self::valor($m, $campo, $raw);
            $out[$campo] = $eliminado ? ['de' => $v, 'para' => null] : ['de' => null, 'para' => $v];
        }

        return $out;
    }

    /** Como se mostra um valor: sem segredos, sem ficheiros embutidos, curto. */
    private static function valor(Model $m, string $campo, mixed $raw): mixed
    {
        if ($raw === null || $raw === '') {
            return null;
        }
        if (self::secreto($m, $campo)) {
            return '[oculto]';
        }
        if (is_bool($raw)) {
            return $raw ? 'Sim' : 'Não';
        }
        if ($raw instanceof \DateTimeInterface) {
            return Carbon::instance($raw)->format('Y-m-d H:i');
        }
        if (is_array($raw)) {
            $raw = json_encode($raw, JSON_UNESCAPED_UNICODE);
        }
        $s = (string) $raw;

        // Ficheiros embutidos (base64): só o tamanho.
        if (str_starts_with($s, 'data:') || (strlen($s) > 2000 && preg_match('/^[A-Za-z0-9+\/=\s]+$/', substr($s, 0, 200)))) {
            return '[ficheiro · '.max(1, (int) round(strlen($s) * 0.75 / 1024)).' KB]';
        }
        // Booleanos guardados como 0/1.
        if (in_array($m->getCasts()[$campo] ?? null, ['bool', 'boolean'], true)) {
            return $s === '1' || $s === 'true' ? 'Sim' : 'Não';
        }

        return mb_strlen($s) > 1000 ? mb_substr($s, 0, 1000).'… ('.mb_strlen($s).' caracteres)' : $s;
    }

    private static function secreto(Model $m, string $campo): bool
    {
        foreach (self::CAMPOS_SECRETOS as $s) {
            if ($campo === $s || str_ends_with($campo, '_'.$s)) {
                return true;
            }
        }

        return in_array($campo, $m->getHidden(), true) && ! in_array($campo, ['psych_file', 'docs_file', 'documents'], true);
    }

    /** Como se identifica o registo afetado (ex.: "Q-2026-0012", "Ana Lopes"). */
    private static function rotulo(Model $m): ?string
    {
        if (method_exists($m, 'rotuloAuditoria')) {
            return $m->rotuloAuditoria();
        }
        foreach (['reference', 'full_name', 'name', 'title', 'subject', 'plate', 'subject_name', 'label', 'key',
            'article_no', 'trainee_name', 'civilian_name', 'detainee_name', 'file_name', 'status'] as $campo) {
            $v = $m->getAttributes()[$campo] ?? null;
            if (is_scalar($v) && $v !== '') {
                $rotulo = (string) $v;
                if ($campo === 'name' && ($m->getAttributes()['rank'] ?? null)) {
                    $rotulo = $m->getAttributes()['rank'].' '.$rotulo;
                }

                return mb_substr($rotulo, 0, 200);
            }
        }
        // Mensagens: um excerto do texto.
        $corpo = $m->getAttributes()['body'] ?? null;

        return is_string($corpo) && $corpo !== '' ? mb_substr($corpo, 0, 80) : null;
    }

    /** Resumo legível: "Estado: Pendente → Resolvida; Resposta: …". */
    private static function resumo(array $alteracoes): ?string
    {
        if (! $alteracoes) {
            return null;
        }
        $partes = [];
        foreach ($alteracoes as $campo => ['de' => $de, 'para' => $para]) {
            $nome = self::CAMPOS[$campo] ?? Str::headline($campo);
            $curto = fn ($v) => $v === null ? '—' : Str::limit((string) $v, 60);
            $partes[] = match (true) {
                $de === null => "{$nome}: {$curto($para)}",
                $para === null => "{$nome}: {$curto($de)}",
                default => "{$nome}: {$curto($de)} → {$curto($para)}",
            };
        }

        return Str::limit(implode('; ', $partes), 2000);
    }

    /** Nomes legíveis dos campos (o frontend usa-os no detalhe). */
    public static function nomesDosCampos(): array
    {
        return self::CAMPOS;
    }
}
