<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class CommCode extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['position', 'category', 'code', 'meaning'];

    protected $casts = [
        'position' => 'integer',
    ];

    /** Tempo real — Códigos de comunicação. */
    public function avisoTempoReal(): array
    {
        return ['commCodes', [TempoReal::AGENTES]];
    }
}
