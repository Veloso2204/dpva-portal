<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('appointments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('impound_id')->constrained('impounded_vehicles')->cascadeOnDelete();
            $table->string('plate');
            $table->string('nss');
            $table->string('civilian_name');
            $table->dateTime('scheduled_at');
            $table->enum('status', ['Pendente', 'Confirmada', 'Concluída', 'Rejeitada'])->default('Pendente');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('appointments');
    }
};
