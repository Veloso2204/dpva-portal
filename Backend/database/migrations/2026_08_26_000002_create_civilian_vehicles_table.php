<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Registo automóvel civil.
 *
 * Até aqui um "carro" só existia como evento de apreensão. Passa a ser uma
 * entidade própria: a matrícula é única, pode ter dono (civil) e observações,
 * e o histórico de apreensões liga-se a ela.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('civilian_vehicles', function (Blueprint $table) {
            $table->id();
            $table->string('plate')->unique();   // Matrícula
            $table->string('make')->nullable();  // Marca
            $table->string('model')->nullable(); // Modelo
            $table->string('color')->nullable(); // Cor
            // Dono. Fica a null enquanto não se souber de quem é o carro.
            $table->foreignId('owner_id')->nullable()->constrained('civilians')->nullOnDelete();
            $table->text('notes')->nullable();   // Observações
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('civilian_vehicles');
    }
};
