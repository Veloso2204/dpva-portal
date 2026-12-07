<?php

use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Importa o quadro de efetivos de demonstração para a base de dados
     * existente, sem apagar as restantes tabelas. Idempotente.
     */
    public function up(): void
    {
        // Só importa numa base de dados já existente (com agentes). Numa base
        // nova e vazia, deixamos o db:seed tratar de tudo (frota, código penal,
        // unidades, etc.), para não saltar esses seeds.
        if (\App\Models\Officer::count() === 0) {
            return;
        }
        (new \Database\Seeders\RosterSeeder())->run();
    }

    public function down(): void
    {
        // Sem reversão.
    }
};
