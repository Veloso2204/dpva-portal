<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Relatórios de FTO arquivados em vez de apagados.
 *
 * Quando o provisório passa a agente, os relatórios deixam de aparecer no
 * Portal FTO (a formação acabou), mas continuam na base de dados: são o
 * percurso de formação do agente e consultam-se no seu perfil.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('training_reports', function (Blueprint $table) {
            $table->timestamp('archived_at')->nullable()->after('recommendation')->index();
        });
    }

    public function down(): void
    {
        Schema::table('training_reports', function (Blueprint $table) {
            $table->dropColumn('archived_at');
        });
    }
};
