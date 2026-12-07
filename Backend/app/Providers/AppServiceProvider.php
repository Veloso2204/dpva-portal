<?php

namespace App\Providers;

use App\Support\Auditoria;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        $this->configureRateLimiting();
        $this->registarAuditoria();
    }

    /**
     * Registo de atividade automático: toda a criação, alteração e eliminação
     * de um modelo da aplicação fica registada, com o que mudou.
     *
     * Escuta todos os modelos de uma vez, para um modelo novo não ficar de
     * fora por esquecimento. Atualizações em massa (query->update) não passam
     * por aqui — registam-se à mão onde existem.
     */
    private function registarAuditoria(): void
    {
        Event::listen('eloquent.created: *', fn (string $e, array $d) => Auditoria::modeloCriado($d[0]));
        Event::listen('eloquent.updated: *', fn (string $e, array $d) => Auditoria::modeloAtualizado($d[0]));
        Event::listen('eloquent.deleted: *', fn (string $e, array $d) => Auditoria::modeloEliminado($d[0]));
    }

    /**
     * Limites de pedidos da API.
     *
     * Sem isto não havia travão nenhum: como os utilizadores seguem o padrão
     * nome.apelido e o efetivo é público, era possível tentar passwords à
     * exaustão contra /login. Os endpoints públicos de registo também não
     * tinham limite de escrita.
     */
    private function configureRateLimiting(): void
    {
        // Uso normal da API — generoso, só trava abusos.
        //
        // A chave usa getKey() e não getAuthIdentifier(): os cidadãos e os
        // profissionais do foro autenticam-se com tokens Sanctum mas estendem
        // Model, não Authenticatable — getAuthIdentifier() não existe neles e
        // rebentava com 500 em todos os pedidos desses dois portais.
        // O tipo entra na chave para dois utilizadores de tabelas diferentes com
        // o mesmo id não partilharem o mesmo contador.
        RateLimiter::for('api', function (Request $request) {
            $user = $request->user();
            $chave = $user ? class_basename($user).':'.$user->getKey() : 'ip:'.$request->ip();

            return Limit::perMinute(120)->by($chave);
        });

        // Autenticação — por IP e por conta tentada, para não bastar trocar de IP.
        RateLimiter::for('login', fn (Request $request) => [
            Limit::perMinute(5)->by('ip:'.$request->ip()),
            Limit::perMinute(5)->by('id:'.strtolower((string) $request->input(
                $request->input('nss') !== null ? 'nss' : ($request->input('bar_number') !== null ? 'bar_number' : 'username')
            ))),
        ]);

        // Validação presencial por código: pela mesma razão do limitador 'api',
        // a chave não pode vir do utilizador autenticado — um cidadão não é
        // Authenticatable. Vai por conta quando há sessão, senão por IP.
        RateLimiter::for('validacao-codigo', function (Request $request) {
            $user = $request->user();
            $chave = $user ? class_basename($user).':'.$user->getKey() : 'ip:'.$request->ip();

            return Limit::perMinute(20)->by($chave);
        });

        // Escrita pública (registos, candidaturas, pedidos de reposição).
        RateLimiter::for('public-write', fn (Request $request) => Limit::perHour(10)->by($request->ip()));
    }
}
