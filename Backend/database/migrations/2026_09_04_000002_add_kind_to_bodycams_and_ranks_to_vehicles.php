<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Tipo da gravação de bodycam e patentes autorizadas por viatura.
 *
 * O tipo decide quem vê a gravação — as de investigação abrem-se à Unidade de
 * Investigação. Na frota, cada viatura passa a dizer que patentes a podem
 * conduzir.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bodycams', function (Blueprint $table) {
            $table->string('kind', 30)->default('Incidente/Relatório')->after('officer_name');
            $table->string('title', 150)->nullable()->after('kind');
        });

        // As que já existem ficam com o tipo por omissão, coerente com o uso
        // que tinham: incidentes e relatórios de patrulha.
        DB::table('bodycams')->update(['kind' => 'Incidente/Relatório']);

        Schema::table('vehicles', function (Blueprint $table) {
            $table->json('allowed_ranks')->nullable()->after('unit');
        });
    }

    public function down(): void
    {
        Schema::table('bodycams', function (Blueprint $table) {
            $table->dropColumn(['kind', 'title']);
        });
        Schema::table('vehicles', function (Blueprint $table) {
            $table->dropColumn('allowed_ranks');
        });
    }
};
