<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Registo de atividade detalhado.
 *
 * Passa a guardar quem fez (tipo e id da conta), sobre que registo, o que
 * mudou campo a campo (antes → depois) e o contexto do pedido: IP, navegador,
 * método, caminho e um id que junta todas as linhas da mesma ação.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->text('detail')->nullable()->change();
            $table->string('actor_type', 20)->nullable()->after('actor');   // agente | civil | foro | visitante | sistema
            $table->unsignedBigInteger('actor_id')->nullable()->after('actor_type');
            $table->string('entity_id', 40)->nullable()->after('entity');
            $table->string('entity_label')->nullable()->after('entity_id');
            $table->json('changes')->nullable()->after('detail');           // { campo: { de, para } }
            $table->string('ip', 45)->nullable();
            $table->string('user_agent')->nullable();
            $table->string('method', 10)->nullable();
            $table->string('path')->nullable();
            $table->string('request_id', 36)->nullable();

            $table->index('created_at');
            $table->index(['entity', 'entity_id']);
            $table->index(['actor_type', 'actor_id']);
            $table->index('request_id');
        });
    }

    public function down(): void
    {
        Schema::table('audit_logs', function (Blueprint $table) {
            $table->dropIndex(['created_at']);
            $table->dropIndex(['entity', 'entity_id']);
            $table->dropIndex(['actor_type', 'actor_id']);
            $table->dropIndex(['request_id']);
            $table->dropColumn([
                'actor_type', 'actor_id', 'entity_id', 'entity_label', 'changes',
                'ip', 'user_agent', 'method', 'path', 'request_id',
            ]);
        });
    }
};
