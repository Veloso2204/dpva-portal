<?php

use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Importa os códigos de comunicação reais do DPVA, substituindo os antigos.
     * Idempotente (o seeder verifica o 10-99B).
     */
    public function up(): void
    {
        (new \Database\Seeders\CommCodeSeeder())->run();
    }

    public function down(): void
    {
        // Sem reversão.
    }
};
