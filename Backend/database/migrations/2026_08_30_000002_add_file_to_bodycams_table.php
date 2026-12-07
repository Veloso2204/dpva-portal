<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Bodycams passam a aceitar ficheiro de vídeo, além do link.
 *
 * A coluna `url` deixa de ser obrigatória: cada gravação é um link OU um
 * ficheiro carregado para o portal.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('bodycams', function (Blueprint $table) {
            $table->string('file_url', 2000)->nullable()->after('url');
            $table->string('file_name')->nullable()->after('file_url');
            $table->unsignedBigInteger('file_size')->nullable()->after('file_name'); // bytes
            $table->string('mime', 100)->nullable()->after('file_size');
        });

        // O link passa a ser opcional (quem carrega ficheiro não indica link).
        DB::statement('ALTER TABLE bodycams ALTER COLUMN url DROP NOT NULL');
    }

    public function down(): void
    {
        Schema::table('bodycams', function (Blueprint $table) {
            $table->dropColumn(['file_url', 'file_name', 'file_size', 'mime']);
        });
    }
};
