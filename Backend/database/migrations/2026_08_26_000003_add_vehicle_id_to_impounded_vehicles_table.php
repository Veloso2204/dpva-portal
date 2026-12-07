<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Liga cada apreensão ao carro do registo automóvel (para o histórico e o contador). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('impounded_vehicles', function (Blueprint $table) {
            $table->foreignId('vehicle_id')->nullable()->after('owner_nss')
                ->constrained('civilian_vehicles')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('impounded_vehicles', function (Blueprint $table) {
            $table->dropConstrainedForeignId('vehicle_id');
        });
    }
};
