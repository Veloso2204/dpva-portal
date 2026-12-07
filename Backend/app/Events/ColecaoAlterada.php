<?php

namespace App\Events;

use App\Support\TempoReal;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

/**
 * Aviso em tempo real: "a coleção X mudou".
 *
 * Não leva dados — só o nome da coleção. Quem o recebe volta a pedir essa
 * coleção pelos endpoints de sempre, que é onde estão as regras de quem vê o
 * quê. Assim o canal nunca expõe nada a quem não o devia ver.
 */
class ColecaoAlterada implements ShouldBroadcastNow
{
    /**
     * @param  string  $colecao  chave da coleção, a mesma do bootstrap (ex.: 'complaints')
     * @param  string[]  $canais  canais (sem o prefixo 'private-'); 'publico' é aberto
     */
    public function __construct(
        public string $colecao,
        public array $canais,
    ) {}

    public function broadcastOn(): array
    {
        return array_map(
            fn (string $c) => $c === TempoReal::PUBLICO ? new Channel($c) : new PrivateChannel($c),
            $this->canais
        );
    }

    public function broadcastAs(): string
    {
        return 'alteracao';
    }

    public function broadcastWith(): array
    {
        return ['colecao' => $this->colecao];
    }
}
