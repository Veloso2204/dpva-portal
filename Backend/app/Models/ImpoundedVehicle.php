<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class ImpoundedVehicle extends Model
{
    use AvisaAlteracoes;

    protected $fillable = [
        'make', 'model', 'plate', 'color', 'reason', 'seats', 'officer',
        'impounded_at', 'release_at', 'owner_id', 'owner_name', 'owner_nss', 'vehicle_id', 'discord_message_id',
    ];

    protected $casts = [
        'seats' => 'integer',
        'impounded_at' => 'datetime',
        'release_at' => 'datetime',
    ];

    public function owner()
    {
        return $this->belongsTo(Civilian::class, 'owner_id');
    }

    /** Carro do registo automóvel a que esta apreensão diz respeito. */
    public function vehicle()
    {
        return $this->belongsTo(CivilianVehicle::class, 'vehicle_id');
    }

    /** Tempo real — Apreensões: os agentes e o dono da viatura. */
    public function avisoTempoReal(): array
    {
        return ['impounds', [TempoReal::AGENTES, TempoReal::civilDe($this->owner_id, $this->owner_nss)]];
    }
}
