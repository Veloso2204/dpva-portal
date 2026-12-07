<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('legal_professionals', function (Blueprint $table) {
            $table->id();
            $table->string('full_name');
            $table->string('bar_number')->unique();
            $table->enum('type', ['Advogado', 'Procurador']);
            $table->string('password')->nullable();
            $table->enum('status', ['Pendente', 'Válido', 'Rejeitado'])->default('Pendente');
            $table->string('reviewed_by')->nullable();
            $table->boolean('must_change_password')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('legal_professionals');
    }
};
