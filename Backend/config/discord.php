<?php

// Notificações do portal para o Discord (mensagens com botões enviadas via
// API do Discord, usando o token do bot). Deixa um canal vazio para desligar
// esse tipo de aviso. Os IDs dos canais obtêm-se com o Modo Programador ligado
// (clique direito no canal → Copiar ID do Canal).
return [
    'token' => env('DISCORD_BOT_TOKEN'),

    // Obriga cada conta a ligar o Discord antes de usar o portal. Desliga-se
    // (DISCORD_REQUIRED=false) para correr a demonstração localmente sem bot.
    'required' => filter_var(env('DISCORD_REQUIRED', true), FILTER_VALIDATE_BOOL),

    // OAuth2 — para o agente ligar a conta sem colar o ID.
    'oauth' => [
        'client_id' => env('DISCORD_CLIENT_ID'),
        'client_secret' => env('DISCORD_CLIENT_SECRET'),
        'redirect_uri' => env('DISCORD_REDIRECT_URI'),
    ],

    'channels' => [
        'patrol' => env('DISCORD_CHANNEL_PATROL'),        // relatórios de patrulha
        'complaints' => env('DISCORD_CHANNEL_COMPLAINTS'),    // queixas (novas e mudanças de estado)
        'impounds' => env('DISCORD_CHANNEL_IMPOUNDS'),      // veículos apreendidos
        'appointments' => env('DISCORD_CHANNEL_APPOINTMENTS'),  // levantamentos de viatura
        'calendar' => env('DISCORD_CHANNEL_CALENDAR'),      // eventos do calendário
        'civilians' => env('DISCORD_CHANNEL_CIVILIANS'),     // civis a aguardar validação
        'fto' => env('DISCORD_CHANNEL_FTO'),           // relatórios FTO de provisórios
        'agents' => env('DISCORD_CHANNEL_AGENTS'),        // avisos dirigidos a agentes (menção)
        'absences' => env('DISCORD_CHANNEL_ABSENCES'),      // férias/ausências aprovadas
        'calendar_staff' => env('DISCORD_CHANNEL_CALENDAR_STAFF'), // sugestões de formação (só cargos de comando veem)
        'legal' => env('DISCORD_CHANNEL_LEGAL'),          // pedidos de apoio jurídico
    ],

    // Cargos a mencionar (@). Obtém o ID em Definições do Servidor → Cargos.
    'roles' => [
        'dpva' => env('DISCORD_ROLE_DPVA'), // cargo geral do departamento (menção quando "todos")
        'lawyer' => env('DISCORD_ROLE_LAWYER'),         // advogados do quadro
        'prosecutor' => env('DISCORD_ROLE_PROSECUTOR'), // procuradores
    ],
];
