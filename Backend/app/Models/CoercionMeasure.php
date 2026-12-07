<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Medida de coação aplicada a um cidadão — hoje, a apresentação periódica no
 * departamento durante um período. Cada apresentação fica registada à parte.
 */
class CoercionMeasure extends Model
{
    use AvisaAlteracoes;

    public const ATIVA = 'Ativa';

    public const CONCLUIDA = 'Concluída';

    public const REVOGADA = 'Revogada';

    protected $fillable = [
        'civilian_id', 'civilian_name', 'nss', 'kind',
        'start_date', 'end_date', 'frequency', 'process', 'notes',
        'status', 'created_by', 'closed_by',
    ];

    protected $casts = [
        'start_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
    ];

    protected $with = ['checkins'];

    public function checkins(): HasMany
    {
        return $this->hasMany(CoercionCheckin::class, 'measure_id')->orderBy('day');
    }

    /** Tempo real — Medidas de coação: agentes, foro e o próprio civil. */
    public function avisoTempoReal(): array
    {
        return ['coercionMeasures', [TempoReal::AGENTES, TempoReal::FORO, TempoReal::civilDe($this->civilian_id, $this->nss)]];
    }
}
