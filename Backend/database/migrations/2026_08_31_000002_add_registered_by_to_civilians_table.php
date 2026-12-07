<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Guarda o agente que registou o civil.
 *
 * Os civis registados por agentes fora da supervisão ficam a aguardar
 * validação; sem esta coluna não havia forma de avisar quem os registou
 * quando a supervisão decide.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('civilians', function (Blueprint $table) {
            $table->foreignId('registered_by')->nullable()->after('reviewed_by')
                ->constrained('officers')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('civilians', function (Blueprint $table) {
            $table->dropConstrainedForeignId('registered_by');
        });
    }
};
