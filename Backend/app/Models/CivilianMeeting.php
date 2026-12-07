<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Reunião pedida por um cidadão à supervisão.
 *
 * Uma reunião com um cidadão não se marca com um só interlocutor: só fica
 * confirmada quando dois membros da supervisão dizem que vão.
 */
class CivilianMeeting extends Model
{
    use AvisaAlteracoes;

    public const PENDENTE = 'Pendente';

    public const CONFIRMADA = 'Confirmada';

    public const RECUSADA = 'Recusada';

    public const CONCLUIDA = 'Concluída';

    /** Presenças da supervisão necessárias para a reunião ficar de pé. */
    public const MINIMO = 2;

    protected $fillable = [
        'civilian_id', 'civilian_name', 'nss', 'subject', 'reason',
        'preferred_at', 'location', 'status', 'attendees',
        'confirmed_at', 'closed_by', 'decision_note',
        'proposed_at', 'proposed_by', 'proposed_by_name', 'proposal_note', 'training_event_id',
    ];

    protected $casts = [
        'preferred_at' => 'datetime',
        'proposed_at' => 'datetime',
        'confirmed_at' => 'datetime',
        'attendees' => 'array',
    ];

    protected $with = ['messages'];

    public function messages(): HasMany
    {
        return $this->hasMany(CivilianMeetingMessage::class)->orderBy('id');
    }

    /**
     * Data escrita no fuso da aplicação.
     *
     * A coluna é "timestamp without time zone": sem isto, o Postgres guardava
     * a hora em UTC e a reunião aparecia uma hora mais cedo.
     */
    public function setPreferredAtAttribute($value): void
    {
        $this->attributes['preferred_at'] = $value
            ? Carbon::parse($value, config('app.timezone'))->format('Y-m-d H:i:s')
            : null;
    }

    /** A hora proposta em alternativa também é escrita no fuso da aplicação. */
    public function setProposedAtAttribute($value): void
    {
        $this->attributes['proposed_at'] = $value
            ? Carbon::parse($value, config('app.timezone'))->format('Y-m-d H:i:s')
            : null;
    }

    /** Quantos membros da supervisão já disseram que vão. */
    public function presencas(): int
    {
        return count($this->attendees ?? []);
    }

    public function temPresenca(int $officerId): bool
    {
        foreach ($this->attendees ?? [] as $a) {
            if ((int) ($a['id'] ?? 0) === $officerId) {
                return true;
            }
        }

        return false;
    }

    /** Tempo real — Reuniões pedidas por civis. */
    public function avisoTempoReal(): array
    {
        return ['civilianMeetings', [TempoReal::AGENTES, TempoReal::civilDe($this->civilian_id, $this->nss)]];
    }
}
