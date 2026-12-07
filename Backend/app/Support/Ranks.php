<?php

namespace App\Support;

/**
 * Hierarquia do DPVA. Mantém em sintonia com Frontend/src/app/core/models/models.ts —
 * o frontend usa estas listas para mostrar/esconder botões, o backend para
 * autorizar de facto. A decisão que conta é sempre a do backend.
 */
class Ranks
{
    /**
     * A hierarquia completa, do topo para a base.
     *
     * Serve para responder a "esta patente está acima daquela?", que é o que
     * decide o acesso às viaturas — quem sobe mantém o que já conduzia.
     */
    public const ORDER = [
        'Chefe', 'Comandante', 'Tenente', 'Sargento', 'Coordenador',
        'Agente Principal III', 'Agente Principal II', 'Agente Principal I',
        'Agente III', 'Agente II', 'Agente I', 'Agente Provisório',
    ];

    /** O provisório ainda não conduz viaturas do departamento. */
    public const PROVISIONAL = 'Agente Provisório';

    /** A patente é igual ou superior ao mínimo pedido? */
    public static function atLeast(?string $rank, ?string $min): bool
    {
        if ($rank === null || $rank === self::PROVISIONAL) {
            return false;
        }
        if ($min === null || $min === '') {
            return true; // sem mínimo, qualquer patente serve (menos o provisório)
        }

        $iRank = array_search($rank, self::ORDER, true);
        $iMin = array_search($min, self::ORDER, true);

        return $iRank !== false && $iMin !== false && $iRank <= $iMin;
    }

    /** Acesso ao Painel de Comando (supervisão). */
    public const COMMAND = ['Chefe', 'Comandante', 'Tenente', 'Sargento', 'Coordenador'];

    /** Gestão de agentes, patentes e unidades. */
    public const MANAGE = ['Chefe', 'Comandante'];

    /** Publicação de notícias/comunicados na página inicial. */
    public const NEWS = ['Chefe', 'Comandante', 'Tenente', 'Sargento'];

    /** Unidades de alto comando (aprovam formações). */
    public const HIGH_COMMAND_UNITS = ['Chefia', 'Supervisão', 'Coordenação'];

    /** @return array<int,string> patentes do grupo indicado */
    public static function group(string $name): array
    {
        return match ($name) {
            'command' => self::COMMAND,
            'manage' => self::MANAGE,
            'news' => self::NEWS,
            default => [],
        };
    }
}
