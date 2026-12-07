<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('training_events', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('description')->nullable();
            $table->dateTime('scheduled_at');
            $table->string('location')->nullable();
            $table->string('proposed_by');
            $table->string('status')->default('Sugerida'); // Sugerida / Aceite / Recusada
            $table->string('handled_by')->nullable();
            $table->json('participants')->nullable(); // agentes designados; ['TODOS'] = todos
            $table->json('attendance')->nullable();   // presença por agente
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('training_events');
    }
};
