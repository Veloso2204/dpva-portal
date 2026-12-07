<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Notificações do portal, dirigidas a um agente.
 *
 * Cada evento gera uma linha por destinatário — é o que permite a cada agente
 * marcar como lida e limpar as suas sem afetar as dos colegas.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('officer_id')->constrained('officers')->cascadeOnDelete();
            $table->string('kind', 40);              // agrupa por assunto (queixa, ausência…)
            $table->string('title');
            $table->string('body', 500)->nullable();
            $table->string('link', 200)->nullable(); // secção do portal a abrir
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            // A leitura é sempre "as minhas, mais recentes primeiro".
            $table->index(['officer_id', 'read_at']);
            $table->index(['officer_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
    }
};
