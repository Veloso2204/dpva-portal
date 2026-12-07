<?php

namespace App\Services;

use App\Models\Notification;
use App\Models\Officer;
use App\Support\Ranks;
use App\Support\TempoReal;
use Illuminate\Support\Collection;

/**
 * Notificações do portal.
 *
 * Cada evento é entregue a quem lhe pode dar seguimento: a supervisão recebe o
 * que tem de aprovar ou validar, e o agente recebe o que lhe diz respeito. Um
 * evento gera uma linha por destinatário, para que cada um possa ler e limpar
 * as suas sem mexer nas dos outros.
 *
 * A notificação chega na hora a quem estiver com o portal aberto (tempo real,
 * canal pessoal do agente). Já não sai o aviso pessoal no Discord (o cartão
 * com @ no canal de avisos): marcar as pessoas a cada notificação tornava-se
 * ruído. Os cartões nos canais do Discord continuam (DiscordNotifier).
 *
 * Nunca lança exceção — uma falha a notificar não pode fazer cair o pedido que
 * a originou.
 */
class Notifier
{
    /** Entrega a um agente concreto. */
    public function toOfficer(?Officer $officer, string $kind, string $title, ?string $body = null, ?string $link = null): void
    {
        if (! $officer) {
            return;
        }
        $this->deliver(collect([$officer]), $kind, $title, $body, $link);
    }

    /** Entrega a todas as patentes de comando (e administradores). */
    public function toSupervision(string $kind, string $title, ?string $body = null, ?string $link = null): void
    {
        $this->deliver($this->supervision(), $kind, $title, $body, $link);
    }

    /** Entrega a todo o efetivo ativo. */
    public function toAll(string $kind, string $title, ?string $body = null, ?string $link = null): void
    {
        $this->deliver(Officer::query()->get(), $kind, $title, $body, $link);
    }

    /**
     * Entrega aos agentes cujo nome consta da lista dada (texto livre, como nos
     * relatórios e nas formações). Nomes que não correspondam a ninguém do
     * efetivo são simplesmente ignorados.
     *
     * @param  array<int,string>  $nomes
     */
    public function toNames(array $nomes, string $kind, string $title, ?string $body = null, ?string $link = null): void
    {
        $limpos = array_filter(array_map('trim', $nomes));
        if (empty($limpos)) {
            return;
        }
        $this->deliver(Officer::whereIn('name', $limpos)->get(), $kind, $title, $body, $link);
    }

    /** Instrutores (FTO), para o que diz respeito a provisórios. */
    public function toFtos(string $kind, string $title, ?string $body = null, ?string $link = null): void
    {
        $this->deliver(Officer::where('is_fto', true)->get(), $kind, $title, $body, $link);
    }

    /** @return Collection<int,Officer> */
    private function supervision(): Collection
    {
        return Officer::where('role', 'admin')
            ->orWhereIn('rank', Ranks::COMMAND)
            ->get();
    }

    /** @param  Collection<int,Officer>  $destinatarios */
    private function deliver(Collection $destinatarios, string $kind, string $title, ?string $body, ?string $link): void
    {
        if ($destinatarios->isEmpty()) {
            return;
        }

        $destinatarios = $destinatarios->unique('id');

        try {
            $agora = now();
            Notification::insert($destinatarios->map(fn (Officer $o) => [
                'officer_id' => $o->id,
                'kind' => $kind,
                'title' => mb_substr($title, 0, 255),
                'body' => $body ? mb_substr($body, 0, 500) : null,
                'link' => $link,
                'created_at' => $agora,
                'updated_at' => $agora,
            ])->all());
        } catch (\Throwable $e) {
            report($e);

            return;
        }

        // O insert em massa não dispara eventos do modelo: avisa aqui cada
        // destinatário, no seu canal pessoal.
        TempoReal::avisar('notifications', $destinatarios->map(fn (Officer $o) => TempoReal::agente($o->id))->all());
    }
}
