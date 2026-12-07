<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Enquanto a conta estiver marcada com 'must_change_password', só deixa passar
 * o mínimo necessário para definir a nova password.
 *
 * Sem isto a obrigação era apenas visual: os guards do Angular reencaminhavam
 * para /mudar-password, mas o token continuava a valer para toda a API — bastava
 * ignorar o frontend para usar o portal com a password inicial do seeder.
 */
class EnsurePasswordChanged
{
    /** Rotas que continuam acessíveis para a conta se poder desbloquear. */
    private const ALLOWED = [
        'api/me',
        'api/logout',
        'api/change-password',
        'api/civilian/change-password',
        'api/legal/change-password',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->must_change_password && ! in_array($request->path(), self::ALLOWED, true)) {
            abort(403, 'Tens de definir uma nova password antes de usar o portal.');
        }

        return $next($request);
    }
}
