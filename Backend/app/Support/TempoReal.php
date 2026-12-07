<?php

namespace App\Support;

use App\Events\ColecaoAlterada;
use Illuminate\Support\Facades\Log;

/**
 * Avisos em tempo real, juntos e enviados no fim do pedido.
 *
 * Uma só ação grava muitas vezes (mudar o estado de uma candidatura grava a
 * candidatura, o passo e a mensagem ao candidato): juntam-se os avisos e sai
 * um por coleção e canal, depois de a resposta estar pronta. Se o servidor de
 * tempo real estiver em baixo, o pedido não falha — o portal continua a
 * atualizar-se pela sondagem periódica.
 */
class TempoReal
{
    /** Canal de todos os agentes. */
    public const AGENTES = 'agentes';

    /** Canal da supervisão (patentes de comando e admin). */
    public const SUPERVISAO = 'supervisao';

    /** Canal dos profissionais do foro (advogados e procuradores). */
    public const FORO = 'foro';

    /**
     * Canal público (sem autorização): o que o site mostra a qualquer um —
     * efetivo, alerta, notícias, unidades e frota.
     */
    public const PUBLICO = 'publico';

    /** @var array<string, array<string, true>> coleção => [canal => true] */
    private static array $pendentes = [];

    private static bool $agendado = false;

    /** Canal pessoal de um agente (notificações, os seus mandados). */
    public static function agente(int $id): string
    {
        return "agente.{$id}";
    }

    /** Canal de um civil. */
    public static function civil(int $id): string
    {
        return "civil.{$id}";
    }

    /**
     * Canal do civil de um registo — pelo id, ou pelo NSS quando o registo foi
     * feito ao balcão sem conta associada.
     */
    public static function civilDe(?int $civilianId, ?string $nss = null): ?string
    {
        $id = $civilianId ?: ($nss ? \App\Models\Civilian::where('nss', $nss)->value('id') : null);

        return $id ? self::civil($id) : null;
    }

    /**
     * @param  string[]  $canais
     */
    public static function avisar(string $colecao, array $canais): void
    {
        if ($colecao === '' || config('broadcasting.default') === 'null') {
            return;
        }

        foreach (array_filter($canais) as $canal) {
            self::$pendentes[$colecao][$canal] = true;
        }

        if (! self::$agendado) {
            self::$agendado = true;
            app()->terminating(fn () => self::enviar());
        }
    }

    /** Envia o que ficou pendente (chamado no fim do pedido). */
    public static function enviar(): void
    {
        $pendentes = self::$pendentes;
        self::$pendentes = [];
        self::$agendado = false;

        foreach ($pendentes as $colecao => $canais) {
            try {
                broadcast(new ColecaoAlterada($colecao, array_keys($canais)));
            } catch (\Throwable $e) {
                Log::warning("[TempoReal] Falhou o aviso de '{$colecao}': {$e->getMessage()}");
            }
        }
    }
}
