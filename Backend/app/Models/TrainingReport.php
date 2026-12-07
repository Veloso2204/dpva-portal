<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\Auditoria;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TrainingReport extends Model
{
    use AvisaAlteracoes;

    protected $fillable = [
        'trainee_id', 'trainee_name', 'fto_id', 'fto_name',
        'patrol', 'date', 'scores', 'summary', 'strengths', 'improvements', 'recommendation',
    ];

    protected $casts = [
        'date' => 'datetime',
        'scores' => 'array',
        'archived_at' => 'datetime',
    ];

    /** Relatórios da formação em curso (os arquivados só se veem no perfil). */
    public function scopeActive(Builder $query): Builder
    {
        return $query->whereNull('archived_at');
    }

    /** O provisório passou a agente: a formação fica no histórico. */
    public static function arquivarDe(Officer $trainee): int
    {
        // Atualização em massa: não dispara eventos do modelo, avisa e regista à mão.
        TempoReal::avisar('reports', [TempoReal::AGENTES]);
        $n = static::where('trainee_id', $trainee->id)->active()->update(['archived_at' => now()]);
        if ($n) {
            Auditoria::registar('Arquivou', 'Relatório FTO',
                "{$n} relatório(s) de {$trainee->name} passaram ao histórico de formação", [
                    'entity_label' => $trainee->name,
                ]);
        }

        return $n;
    }

    public function trainee(): BelongsTo
    {
        return $this->belongsTo(Officer::class, 'trainee_id');
    }

    public function fto(): BelongsTo
    {
        return $this->belongsTo(Officer::class, 'fto_id');
    }

    /** Tempo real — Relatórios de FTO. */
    public function avisoTempoReal(): array
    {
        return ['reports', [TempoReal::AGENTES]];
    }
}
