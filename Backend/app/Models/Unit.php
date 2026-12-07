<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class Unit extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['name', 'hidden'];

    protected $casts = ['hidden' => 'boolean'];

    /** Tempo real — Unidades (públicas). */
    public function avisoTempoReal(): array
    {
        return ['units', [TempoReal::PUBLICO]];
    }
}
