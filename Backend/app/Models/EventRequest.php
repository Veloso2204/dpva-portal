<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use App\Models\Concerns\CodigoDeBalcao;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Pedido de apoio policial a um evento ou festa.
 *
 * O percurso tem duas partes. Primeiro o cidadão pede um código e desloca-se
 * ao departamento, onde um agente o confirma e lho dita — é o que garante que
 * houve atendimento presencial. Só depois se abre o formulário do evento, que
 * segue para a supervisão aprovar.
 */
class EventRequest extends Model
{
    use AvisaAlteracoes;

    use CodigoDeBalcao;

    public const CODIGO_PEDIDO = 'Código pedido';

    public const CODIGO_EMITIDO = 'Código emitido';

    public const PENDENTE = 'Pendente';

    public const APROVADO = 'Aprovado';

    public const RECUSADO = 'Recusado';

    public const KINDS = ['Festa privada', 'Evento público', 'Concerto', 'Feira / Mercado', 'Prova desportiva', 'Outro'];

    /** Minutos de vida do código dado ao balcão. */
    public const MINUTOS_CODIGO = 30;

    /** Tentativas erradas antes de o código ser queimado. */
    public const MAX_TENTATIVAS = 5;

    protected $fillable = [
        'reference', 'civilian_id', 'civilian_name', 'nss',
        'code_hash', 'code_expires_at', 'code_issued_by', 'code_issued_at', 'code_used_at', 'code_attempts',
        'title', 'kind', 'starts_at', 'ends_at', 'location', 'expected_people', 'contact',
        'plan', 'needs', 'photos', 'status', 'reviewed_by', 'signed_by', 'reviewed_at', 'decision_note', 'training_event_id',
    ];

    protected $casts = [
        'code_expires_at' => 'datetime',
        'code_issued_at' => 'datetime',
        'code_used_at' => 'datetime',
        'starts_at' => 'datetime',
        'ends_at' => 'datetime',
        'reviewed_at' => 'datetime',
        'photos' => 'array',
    ];

    /** O código nunca sai daqui: é mostrado uma vez, ao agente que o emite. */
    protected $hidden = ['code_hash'];

    protected $with = ['messages'];

    public function messages(): HasMany
    {
        return $this->hasMany(EventRequestMessage::class)->orderBy('id');
    }

    /** Identificador público do pedido: EV-2026-0001. */
    public static function nextReference(): string
    {
        $ano = now()->year;
        $ultimo = self::where('reference', 'like', "EV-{$ano}-%")->count() + 1;

        return sprintf('EV-%d-%04d', $ano, $ultimo);
    }

    public function setStartsAtAttribute($value): void
    {
        $this->attributes['starts_at'] = $this->noFuso($value);
    }

    public function setEndsAtAttribute($value): void
    {
        $this->attributes['ends_at'] = $this->noFuso($value);
    }

    private function noFuso($value): ?string
    {
        return $value ? Carbon::parse($value, config('app.timezone'))->format('Y-m-d H:i:s') : null;
    }

    /** Tempo real — Pedidos de evento de civis. */
    public function avisoTempoReal(): array
    {
        return ['eventRequests', [TempoReal::AGENTES, TempoReal::civilDe($this->civilian_id, $this->nss)]];
    }
}
