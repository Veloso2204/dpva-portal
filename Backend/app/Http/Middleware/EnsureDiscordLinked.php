<?php

namespace App\Http\Middleware;

use App\Models\LegalProfessional;
use App\Models\Officer;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sem Discord ligado, a conta não usa o portal.
 *
 * O aviso no frontend era só um painel por cima da página: bastava apagá-lo
 * pelo inspetor do browser para andar à vontade pelo portal, porque o token
 * continuava a valer para toda a API. A obrigação tem de viver aqui, onde o
 * inspetor não chega.
 *
 * Vale para agentes e para os profissionais do foro — as notificações do
 * departamento dependem desta ligação nos dois casos.
 */
class EnsureDiscordLinked
{
    /** O mínimo para a conta se poder desbloquear (e sair). */
    private const ALLOWED = [
        'api/me',
        'api/logout',
        'api/change-password',
        'api/legal/change-password',
        'api/me/discord-id',
        'api/me/discord/link',
        'api/legal/me/discord/link',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $precisa = config('discord.required')
            && ($user instanceof Officer || $user instanceof LegalProfessional);

        if ($precisa && ! $user->discord_id && ! in_array($request->path(), self::ALLOWED, true)) {
            abort(403, 'Liga a tua conta de Discord antes de usares o portal.');
        }

        return $next($request);
    }
}
