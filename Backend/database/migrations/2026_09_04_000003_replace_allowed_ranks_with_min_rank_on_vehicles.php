<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A viatura passa a ter patente mínima, em vez de uma lista de patentes.
 *
 * O acesso é cumulativo: quem sobe de patente mantém as viaturas de baixo.
 * Uma lista dava a ideia errada — marcar Chefe e Tenente deixava o Sargento
 * de fora, e não é assim que a frota funciona.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vehicles', function (Blueprint $table) {
            $table->string('min_rank', 60)->nullable()->after('unit');
            $table->dropColumn('allowed_ranks');
        });
    }

    public function down(): void
    {
        Schema::table('vehicles', function (Blueprint $table) {
            $table->json('allowed_ranks')->nullable()->after('unit');
            $table->dropColumn('min_rank');
        });
    }
};
