<?php

namespace App\Models;

use App\Support\Auditoria;
use Illuminate\Database\Eloquent\Model;

/**
 * Uma linha do registo de atividade.
 *
 * O contexto (quem, IP, navegador, pedido) preenche-se sozinho ao criar — quem
 * regista só diz o quê. É o servidor que sabe quem está autenticado: o que o
 * browser disser sobre "quem fez" nunca conta.
 */
class AuditLog extends Model
{
    protected $fillable = [
        'actor', 'actor_type', 'actor_id', 'action', 'entity', 'entity_id', 'entity_label',
        'detail', 'changes', 'ip', 'user_agent', 'method', 'path', 'request_id',
    ];

    protected $casts = [
        'changes' => 'array',
    ];

    protected static function booted(): void
    {
        static::creating(function (AuditLog $log) {
            foreach (Auditoria::contexto() as $campo => $valor) {
                if ($log->getAttribute($campo) === null) {
                    $log->setAttribute($campo, $valor);
                }
            }
        });
    }
}
