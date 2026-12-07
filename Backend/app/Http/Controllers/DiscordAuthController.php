<?php

namespace App\Http\Controllers;

use App\Models\LegalProfessional;
use App\Models\Officer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;

class DiscordAuthController extends Controller
{
    /** Gera o URL de autorização do Discord para o agente autenticado. */
    public function linkUrl(Request $request)
    {
        return $this->url($request->user()->id, 'officer');
    }

    /** O mesmo, para um profissional do foro. */
    public function legalLinkUrl(Request $request)
    {
        return $this->url($request->user()->id, 'legal');
    }

    /**
     * URL de autorização para uma conta.
     *
     * O tipo viaja no estado cifrado porque o callback é o mesmo para os dois
     * portais e tem de saber onde gravar o ID.
     */
    private function url(int $id, string $tipo)
    {
        $clientId = config('discord.oauth.client_id');
        $redirect = config('discord.oauth.redirect_uri');

        if (! $clientId || ! $redirect) {
            return response()->json(['error' => 'A ligação por Discord ainda não está configurada.'], 400);
        }

        // Estado assinado (cifrado com a APP_KEY) — liga o callback a esta conta. Expira em 10 min.
        $state = Crypt::encryptString(json_encode([
            'id' => $id,
            'tipo' => $tipo,
            'exp' => now()->addMinutes(10)->timestamp,
        ]));

        $url = 'https://discord.com/oauth2/authorize?'.http_build_query([
            'client_id' => $clientId,
            'response_type' => 'code',
            'scope' => 'identify',
            'redirect_uri' => $redirect,
            'state' => $state,
            'prompt' => 'consent',
        ]);

        return response()->json(['url' => $url]);
    }

    /** Callback do Discord — troca o código, obtém o ID e grava-o no agente. */
    public function callback(Request $request)
    {
        $frontend = rtrim(config('app.url') ?? '', '/');
        $destino = '/agente';
        $back = fn (string $r) => redirect($frontend.$destino.'?discord='.$r);

        $code = $request->query('code');
        $state = $request->query('state');
        if (! $code || ! $state) {
            return $back('erro');
        }

        try {
            $data = json_decode(Crypt::decryptString($state), true);
        } catch (\Throwable $e) {
            return $back('erro');
        }
        if (($data['exp'] ?? 0) < now()->timestamp) {
            return $back('expirado');
        }
        // O foro volta ao portal dele, não ao dos agentes.
        $doForo = ($data['tipo'] ?? 'officer') === 'legal';
        if ($doForo) {
            $destino = '/juridico';
        }

        $conta = $doForo
            ? LegalProfessional::find($data['id'] ?? null)
            : Officer::find($data['id'] ?? null);
        if (! $conta) {
            return $back('erro');
        }

        try {
            $token = Http::asForm()->post('https://discord.com/api/oauth2/token', [
                'client_id' => config('discord.oauth.client_id'),
                'client_secret' => config('discord.oauth.client_secret'),
                'grant_type' => 'authorization_code',
                'code' => $code,
                'redirect_uri' => config('discord.oauth.redirect_uri'),
            ]);
            if (! $token->ok()) {
                return $back('erro');
            }
            $me = Http::withToken($token->json('access_token'))->get('https://discord.com/api/users/@me');
            if (! $me->ok()) {
                return $back('erro');
            }
            $conta->discord_id = $me->json('id');
            $conta->save();
        } catch (\Throwable $e) {
            return $back('erro');
        }

        return $back('ok');
    }
}
