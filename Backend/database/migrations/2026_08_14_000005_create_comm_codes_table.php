<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('comm_codes', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('position')->default(0);
            $table->string('category')->default('Códigos 10'); // agrupamento (Códigos 10, Alfabeto Fonético, Outros)
            $table->string('code');    // ex.: 10-80
            $table->string('meaning'); // ex.: Perseguição em curso
            $table->timestamps();
        });

        // Popula os códigos base logo na criação, para o deploy existente ficar com conteúdo.
        (new \Database\Seeders\CommCodeSeeder())->run();
    }

    public function down(): void
    {
        Schema::dropIfExists('comm_codes');
    }
};
