<?php

namespace App\Console\Commands;

use App\Services\DiscordNotifier;
use Illuminate\Console\Command;

class DiscordTest extends Command
{
    // Ex.: php artisan discord:test complaints
    //      php artisan discord:test agents --mention=123456789012345678
    protected $signature = 'discord:test {type=complaints : canal (complaints, patrol, impounds, appointments, calendar, civilians, fto, agents)} {--mention= : ID de Discord a mencionar}';

    protected $description = 'Envia uma notificação de teste para o canal do Discord indicado.';

    public function handle(DiscordNotifier $notifier): int
    {
        $type = $this->argument('type');
        $mention = $this->option('mention');
        $mentions = $mention ? [$mention] : [];

        $channel = config("discord.channels.$type");
        $token = config('discord.token');

        if (! $token) {
            $this->error('DISCORD_BOT_TOKEN não está definido.');

            return self::FAILURE;
        }
        if (! $channel) {
            $this->error("Canal '$type' não está configurado (DISCORD_CHANNEL_...).");

            return self::FAILURE;
        }

        $fields = [];
        if ($f = $notifier->mentionField('Agente', $mentions)) {
            $fields[] = $f;
        }
        $notifier->send($type, '✅ Teste de notificação', "Mensagem de teste para o canal **$type**. Se vês isto, está tudo a funcionar.", $fields);
        $this->info("Enviado para o canal '$type'.".($mention ? " Com menção a $mention." : ''));

        return self::SUCCESS;
    }
}
