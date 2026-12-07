<?php

namespace App\Console\Commands;

use App\Http\Controllers\AuditLogController;
use App\Models\AuditLog;
use Illuminate\Console\Command;

/**
 * Apaga o registo de atividade mais antigo que a validade (AUDIT_RETENTION_DAYS).
 *
 * O endpoint já esconde o que passou da validade; isto é o que liberta mesmo o
 * espaço. Corre no arranque do contentor (ver docker/entrypoint.sh), porque o
 * Railway não traz agendador.
 */
class PruneAuditLogs extends Command
{
    protected $signature = 'audit:prune {--days= : Dias a manter (por omissão, a validade do registo)}';

    protected $description = 'Apaga entradas do registo de atividade mais antigas que a validade definida.';

    public function handle(): int
    {
        $days = (int) ($this->option('days') ?: AuditLogController::retencao());
        $limite = now()->subDays($days);

        $apagados = AuditLog::where('created_at', '<', $limite)->delete();
        $this->info("[DPVA] Registo de atividade: {$apagados} entrada(s) anteriores a {$limite->toDateTimeString()} apagadas.");

        return self::SUCCESS;
    }
}
