<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Pedido de mandado.
 *
 * Nasce instruído por um agente e fica pendente até a supervisão o assinar.
 * Assinado, o agente que o pediu passa a poder abrir e descarregar o
 * documento; concluído, qualquer um dos dois o pode apagar.
 */
class Warrant extends Model
{
    use AvisaAlteracoes;

    public const PENDENTE = 'Pendente';

    public const EM_ANALISE = 'Em Análise';

    public const APROVADO = 'Aprovado';

    public const RECUSADO = 'Recusado';

    public const CONCLUIDO = 'Concluído';

    public const KINDS = ['Captura', 'Intimação/Intimidação', 'Prisão'];

    protected $fillable = [
        'reference', 'officer_id', 'officer_name',
        'subject_name', 'subject_birth_date', 'subject_nss',
        'kind', 'report_ref', 'occurred_at',
        'location', 'lat', 'lng',
        'articles', 'reason', 'evidence',
        'status', 'reviewed_by', 'reviewed_at', 'review_note',
        'completed_at', 'completed_by',
    ];

    protected $with = ['messages'];

    protected $casts = [
        'subject_birth_date' => 'date:Y-m-d',
        'occurred_at' => 'datetime',
        'reviewed_at' => 'datetime',
        'completed_at' => 'datetime',
        'articles' => 'array',
        'evidence' => 'array',
        'lat' => 'float',
        'lng' => 'float',
    ];

    /**
     * A coluna é `timestamp without time zone`: guarda-se no fuso da
     * aplicação, senão a hora aparece uma hora atrás ao ser lida.
     */
    public function setOccurredAtAttribute($value): void
    {
        $this->attributes['occurred_at'] = $value === null ? null
            : Carbon::parse($value)->setTimezone(config('app.timezone'))->format('Y-m-d H:i:s');
    }

    /** Referência sequencial do ano: MND-2026-0001. */
    public static function nextReference(): string
    {
        $ano = now()->year;
        $ultimo = static::where('reference', 'like', "MND-{$ano}-%")->orderByDesc('id')->value('reference');
        $n = $ultimo ? ((int) substr($ultimo, -4)) + 1 : 1;

        return sprintf('MND-%d-%04d', $ano, $n);
    }

    public function messages(): HasMany
    {
        return $this->hasMany(WarrantMessage::class)->orderBy('id');
    }

    /** Quem já pode abrir o documento: a supervisão sempre, o autor após assinado. */
    public function podeVerDocumento(Officer $officer): bool
    {
        if ($officer->isSupervision()) {
            return true;
        }

        return $this->officer_id === $officer->id
            && in_array($this->status, [self::APROVADO, self::CONCLUIDO], true);
    }

    /** Tempo real — Mandados: a supervisão e o agente que o pediu. */
    public function avisoTempoReal(): array
    {
        return ['warrants', [TempoReal::SUPERVISAO, $this->officer_id ? TempoReal::agente($this->officer_id) : null]];
    }
}
