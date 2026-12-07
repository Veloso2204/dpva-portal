<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class DiscordNotifier
{
    public const COLOR = 0xC8952B;  // dourado DPVA (padrão)

    public const GREEN = 0x3BA55D;  // verde — confirmações/aceites

    public const RED = 0xE24B4A;    // vermelho — recusas/alertas

    /**
     * Envia uma notificação (embed + botões "lida/não lida") para o canal do
     * tipo indicado, através da API do Discord com o token do bot.
     * Nunca lança exceção — uma falha do Discord não pode quebrar o pedido.
     */
    /**
     * Envia um cartão (embed) para o canal do tipo indicado. Tudo vai DENTRO do
     * cartão — título, descrição e campos (incl. tags de agentes). Nada por fora.
     *
     * @param  array<int,array{name:string,value:string,inline?:bool}>  $fields  campos do embed
     */
    public function send(string $type, string $title, string $description, array $fields = [], ?int $color = null): ?string
    {
        $token = config('discord.token');
        $channelId = config("discord.channels.$type");
        if (! $token || ! $channelId) {
            return null; // sem token ou canal para este tipo
        }

        $embed = [
            'title' => mb_substr($title, 0, 256),
            'color' => $color ?? self::COLOR,
            'timestamp' => now()->toIso8601String(),
        ];
        if ($description !== '') {
            $embed['description'] = mb_substr($description, 0, 4000);
        }
        $clean = [];
        foreach ($fields as $f) {
            if (! empty($f['name']) && isset($f['value']) && $f['value'] !== '') {
                $clean[] = [
                    'name' => mb_substr($f['name'], 0, 256),
                    'value' => mb_substr($f['value'], 0, 1024),
                    'inline' => $f['inline'] ?? true,
                ];
            }
        }
        if (! empty($clean)) {
            $embed['fields'] = $clean;
        }

        return $this->post($channelId, ['embeds' => [$embed]], $type);
    }

    /**
     * Publica uma mensagem no canal. Devolve o ID para poder ser apagada mais
     * tarde. Nunca lança — uma falha do Discord não pode quebrar o pedido.
     *
     * @param  array<string,mixed>  $payload
     */
    private function post(string $channelId, array $payload, string $type): ?string
    {
        $token = config('discord.token');
        if (! $token) {
            return null;
        }

        try {
            $res = Http::withToken($token, 'Bot')
                ->timeout(5)
                ->retry(3, 1200, throw: false) // o Discord limita o ritmo por canal
                ->post("https://discord.com/api/v10/channels/{$channelId}/messages", $payload);

            return $res->json('id');
        } catch (\Throwable $e) {
            Log::warning('[Discord] Falha a notificar ('.$type.'): '.$e->getMessage());

            return null;
        }
    }

    /**
     * Constrói um campo de embed com as tags dos agentes (e/ou cargo), para ir
     * DENTRO do cartão. Devolve null se não houver ninguém a mencionar.
     *
     * @param  array<int,string>  $userIds
     * @return array{name:string,value:string,inline:bool}|null
     */
    public function mentionField(string $label, array $userIds, ?string $roleId = null): ?array
    {
        $tags = [];
        if ($roleId) {
            $tags[] = "<@&{$roleId}>";
        }
        foreach (array_values(array_unique(array_filter($userIds))) as $id) {
            $tags[] = "<@{$id}>";
        }
        if (empty($tags)) {
            return null;
        }

        return ['name' => $label, 'value' => implode(' ', $tags), 'inline' => false];
    }

    /** Apaga uma mensagem previamente enviada num canal (pelo tipo + ID da mensagem). */
    public function deleteMessage(string $type, ?string $messageId): void
    {
        $channelId = config("discord.channels.$type");
        if ($channelId && $messageId) {
            $this->deleteFrom($channelId, $messageId);
        }
    }

    private function deleteFrom(string $channelId, string $messageId): void
    {
        $token = config('discord.token');
        if (! $token) {
            return;
        }
        try {
            Http::withToken($token, 'Bot')->timeout(5)
                ->delete("https://discord.com/api/v10/channels/{$channelId}/messages/{$messageId}");
        } catch (\Throwable $e) {
            Log::warning('[Discord] Falha a apagar mensagem: '.$e->getMessage());
        }
    }
}
