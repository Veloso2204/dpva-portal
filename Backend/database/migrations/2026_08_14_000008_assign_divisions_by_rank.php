<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Alinha a divisão principal de cada agente com a sua patente:
     *  - Chefe / Comandante   -> Chefia
     *  - Tenente / Sargento   -> Supervisão
     *  - Coordenador          -> Coordenação
     *  - restantes patentes   -> Patrulha
     */
    public function up(): void
    {
        DB::table('officers')->whereIn('rank', ['Chefe', 'Comandante'])->update(['division' => 'Chefia']);
        DB::table('officers')->whereIn('rank', ['Tenente', 'Sargento'])->update(['division' => 'Supervisão']);
        DB::table('officers')->where('rank', 'Coordenador')->update(['division' => 'Coordenação']);
        DB::table('officers')->whereNotIn('rank', ['Chefe', 'Comandante', 'Tenente', 'Sargento', 'Coordenador'])->update(['division' => 'Patrulha']);
    }

    public function down(): void
    {
        // Sem reversão — a divisão passa a ser derivada da patente.
    }
};
