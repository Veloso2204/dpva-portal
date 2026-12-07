<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Link de uma gravação de bodycam submetida por um agente. */
class Bodycam extends Model
{
    use AvisaAlteracoes;

    /** Para que serve a gravação — decide também quem a pode ver. */
    public const INCIDENTE = 'Incidente/Relatório';

    public const INVESTIGACAO = 'Investigação';

    public const INTERNOS = 'Assuntos Internos';

    public const KINDS = [self::INCIDENTE, self::INVESTIGACAO, self::INTERNOS];

    protected $fillable = [
        'officer_id', 'officer_name', 'kind', 'title',
        'url', 'file_url', 'file_name', 'file_size', 'mime', 'has_incident', 'incident_note',
    ];

    protected $casts = ['has_incident' => 'boolean', 'file_size' => 'integer'];

    public function officer(): BelongsTo
    {
        return $this->belongsTo(Officer::class, 'officer_id');
    }

    /**
     * O que este agente pode ver.
     *
     * A supervisão vê tudo; um agente vê as suas e, se for da Unidade de
     * Investigação, as marcadas como investigação. As de Assuntos Internos
     * ficam reservadas à supervisão — é o que lhes dá sentido.
     *
     * Vive aqui, e não nos controladores, porque a regra é usada tanto na
     * listagem como no arranque do portal.
     */
    public function scopeVisibleTo($query, Officer $officer)
    {
        if ($officer->isSupervision()) {
            return $query;
        }

        return $query->where(function ($q) use ($officer) {
            $q->where('officer_id', $officer->id);
            if (self::naInvestigacao($officer)) {
                $q->orWhere('kind', self::INVESTIGACAO);
            }
        });
    }

    /** Pertence à Unidade de Investigação (pela unidade ou pela divisão). */
    public static function naInvestigacao(Officer $officer): bool
    {
        $unidades = $officer->units ?: [];
        if (empty($unidades) && $officer->division) {
            $unidades = [$officer->division];
        }

        foreach ($unidades as $u) {
            if (str_contains(mb_strtolower((string) $u), 'investiga')) {
                return true;
            }
        }

        return false;
    }

    /** Tempo real — Bodycams (quem vê o quê decide o bootstrap). */
    public function avisoTempoReal(): array
    {
        return ['bodycams', [TempoReal::AGENTES]];
    }
}
