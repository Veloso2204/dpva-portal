<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('uniform_entries', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('position')->default(0);
            $table->string('scope')->default('Unidade'); // Patente / Unidade
            $table->string('label'); // patente (ex.: Agente II) ou grupo/unidade (ex.: Tática, MIKE, Alpha)
            $table->text('body')->nullable(); // números das roupas de FiveM
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('uniform_entries');
    }
};
