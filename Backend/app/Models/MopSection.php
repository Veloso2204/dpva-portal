<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class MopSection extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['position', 'title', 'body'];

    protected $casts = [
        'position' => 'integer',
    ];

    /** Tempo real — Manual de procedimentos. */
    public function avisoTempoReal(): array
    {
        return ['mopSections', [TempoReal::AGENTES]];
    }
}
