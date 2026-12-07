<?php

namespace App\Http\Middleware;

use App\Models\Officer;
use App\Support\Ranks;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Exige que o agente pertença a um grupo de patentes ('command', 'manage',
 * 'news'). Os administradores passam sempre.
 *
 * Uso: ->middleware('rank:manage')
 */
class EnsureRank
{
    public function handle(Request $request, Closure $next, string $group): Response
    {
        $officer = $request->user();

        if (! $officer instanceof Officer) {
            abort(403, 'Esta área é reservada a agentes do DPVA.');
        }
        if ($officer->role === 'admin') {
            return $next($request);
        }
        if (! in_array($officer->rank ?? '', Ranks::group($group), true)) {
            abort(403, 'Não tens patente para executar esta ação.');
        }

        return $next($request);
    }
}
