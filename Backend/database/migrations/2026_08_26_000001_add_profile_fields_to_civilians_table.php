<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Perfil do civil: data de nascimento, contacto e fotografia.
 * Colunas anuláveis — os registos existentes ficam intactos.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('civilians', function (Blueprint $table) {
            $table->date('birth_date')->nullable()->after('nss');
            $table->string('phone', 40)->nullable()->after('birth_date');
            $table->string('photo_url')->nullable()->after('phone');
        });
    }

    public function down(): void
    {
        Schema::table('civilians', function (Blueprint $table) {
            $table->dropColumn(['birth_date', 'phone', 'photo_url']);
        });
    }
};
