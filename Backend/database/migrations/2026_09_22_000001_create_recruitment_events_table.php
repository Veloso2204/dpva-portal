<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Percurso de uma candidatura.
 *
 * A candidatura passa por várias fases — análise, entrevista, exame — e o que
 * interessa depois é saber por onde passou, quando e por decisão de quem. Sem
 * isto só restava o estado atual, sem memória do caminho.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recruitment_application_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('recruitment_application_id')
                ->constrained('recruitment_applications')
                ->cascadeOnDelete();
            $table->string('status', 40);
            $table->string('actor', 120)->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recruitment_application_events');
    }
};
