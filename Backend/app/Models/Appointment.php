<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class Appointment extends Model
{
    use AvisaAlteracoes;

    protected $fillable = [
        'impound_id', 'plate', 'nss', 'civilian_name', 'scheduled_at', 'status',
        'officer_id', 'officer_name', 'counter_at', 'counter_note', 'discord_message_id',
    ];

    protected $casts = [
        'scheduled_at' => 'datetime',
        'counter_at' => 'datetime',
    ];

    protected $with = ['messages'];

    /**
     * As colunas são `timestamp without time zone`: se guardássemos o UTC que o
     * browser envia, a hora saía uma hora atrás ao ser lida como hora local.
     * Converte-se para o fuso da aplicação antes de gravar.
     */
    public function setScheduledAtAttribute($value): void
    {
        $this->attributes['scheduled_at'] = $this->toAppTimezone($value);
    }

    public function setCounterAtAttribute($value): void
    {
        $this->attributes['counter_at'] = $this->toAppTimezone($value);
    }

    private function toAppTimezone($value): ?string
    {
        return $value === null ? null
            : Carbon::parse($value)->setTimezone(config('app.timezone'))->format('Y-m-d H:i:s');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(AppointmentMessage::class)->orderBy('id');
    }

    public function impound(): BelongsTo
    {
        return $this->belongsTo(ImpoundedVehicle::class, 'impound_id');
    }

    /** Tempo real — Marcações de levantamento: os agentes e o civil. */
    public function avisoTempoReal(): array
    {
        return ['appointments', [TempoReal::AGENTES, TempoReal::civilDe(null, $this->nss)]];
    }
}
