<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Links das gravações de bodycam submetidas pelos agentes (Medal, Outplayed…).
 *
 * O nome do agente fica em cópia para o registo sobreviver à saída do efetivo,
 * tal como acontece com as queixas e as apreensões.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bodycams', function (Blueprint $table) {
            $table->id();
            $table->foreignId('officer_id')->nullable()->constrained('officers')->nullOnDelete();
            $table->string('officer_name');           // cópia, para o histórico
            $table->string('url', 2000);              // link da gravação
            $table->boolean('has_incident')->default(false); // há ocorrência associada?
            $table->text('incident_note')->nullable();       // qual (texto livre)
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bodycams');
    }
};
