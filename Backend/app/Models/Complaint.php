<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Models\Concerns\CodigoDeBalcao;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Queixa apresentada por um cidadão.
 *
 * Quem a escreve é o próprio queixoso, no portal, mas só depois de passar pelo
 * departamento: pede um código, um agente atende-o e dita-lho, e é esse código
 * que abre o formulário. Assim a queixa continua a nascer de um atendimento
 * presencial, sem ser o agente a escrevê-la pelo cidadão.
 */
class Complaint extends Model
{
    use AvisaAlteracoes, CodigoDeBalcao;

    public const CODIGO_PEDIDO = 'Código pedido';

    public const CODIGO_EMITIDO = 'Código emitido';

    public const ABERTA = 'Aberta';

    public const ANALISE = 'Em Análise';

    public const RESOLVIDA = 'Resolvida';

    /** Estados em que a queixa já existe como queixa. */
    public const ESTADOS_ABERTOS = [self::ABERTA, self::ANALISE, self::RESOLVIDA];

    /** Minutos de vida do código dado ao balcão. */
    public const MINUTOS_CODIGO = 30;

    /** Tentativas erradas antes de o código ser queimado. */
    public const MAX_TENTATIVAS = 5;

    protected $with = ['messages'];

    protected $fillable = [
        'reference', 'civilian_id', 'registered_by', 'civilian_name', 'nss', 'subject', 'category',
        'description', 'status', 'response', 'responded_by', 'discord_message_id',
        'code_hash', 'code_expires_at', 'code_issued_by', 'code_issued_at', 'code_used_at', 'code_attempts',
    ];

    protected $casts = [
        'code_expires_at' => 'datetime',
        'code_issued_at' => 'datetime',
        'code_used_at' => 'datetime',
    ];

    /** O código nunca sai daqui: é mostrado uma vez, ao agente que o emite. */
    protected $hidden = ['code_hash'];

    public function avisoTempoReal(): array
    {
        return ['complaints', [TempoReal::AGENTES, TempoReal::civilDe($this->civilian_id, $this->nss)]];
    }

    public function messages(): HasMany
    {
        return $this->hasMany(ComplaintMessage::class)->orderBy('id');
    }

    /**
     * O aviso que o cidadão recebe em cada estado da queixa.
     *
     * A resposta ao cidadão deixou de ser texto escrito à mão: em cada mudança
     * de estado o portal diz-lhe, pelo nome, em que ponto está a queixa. O que
     * os agentes têm mesmo a dizer-lhe vai pela conversa.
     */
    public static function avisoDeEstado(string $status, string $nome): string
    {
        $proprio = trim(explode(' ', trim($nome))[0]) ?: 'Caro cidadão';

        return match ($status) {
            'Em Análise' => "{$proprio}, a sua queixa está a ser analisada pelos agentes do departamento. Se for preciso mais alguma informação, pedimos-lha por aqui.",
            'Resolvida' => "{$proprio}, a sua queixa foi dada como resolvida. Se ficou alguma coisa por esclarecer, responda por aqui.",
            default => "Olá, {$proprio}. A sua queixa foi registada com sucesso no portal. Os agentes vão dar seguimento e, se precisarem de si, falam consigo por aqui.",
        };
    }

    /**
     * Regista o estado atual: guarda o aviso e deixa-o na conversa.
     *
     * Fica nos dois sítios de propósito — na ficha da queixa, como resposta
     * oficial, e no fio, para o cidadão ver a evolução pela ordem certa.
     */
    public function registarAvisoDeEstado(): void
    {
        $texto = self::avisoDeEstado($this->status, (string) $this->civilian_name);

        $this->forceFill([
            'response' => $texto,
            'responded_by' => 'Departamento de Polícia',
        ])->save();

        ComplaintMessage::create([
            'complaint_id' => $this->id,
            'sender' => ComplaintMessage::SISTEMA,
            'sender_name' => 'Estado da queixa · '.$this->status,
            'body' => $texto,
        ]);
    }
}
