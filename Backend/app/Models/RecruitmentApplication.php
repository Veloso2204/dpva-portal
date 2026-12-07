<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Candidatura ao departamento.
 *
 * O percurso é o de um concurso: entra como nova, passa a análise, daí a
 * entrevista e só depois a recrutamento ou a exame. Cada passagem fica
 * registada — é o que permite ver, mais tarde, por onde a candidatura andou.
 */
class RecruitmentApplication extends Model
{
    use AvisaAlteracoes;

    public const NOVA = 'Nova';

    public const ANALISE = 'Em Análise';

    public const ENTREVISTA = 'Entrevista';

    public const RECRUTAMENTO = 'Recrutamento';

    public const EXAME = 'Exame';

    public const APROVADA = 'Aprovada';

    public const RECUSADA = 'Recusada';

    public const REPROVADA = 'Reprovada';

    /**
     * Para onde cada estado pode seguir.
     *
     * A ordem importa: não se aprova quem nunca foi a entrevista, e uma
     * candidatura fechada não volta atrás.
     */
    public const SEGUINTES = [
        self::NOVA => [self::ANALISE, self::RECUSADA],
        self::ANALISE => [self::ENTREVISTA, self::RECUSADA],
        self::ENTREVISTA => [self::RECRUTAMENTO, self::EXAME, self::REPROVADA],
        self::RECRUTAMENTO => [self::APROVADA, self::REPROVADA],
        self::EXAME => [self::APROVADA, self::REPROVADA],
        self::APROVADA => [],
        self::RECUSADA => [],
        self::REPROVADA => [],
    ];

    /** Tipos de documento que se podem anexar à candidatura, pela ordem do formulário. */
    public const DOCUMENTOS = [
        'identificacao' => 'Documento de Identificação',
        'carta' => 'Carta de Condução',
        'cv' => 'Curriculum Vitae (CV)',
        'formacao' => 'Certificados de Formação Profissional',
        'habilitacoes' => 'Certificados de Habilitações Académicas',
        'outros' => 'Outros documentos',
    ];

    /** Sem estes a candidatura não entra. */
    public const DOCUMENTOS_OBRIGATORIOS = ['identificacao', 'carta'];

    /** Estados que obrigam a explicar a decisão ao candidato. */
    public const COM_MOTIVO = [self::RECUSADA, self::REPROVADA];

    protected $fillable = [
        'civilian_id', 'civilian_name', 'officer_id', 'full_name', 'nss', 'age', 'phone', 'discord', 'education',
        'presentation', 'motivations', 'objectives', 'experience', 'other', 'psych_file', 'docs_file', 'documents', 'status',
    ];

    protected $casts = [
        'age' => 'integer',
        'documents' => 'array',
    ];

    protected $with = ['events', 'messages'];

    /** Candidaturas: a supervisão e o próprio candidato. */
    public function avisoTempoReal(): array
    {
        return ['applications', [TempoReal::SUPERVISAO, TempoReal::civilDe($this->civilian_id, $this->nss)]];
    }

    /** Para listas: sem os ficheiros base64, só a indicação de que existem. */
    public function semFicheiros(): array
    {
        $arr = $this->makeHidden(['psych_file', 'docs_file', 'documents'])->toArray();
        $arr['has_psych_file'] = ! empty($this->psych_file);
        $arr['has_docs_file'] = ! empty($this->docs_file);
        // Que documentos há (tipo e nome), para o painel mostrar os botões sem os carregar.
        $arr['document_list'] = collect($this->documents ?? [])->values()
            ->map(fn ($d, $i) => ['index' => $i, 'kind' => $d['kind'] ?? 'outros', 'name' => $d['name'] ?? null])
            ->all();

        return $arr;
    }

    public function events(): HasMany
    {
        return $this->hasMany(RecruitmentApplicationEvent::class)->orderBy('id');
    }

    /** Conversa entre o candidato e o departamento. */
    public function messages(): HasMany
    {
        return $this->hasMany(RecruitmentApplicationMessage::class)->orderBy('id');
    }

    /** Regista a passagem de estado e guarda-a no percurso. */
    public function registarEstado(string $status, ?string $actor = null, ?string $note = null): void
    {
        $this->update(['status' => $status]);

        $this->events()->create([
            'status' => $status,
            'actor' => $actor,
            'note' => $note,
        ]);
    }

    public function podeSeguirPara(string $status): bool
    {
        return in_array($status, self::SEGUINTES[$this->status] ?? [], true);
    }

    /**
     * O percurso que conta: as passagens de estado que não foram anuladas.
     *
     * @return \Illuminate\Support\Collection<int, RecruitmentApplicationEvent>
     */
    public function passosEfetivos()
    {
        return $this->events()->getQuery()
            ->where('kind', RecruitmentApplicationEvent::ESTADO)
            ->whereNull('reverted_at')
            ->orderBy('id')
            ->get();
    }

    /**
     * Estado para onde volta se o último passo for anulado.
     *
     * Null quando não há passo a anular — a entrada da candidatura não se anula.
     */
    public function estadoAnterior(): ?string
    {
        $passos = $this->passosEfetivos();

        return $passos->count() >= 2 ? $passos[$passos->count() - 2]->status : null;
    }
}
