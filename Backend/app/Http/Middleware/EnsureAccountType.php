<?php

namespace App\Http\Middleware;

use App\Models\Civilian;
use App\Models\LegalProfessional;
use App\Models\Officer;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restringe a rota a um ou mais tipos de conta.
 *
 * O guard 'sanctum' devolve o dono do token seja ele qual for — e civis e
 * profissionais jurídicos também recebem token no login. Sem esta verificação,
 * a sessão de um civil abria todas as rotas "protegidas" do portal.
 *
 * Uso: ->middleware('account:officer') | 'account:officer,civilian'
 *
 * O tipo 'civilian-any' aceita também o cidadão ainda por validar: é dele que
 * precisa a validação presencial por código, que existe exatamente para tirar
 * a conta desse estado.
 */
class EnsureAccountType
{
    /** Contas de civis/jurídicos só valem enquanto estiverem validadas. */
    private const VALID = 'Válido';

    public function handle(Request $request, Closure $next, string ...$types): Response
    {
        $user = $request->user();

        foreach ($types as $type) {
            $ok = match ($type) {
                'officer' => $user instanceof Officer,
                'civilian' => $user instanceof Civilian && $user->status === self::VALID,
                'civilian-any' => $user instanceof Civilian,
                'legal' => $user instanceof LegalProfessional && $user->status === self::VALID,
                default => false,
            };
            if ($ok) {
                return $next($request);
            }
        }

        abort(403, 'A tua conta não tem acesso a esta área.');
    }
}
