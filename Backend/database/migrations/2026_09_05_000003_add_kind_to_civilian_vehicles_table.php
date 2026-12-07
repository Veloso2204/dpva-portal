<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Tipo de veículo do civil.
 *
 * Um motociclo pode circular sem chapa de matrícula; nesse caso a matrícula
 * deixa de o identificar e o registo passa a valer pelo dono e pelo modelo.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('civilian_vehicles', function (Blueprint $table) {
            $table->string('kind', 20)->default('Carro')->after('plate');
            $table->boolean('no_plate')->default(false)->after('kind');
        });

        DB::table('civilian_vehicles')->update(['kind' => 'Carro', 'no_plate' => false]);

        // Sem chapa, a matrícula pode repetir-se (fica um marcador interno),
        // por isso a unicidade deixa de poder ser absoluta.
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE civilian_vehicles DROP CONSTRAINT IF EXISTS civilian_vehicles_plate_unique');
            DB::statement('CREATE UNIQUE INDEX civilian_vehicles_plate_unique
                ON civilian_vehicles (plate) WHERE no_plate = false');
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('DROP INDEX IF EXISTS civilian_vehicles_plate_unique');
            DB::statement('ALTER TABLE civilian_vehicles ADD CONSTRAINT civilian_vehicles_plate_unique UNIQUE (plate)');
        }
        Schema::table('civilian_vehicles', function (Blueprint $table) {
            $table->dropColumn(['kind', 'no_plate']);
        });
    }
};
