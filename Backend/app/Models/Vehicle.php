<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class Vehicle extends Model
{
    use AvisaAlteracoes;

    protected $fillable = [
        'name', 'unit', 'min_rank', 'category', 'top_speed',
        'operation', 'crew', 'description', 'accent', 'photo_url',
    ];

    protected $casts = [
        'top_speed' => 'integer',
        'crew' => 'integer',
    ];

    /** Tempo real — Frota (pública). */
    public function avisoTempoReal(): array
    {
        return ['vehicles', [TempoReal::PUBLICO]];
    }
}
