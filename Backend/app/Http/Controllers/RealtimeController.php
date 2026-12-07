<?php

namespace App\Http\Controllers;

/**
 * Onde o portal se liga para receber avisos em tempo real.
 *
 * Vem do servidor, e não do build do Angular, para o endereço do Reverb se
 * poder mudar no Railway sem recompilar o frontend. A chave é pública por
 * natureza (vai para o browser); o segredo nunca sai daqui.
 */
class RealtimeController extends Controller
{
    public function show()
    {
        $reverb = config('broadcasting.connections.reverb');
        $ativo = config('broadcasting.default') === 'reverb' && ! empty($reverb['key']) && ! empty($reverb['public']['host']);

        return response()->json($ativo ? [
            'enabled' => true,
            'key' => $reverb['key'],
            'host' => $reverb['public']['host'],
            'port' => $reverb['public']['port'],
            'scheme' => $reverb['public']['scheme'],
        ] : ['enabled' => false]);
    }
}
