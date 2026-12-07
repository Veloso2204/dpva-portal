<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Carro de civil (registo automóvel). A matrícula identifica-o; o dono é
 * opcional, porque um carro pode ser apreendido antes de se saber de quem é.
 */
class CivilianVehicle extends Model
{
    use AvisaAlteracoes;

    public const CARRO = 'Carro';

    public const MOTOCICLO = 'Motociclo';

    protected $fillable = ['plate', 'kind', 'no_plate', 'make', 'model', 'color', 'owner_id', 'notes'];

    protected $casts = ['no_plate' => 'boolean'];

    /** Contagem de apreensões, quando carregada com withCount('impounds'). */
    protected $appends = ['impound_count'];

    public function owner(): BelongsTo
    {
        return $this->belongsTo(Civilian::class, 'owner_id');
    }

    public function impounds(): HasMany
    {
        return $this->hasMany(ImpoundedVehicle::class, 'vehicle_id');
    }

    /** Quantas vezes o carro já foi apreendido. */
    public function getImpoundCountAttribute(): int
    {
        return (int) ($this->impounds_count ?? $this->impounds()->count());
    }

    /**
     * Forma canónica da matrícula: só letras e dígitos, em maiúsculas.
     *
     * Os agentes escrevem a mesma matrícula de maneiras diferentes ("AA-11-BB",
     * "aa 11 bb"). Sem isto, cada variante criava um carro novo e a atribuição
     * automática de dono deixava de funcionar.
     */
    public static function normalizePlate(?string $plate): string
    {
        return strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $plate));
    }

    /** Tempo real — Viaturas registadas: os agentes e o dono. */
    public function avisoTempoReal(): array
    {
        return ['civilianVehicles', [TempoReal::AGENTES, $this->owner_id ? TempoReal::civil($this->owner_id) : null]];
    }
}
