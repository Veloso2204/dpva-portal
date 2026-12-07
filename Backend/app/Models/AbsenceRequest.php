<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class AbsenceRequest extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['officer_id', 'officer_name', 'start_date', 'end_date', 'reason', 'status', 'handled_by'];

    protected $casts = [
        'start_date' => 'date:Y-m-d',
        'end_date' => 'date:Y-m-d',
    ];

    /** Tempo real — Ausências. */
    public function avisoTempoReal(): array
    {
        return ['absences', [TempoReal::AGENTES]];
    }
}
