<?php

namespace App\Http\Controllers;

use App\Models\Civilian;
use App\Models\LegalProfessional;
use App\Models\Officer;
use App\Support\Auditoria;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Login com token (Sanctum). Valida username/password (hash) e devolve
     * um token de acesso pessoal a usar no cabeçalho Authorization: Bearer.
     */
    public function login(Request $request)
    {
        $data = $request->validate([
            'username' => ['required', 'string'], // aceita utilizador OU email
            'password' => ['required', 'string'],
        ]);

        $id = $data['username'];
        $officer = Officer::where('username', $id)->orWhere('email', $id)->first();

        if (! $officer || ! Hash::check($data['password'], $officer->password)) {
            return response()->json(['message' => 'Credenciais inválidas.'], 401);
        }

        $token = $officer->createToken('dpva-web')->plainTextToken;

        return response()->json([
            'ok' => true,
            'token' => $token,
            'officer' => $officer,
            'is_admin' => $officer->role === 'admin',
            'is_fto' => (bool) $officer->is_fto || $officer->role === 'admin',
        ]);
    }

    /**
     * Devolve o dono do token. O guard 'sanctum' aceita agentes, cidadãos e
     * profissionais do foro, por isso a resposta identifica o tipo de conta —
     * um civil nunca deve ser devolvido como se fosse um agente.
     */
    public function me(Request $request)
    {
        $user = $request->user();

        if ($user instanceof Civilian) {
            return response()->json(['type' => 'civilian', 'civilian' => $user]);
        }
        if ($user instanceof LegalProfessional) {
            return response()->json(['type' => 'legal', 'legal' => $user]);
        }

        return response()->json([
            'type' => 'officer',
            'officer' => $user,
            'is_admin' => $user->role === 'admin',
            'is_fto' => (bool) $user->is_fto || $user->role === 'admin',
        ]);
    }

    /** O próprio agente liga/atualiza o seu ID de Discord (para receber menções). */
    public function setDiscordId(Request $request)
    {
        $data = $request->validate([
            'discord_id' => ['nullable', 'string', 'regex:/^\d{5,25}$/'],
        ]);
        $officer = $request->user();
        $officer->discord_id = $data['discord_id'] ?? null;
        $officer->save();

        return response()->json($officer);
    }

    /** Logout — revoga o token atual. */
    public function logout(Request $request)
    {
        Auditoria::registar('Saiu', 'Sessão', 'Terminou a sessão');
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    /**
     * Mudança da própria password (limpa a obrigatoriedade de mudar).
     *
     * Exige a password atual, para que um token roubado do localStorage não
     * baste para tomar a conta em definitivo. A exceção é o primeiro acesso,
     * em que a password foi atribuída e acabou de ser usada para entrar.
     */
    public function changePassword(Request $request)
    {
        $officer = $request->user();

        // No primeiro acesso (ou depois de uma reposição pela chefia) não se pede
        // a password atual: o agente acabou de a usar para entrar e ela foi-lhe
        // atribuída, não escolhida.
        $primeiroAcesso = (bool) $officer->must_change_password;

        $data = $request->validate([
            'current_password' => [$primeiroAcesso ? 'nullable' : 'required', 'string'],
            'password' => ['required', 'string', 'min:8', 'max:120', 'different:current_password'],
        ]);

        if (! $primeiroAcesso && ! Hash::check($data['current_password'], $officer->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'A password atual não está correta.',
            ]);
        }
        $officer->password = $data['password']; // cast 'hashed' aplica o hash
        $officer->must_change_password = false;
        $officer->save();

        return response()->json($officer);
    }
}
