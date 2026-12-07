<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Discord dos profissionais do foro.
 *
 * Passou a ser obrigatório: é por ali que o advogado privado é chamado quando
 * um agente o pede num pedido de apoio jurídico.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('legal_professionals', function (Blueprint $table) {
            $table->string('discord_id', 32)->nullable();
            $table->string('discord_notice_id', 32)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('legal_professionals', function (Blueprint $table) {
            $table->dropColumn(['discord_id', 'discord_notice_id']);
        });
    }
};
