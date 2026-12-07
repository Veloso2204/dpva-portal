<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('impounded_vehicles', function (Blueprint $table) {
            $table->id();
            $table->string('make');        // Marca
            $table->string('model');       // Modelo
            $table->string('plate');       // Matrícula
            $table->string('color');       // Cor
            $table->text('reason');        // Motivo da apreensão
            $table->unsignedSmallInteger('seats')->default(4); // Lotação
            $table->string('officer');     // Agente responsável
            $table->dateTime('impounded_at'); // Data e hora da apreensão
            $table->dateTime('release_at');   // Data/hora em que pode ser desaprendida
            // Relação com o civil dono (opcional)
            $table->foreignId('owner_id')->nullable()->constrained('civilians')->nullOnDelete();
            $table->string('owner_name')->nullable();
            $table->string('owner_nss')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('impounded_vehicles');
    }
};
