<?php

namespace App\Support;

use App\Models\Officer;

/**
 * Indicativos por patente.
 *
 * Cada patente tem uma gama própria; quando um agente sobe, recebe o número
 * livre mais baixo da gama nova. Sargento e Tenente partilham a mesma gama.
 */
class Badges
{
    /** @var array<string,array{int,int}> patente => [primeiro, último] */
    public const RANGES = [
        'Chefe' => [101, 102],
        'Comandante' => [103, 104],
        'Tenente' => [105, 109],
        'Sargento' => [105, 109],
        'Coordenador' => [110, 119],
        'Agente Principal III' => [120, 129],
        'Agente Principal II' => [130, 139],
        'Agente Principal I' => [140, 149],
        'Agente III' => [150, 159],
        'Agente II' => [160, 169],
        'Agente I' => [170, 189],
        'Agente Provisório' => [190, 199],
    ];

    /** A gama da patente, ou null se a patente não tiver gama definida. */
    public static function range(string $rank): ?array
    {
        return self::RANGES[$rank] ?? null;
    }

    /**
     * O primeiro indicativo livre da gama da patente.
     *
     * `$ignorar` é o id do agente que vai subir: o indicativo antigo dele não
     * conta como ocupado, senão bloqueava-se a si próprio numa gama partilhada.
     */
    public static function nextFree(string $rank, ?int $ignorar = null): ?string
    {
        $gama = self::range($rank);
        if (! $gama) {
            return null;
        }

        $ocupados = Officer::query()
            ->when($ignorar, fn ($q) => $q->where('id', '!=', $ignorar))
            ->pluck('badge')
            ->map(fn ($b) => (int) $b)
            ->all();

        for ($n = $gama[0]; $n <= $gama[1]; $n++) {
            if (! in_array($n, $ocupados, true)) {
                return (string) $n;
            }
        }

        return null; // gama cheia — quem promove tem de escolher à mão
    }

    /**
     * Retrato da gama: quantos números tem, quais estão livres e o proposto.
     *
     * @return array<string,mixed>
     */
    public static function summary(string $rank, ?int $ignorar = null): array
    {
        $gama = self::range($rank);
        if (! $gama) {
            return ['rank' => $rank, 'range' => null, 'badge' => null, 'free' => [], 'used' => []];
        }

        $ocupados = Officer::query()
            ->when($ignorar, fn ($q) => $q->where('id', '!=', $ignorar))
            ->pluck('badge')
            ->map(fn ($b) => (int) $b)
            ->all();

        $livres = [];
        $usados = [];
        for ($n = $gama[0]; $n <= $gama[1]; $n++) {
            in_array($n, $ocupados, true) ? $usados[] = (string) $n : $livres[] = (string) $n;
        }

        return [
            'rank' => $rank,
            'range' => $gama[0].'–'.$gama[1],
            'badge' => $livres[0] ?? null,
            'free' => $livres,
            'used' => $usados,
        ];
    }
}
