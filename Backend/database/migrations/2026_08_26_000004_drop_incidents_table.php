<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Remove o módulo de Incidentes / Relatórios.
 *
 * A funcionalidade foi retirada da plataforma por completo — controlador,
 * modelo, rotas e as threads de fórum no Discord que lhe estavam associadas.
 * Esta migração fecha o ciclo apagando a tabela.
 *
 * Sem reversão: o `down()` recria a estrutura para não bloquear um rollback,
 * mas os registos não voltam.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('incidents');
    }

    public function down(): void
    {
        Schema::create('incidents', function (Blueprint $table) {
            $table->id();
            $table->char('type', 1);
            $table->string('ref_number', 40);
            $table->string('subject_name');
            $table->string('subject_nss', 40)->nullable();
            $table->json('crimes')->nullable();
            $table->json('agents')->nullable();
            $table->string('heaviest_crime')->nullable();
            $table->text('notes')->nullable();
            $table->string('created_by')->nullable();
            $table->string('thread_url')->nullable();
            $table->timestamps();
        });
    }
};
