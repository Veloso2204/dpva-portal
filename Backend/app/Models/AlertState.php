<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class AlertState extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['level', 'message', 'updated_by'];

    /** Tempo real — Nível de alerta (público). */
    public function avisoTempoReal(): array
    {
        return ['alert', [TempoReal::PUBLICO]];
    }
}
