<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('complaints', function (Blueprint $table) {
            $table->id();
            $table->string('reference')->nullable()->unique(); // identificador público (QX-00001)
            $table->foreignId('civilian_id')->nullable()->constrained('civilians')->nullOnDelete();
            $table->string('registered_by')->nullable();        // agente que registou a queixa
            $table->string('civilian_name');
            $table->string('nss');
            $table->string('subject');
            $table->string('category')->nullable();
            $table->text('description')->nullable();
            $table->enum('status', ['Aberta', 'Em Análise', 'Resolvida'])->default('Aberta');
            $table->text('response')->nullable();      // resposta do agente
            $table->string('responded_by')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('complaints');
    }
};
