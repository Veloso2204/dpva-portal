<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class AgentAsset extends Model
{
    use AvisaAlteracoes;

    protected $fillable = [
        'officer_id', 'officer_name', 'kind', 'buyer', 'purchase_date', 'status',
        'model', 'plate', 'unit', 'weapon_class', 'serial', 'gear_type',
    ];

    protected $casts = [
        'purchase_date' => 'date:Y-m-d',
    ];

    /** Tempo real — Equipamento: os agentes e o foro (arsenal). */
    public function avisoTempoReal(): array
    {
        return ['assets', [TempoReal::AGENTES, TempoReal::FORO]];
    }
}
