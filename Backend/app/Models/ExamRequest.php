<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class ExamRequest extends Model
{
    use AvisaAlteracoes;

    protected $fillable = [
        'officer_id', 'officer_name', 'preferred_at', 'notes',
        'counter_at', 'counter_by', 'counter_note',
        'status', 'result', 'result_note', 'examiner', 'scheduled_at', 'handled_by',
    ];

    protected $casts = [
        'preferred_at' => 'datetime',
        'counter_at' => 'datetime',
        'scheduled_at' => 'datetime',
    ];

    /** Tempo real — Exames de provisórios. */
    public function avisoTempoReal(): array
    {
        return ['examRequests', [TempoReal::AGENTES]];
    }
}
