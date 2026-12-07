<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Responsáveis de cada unidade.
 *
 * Guarda, por agente, o cargo que ocupa em cada unidade — por exemplo
 * {"Unidade de Trânsito": "Coordenador", "FTO": "Formador"}. Quem não consta
 * é membro simples, como até aqui.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('officers', function (Blueprint $table) {
            $table->json('unit_roles')->nullable()->after('units');
        });
    }

    public function down(): void
    {
        Schema::table('officers', function (Blueprint $table) {
            $table->dropColumn('unit_roles');
        });
    }
};
