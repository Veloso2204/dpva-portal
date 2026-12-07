<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Alarga `settings.value` para texto.
 *
 * Guardava-se ali um valor curto por definição, mas a lista de etiquetas da
 * frota é um JSON que passa dos 255 caracteres com facilidade. Alargar não
 * mexe no que já lá está.
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement('ALTER TABLE settings ALTER COLUMN value TYPE text');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE settings ALTER COLUMN value TYPE varchar(255)');
    }
};
