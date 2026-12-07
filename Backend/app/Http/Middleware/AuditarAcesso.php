<?php

namespace App\Http\Middleware;

use App\Support\Auditoria;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Regista o que não muda nenhum registo mas interessa saber:
 *
 * - nas rotas de entrada: quem entrou, quem falhou a password (e com que
 *   conta tentou) e quem foi travado por tentativas a mais;
 * - em todas as rotas: quem foi barrado (403) ou travado por pedidos a mais.
 *
 * Uso: middleware global da API; nas rotas de entrada com 'auditar:entrada'.
 */
class AuditarAcesso
{
    public function handle(Request $request, Closure $next, ?string $modo = null): Response
    {
        $response = $next($request);

        try {
            $modo === 'entrada' ? $this->entrada($request, $response) : $this->geral($request, $response);
        } catch (\Throwable $e) {
            report($e);
        }

        return $response;
    }

    private function entrada(Request $request, Response $response): void
    {
        $status = $response->getStatusCode();
        // Que conta se tentou usar (nunca a password).
        [$tipo, $campo, $rotuloCampo] = match (true) {
            $request->has('nss') => ['civil', 'nss', 'NSS'],
            $request->has('bar_number') => ['foro', 'bar_number', 'Cédula'],
            default => ['agente', 'username', 'Utilizador'],
        };
        $conta = mb_substr((string) $request->input($campo), 0, 120);
        $portal = ['agente' => 'Portal do agente', 'civil' => 'Portal do cidadão', 'foro' => 'Portal forense'][$tipo];

        if ($status === 200) {
            $dados = json_decode((string) $response->getContent(), true) ?: [];
            $u = $dados['officer'] ?? $dados['civilian'] ?? $dados['legal'] ?? [];
            $nome = match ($tipo) {
                'agente' => trim(($u['rank'] ?? '').' '.($u['name'] ?? '')),
                'foro' => trim(($u['type'] ?? '').' '.($u['full_name'] ?? '')),
                default => $u['full_name'] ?? $conta,
            };
            Auditoria::registar('Entrou', 'Sessão', "{$portal} · {$rotuloCampo}: {$conta}", [
                'actor' => $nome ?: $conta, 'actor_type' => $tipo, 'actor_id' => $u['id'] ?? null,
                'entity_label' => $portal,
            ]);

            return;
        }

        $motivo = match ($status) {
            401 => 'credenciais inválidas',
            403 => json_decode((string) $response->getContent(), true)['message'] ?? 'conta sem acesso',
            422 => 'dados em falta',
            429 => 'tentativas a mais — bloqueado temporariamente',
            default => "erro {$status}",
        };
        Auditoria::registar($status === 429 ? 'Bloqueado' : 'Falhou a entrada', 'Sessão',
            "{$portal} · {$rotuloCampo}: {$conta} · {$motivo}", [
                'actor' => $conta !== '' ? "{$conta} (não autenticado)" : 'Visitante',
                'actor_type' => 'visitante',
                'entity_label' => $portal,
            ]);
    }

    private function geral(Request $request, Response $response): void
    {
        $status = $response->getStatusCode();
        // As rotas de entrada têm registo próprio ('auditar:entrada').
        if (($status !== 403 && $status !== 429) || $request->is('api/login', 'api/civilian-login', 'api/legal-login')) {
            return;
        }
        $mensagem = json_decode((string) $response->getContent(), true)['message'] ?? null;
        Auditoria::registar($status === 403 ? 'Acesso negado' : 'Bloqueado', 'Pedido',
            trim($request->method().' /'.ltrim($request->path(), '/').($mensagem ? " · {$mensagem}" : '')));
    }
}
