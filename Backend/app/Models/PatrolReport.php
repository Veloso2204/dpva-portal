<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

class PatrolReport extends Model
{
    use AvisaAlteracoes;

    protected $fillable = [
        'officer_id', 'officer_name', 'entry_at', 'exit_at', 'patrol_type',
        'zone', 'zone_x', 'zone_y', 'vehicles', 'accompanied_by', 'description',
    ];

    protected $casts = [
        'entry_at' => 'datetime',
        'exit_at' => 'datetime',
        'zone_x' => 'float',
        'zone_y' => 'float',
    ];

    /**
     * Converte a hora recebida para o fuso da aplicação antes de a guardar.
     *
     * As colunas são `timestamp without time zone` e o APP_TIMEZONE é
     * Europe/Lisbon. Sem isto, o Laravel gravava os dígitos em UTC mas relia-os
     * como hora de Lisboa — cada gravação recuava o turno uma hora.
     */
    public function setEntryAtAttribute($value): void
    {
        $this->attributes['entry_at'] = $this->toAppTimezone($value);
    }

    public function setExitAtAttribute($value): void
    {
        $this->attributes['exit_at'] = $this->toAppTimezone($value);
    }

    private function toAppTimezone($value): ?string
    {
        return $value === null ? null
            : Carbon::parse($value)->setTimezone(config('app.timezone'))->format('Y-m-d H:i:s');
    }

    /** Agente que criou o relatório (quem o pode editar ou apagar). */
    public function officer()
    {
        return $this->belongsTo(Officer::class, 'officer_id');
    }

    /** Tempo real — Relatórios de patrulha. */
    public function avisoTempoReal(): array
    {
        return ['patrolReports', [TempoReal::AGENTES]];
    }
}
