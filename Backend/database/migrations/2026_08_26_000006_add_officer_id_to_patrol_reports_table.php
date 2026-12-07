<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Autor do relatório de patrulha por referência, não por nome.
 *
 * A permissão de editar/apagar é de quem o criou. Até aqui só existia o nome
 * em texto, que muda quando o efetivo é editado e faria o agente perder o
 * acesso aos seus próprios relatórios.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('patrol_reports', function (Blueprint $table) {
            $table->foreignId('officer_id')->nullable()->after('id')
                ->constrained('officers')->nullOnDelete();
        });

        // Preenche os já existentes cruzando pelo nome do agente.
        DB::statement('
            UPDATE patrol_reports pr
               SET officer_id = o.id
              FROM officers o
             WHERE pr.officer_id IS NULL
               AND LOWER(TRIM(pr.officer_name)) = LOWER(TRIM(o.name))
        ');
    }

    public function down(): void
    {
        Schema::table('patrol_reports', function (Blueprint $table) {
            $table->dropConstrainedForeignId('officer_id');
        });
    }
};
