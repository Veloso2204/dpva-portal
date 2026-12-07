<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mop_sections', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('position')->default(0);
            $table->string('title');
            $table->text('body')->nullable();
            $table->timestamps();
        });

        // Popula o manual logo na criação da tabela, para o deploy existente
        // ficar com o MOP sem precisar de re-seed completo da base de dados.
        (new \Database\Seeders\MopSeeder())->run();
    }

    public function down(): void
    {
        Schema::dropIfExists('mop_sections');
    }
};
