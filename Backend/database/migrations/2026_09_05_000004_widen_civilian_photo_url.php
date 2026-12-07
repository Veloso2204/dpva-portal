<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * A foto do cidadão passa a caber na coluna.
 *
 * O portal guarda as imagens embutidas (data URL), como nas notícias e nas
 * conversas, para sobreviverem aos deploys — e isso não entra em 255
 * caracteres.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE civilians ALTER COLUMN photo_url TYPE text');
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement("UPDATE civilians SET photo_url = NULL WHERE length(photo_url) > 255");
            DB::statement('ALTER TABLE civilians ALTER COLUMN photo_url TYPE varchar(255)');
        }
    }
};
