<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Número do artigo, para ordenar.
 *
 * O código é texto ("Art. 9.º"), e por texto o 10 vem antes do 2. O número
 * à parte mantém o Código Penal pela ordem em que foi escrito.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('penal_articles', function (Blueprint $table) {
            $table->unsignedSmallInteger('article_no')->nullable()->after('id')->index();
        });
    }

    public function down(): void
    {
        Schema::table('penal_articles', function (Blueprint $table) {
            $table->dropColumn('article_no');
        });
    }
};
