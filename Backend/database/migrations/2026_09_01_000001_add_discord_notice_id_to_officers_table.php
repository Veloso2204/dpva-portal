<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Guarda o último cartão de aviso enviado ao agente no Discord.
 *
 * Quando chega um aviso novo, o anterior é apagado — assim cada agente tem no
 * máximo um cartão no canal e o chat não enche.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('officers', function (Blueprint $table) {
            $table->string('discord_notice_id', 40)->nullable()->after('discord_id');
        });
    }

    public function down(): void
    {
        Schema::table('officers', function (Blueprint $table) {
            $table->dropColumn('discord_notice_id');
        });
    }
};
