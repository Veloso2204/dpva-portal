<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class TrainingEvent extends Model
{
    use AvisaAlteracoes;

    protected $fillable = [
        'title', 'description', 'scheduled_at', 'location', 'proposed_by', 'status', 'handled_by',
        'participants', 'attendance', 'kind', 'origin', 'legal_participants', 'discord_message_id',
    ];

    protected $casts = [
        'scheduled_at' => 'datetime',
        'participants' => 'array',
        'attendance' => 'array',
        'legal_participants' => 'array',
    ];

    /** Tempo real — Calendário: os agentes e o foro (reuniões). */
    public function avisoTempoReal(): array
    {
        return ['trainingEvents', [TempoReal::AGENTES, TempoReal::FORO]];
    }
}
