<?php

use App\Http\Middleware\AuditarAcesso;
use App\Http\Middleware\EnsureAccountType;
use App\Http\Middleware\EnsureDiscordLinked;
use App\Http\Middleware\EnsurePasswordChanged;
use App\Http\Middleware\EnsureRank;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    // Tempo real: autorização dos canais privados com o token Sanctum da API.
    ->withBroadcasting(
        __DIR__.'/../routes/channels.php',
        ['prefix' => 'api', 'middleware' => ['api', 'auth:sanctum']],
    )
    ->withMiddleware(function (Middleware $middleware) {
        // Railway/Nginx terminam o TLS à frente — confiar no proxy para detetar HTTPS.
        $middleware->trustProxies(at: '*');

        // Limite geral de pedidos da API (limitador 'api' no AppServiceProvider).
        $middleware->throttleApi();

        // Registo de atividade: acessos negados e pedidos travados (em toda a
        // API — à frente do limitador, para ver os 429) e entradas no portal
        // (nas rotas de login, 'auditar:entrada').
        $middleware->prependToGroup('api', AuditarAcesso::class);

        // Autorização: o tipo de conta (agente/cidadão/jurídico) e a patente.
        $middleware->alias([
            'account' => EnsureAccountType::class,
            'rank' => EnsureRank::class,
            'password.changed' => EnsurePasswordChanged::class,
            'discord.linked' => EnsureDiscordLinked::class,
            'auditar' => AuditarAcesso::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
