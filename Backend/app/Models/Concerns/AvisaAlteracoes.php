<?php

namespace App\Models\Concerns;

use App\Support\TempoReal;

/**
 * O modelo avisa em tempo real sempre que é gravado ou apagado.
 *
 * Cada modelo diz a que coleção pertence e que canais têm de saber:
 *
 *     public function avisoTempoReal(): array
 *     {
 *         return ['complaints', [TempoReal::AGENTES, TempoReal::civil($this->civilian_id)]];
 *     }
 */
trait AvisaAlteracoes
{
    /**
     * @return array{0: string, 1: array<int, string|null>} [coleção, canais]
     */
    abstract public function avisoTempoReal(): array;

    public static function bootAvisaAlteracoes(): void
    {
        $avisar = function ($model) {
            [$colecao, $canais] = $model->avisoTempoReal();
            TempoReal::avisar($colecao, $canais);
        };

        static::saved($avisar);
        static::deleted($avisar);
    }
}
