<?php

// Registo de atividade (auditoria).
return [
    // Dias de histórico guardados. O comando `audit:prune` (no arranque do
    // contentor) apaga o que for mais antigo.
    'dias' => (int) env('AUDIT_RETENTION_DAYS', 30),

    // Registar também o que corre na consola (seeders, tinker, comandos).
    // Desligado: semear a base de dados gerava milhares de linhas sem interesse.
    'consola' => (bool) env('AUDIT_CONSOLE', false),
];
