<?php

namespace App\Http\Controllers;

use App\Support\Ranks;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

/**
 * Gera o link de entrada automática (SSO) no Portal Forense para o agente autenticado.
 * Só agentes (account:officer) chegam aqui.
 */
class ForenseHandoffController extends Controller
{
    public function redirect(Request $request)
    {
        $officer = $request->user();

        // Supervisão do DPVA (mesma regra do painel de comando) — pode eliminar
        // registos no Portal Forense.
        $isSupervisor = $officer->role === 'admin'
            || in_array($officer->rank ?? '', Ranks::COMMAND, true);

        // Troca servidor-a-servidor: pede um ticket de uso único ao Portal Forense.
        $resp = Http::withHeaders([
                'X-SSO-Secret' => config('services.forense.secret'),
                'Accept'       => 'application/json',
            ])
            ->timeout(5)
            ->post(rtrim(config('services.forense.url'), '/') . '/sso/handoff/create', [
                'source'        => 'DPVA',
                'badge'         => $officer->badge,
                'name'          => $officer->name,
                'rank'          => $officer->rank,
                'is_supervisor' => $isSupervisor,
            ]);

        abort_unless($resp->successful(), 502, 'Não foi possível contactar o Portal Forense.');

        $url = rtrim(config('services.forense.frontend'), '/')
             . '/?ticket=' . urlencode($resp->json('ticket'));

        return response()->json(['redirect' => $url]);
    }
}
