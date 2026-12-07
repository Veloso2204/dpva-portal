<?php

use App\Models\Civilian;
use App\Models\LegalProfessional;
use App\Models\Officer;
use Illuminate\Support\Facades\Broadcast;

/*
| Canais privados do tempo real.
|
| Os avisos só dizem "a coleção X mudou" — os dados vêm depois pelos endpoints
| de sempre. Ainda assim, cada um só ouve o que lhe diz respeito.
*/

// Todos os agentes.
Broadcast::channel('agentes', fn ($user) => $user instanceof Officer);

// Supervisão: candidaturas e o que só o comando vê.
Broadcast::channel('supervisao', fn ($user) => $user instanceof Officer && $user->isSupervision());

// Canal pessoal de cada agente: as suas notificações e os seus mandados.
Broadcast::channel('agente.{id}', fn ($user, int $id) => $user instanceof Officer && $user->id === $id);

// Profissionais do foro (validados).
Broadcast::channel('foro', fn ($user) => $user instanceof LegalProfessional && $user->status === 'Válido');

// O canal 'publico' não precisa de autorização (efetivo, alerta, notícias…).

// Cada civil ouve só o seu canal.
Broadcast::channel('civil.{id}', fn ($user, int $id) => $user instanceof Civilian && $user->id === $id);
