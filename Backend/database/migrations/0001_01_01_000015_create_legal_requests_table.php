<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('legal_requests', function (Blueprint $table) {
            $table->id();
            $table->string('officer_name');
            $table->enum('type_needed', ['Advogado', 'Procurador']);
            $table->string('subject');
            $table->text('details')->nullable();
            $table->enum('status', ['Pendente', 'Aceite', 'Concluído'])->default('Pendente');
            $table->string('handled_by')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('legal_requests');
    }
};
