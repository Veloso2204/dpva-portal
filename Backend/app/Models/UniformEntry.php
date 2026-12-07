<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class UniformEntry extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['position', 'scope', 'label', 'body', 'title', 'targets', 'notes', 'items', 'image_url'];

    protected $casts = [
        'position' => 'integer',
        'targets' => 'array',
        'items' => 'array',
    ];

    /** Tempo real — Fardamento. */
    public function avisoTempoReal(): array
    {
        return ['uniformEntries', [TempoReal::AGENTES]];
    }
}
