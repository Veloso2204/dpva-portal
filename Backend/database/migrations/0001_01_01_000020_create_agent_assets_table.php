<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('agent_assets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('officer_id')->nullable()->constrained('officers')->nullOnDelete();
            $table->string('officer_name');            // snapshot patente + nome
            $table->string('kind');                    // Veículo / Arma / Equipamento
            $table->string('buyer');                   // Agente / Departamento
            $table->date('purchase_date')->nullable();
            $table->string('status')->default('Ativo'); // Ativo / Roubado / Perdido
            // Veículo
            $table->string('model')->nullable();
            $table->string('plate')->nullable();
            $table->string('unit')->nullable();
            // Arma
            $table->string('weapon_class')->nullable(); // I / II / III
            $table->string('serial')->nullable();       // arma + equipamento
            // Equipamento
            $table->string('gear_type')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('agent_assets');
    }
};
