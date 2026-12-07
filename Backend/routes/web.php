<?php

use Illuminate\Support\Facades\Route;

/*
 | O Laravel serve a aplicação Angular (SPA) já compilada que está em /public.
 | Qualquer rota que NÃO comece por "api" devolve o index.html do Angular,
 | permitindo deep-links (ex.: /efetivo, /admin) funcionarem ao recarregar.
 */
Route::get('/{any}', function () {
    $index = public_path('index.html');
    abort_unless(file_exists($index), 404, 'Frontend ainda não foi compilado.');

    return response()->file($index);
})->where('any', '(?!api).*');
