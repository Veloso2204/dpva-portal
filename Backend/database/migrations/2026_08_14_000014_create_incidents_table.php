<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('incidents', function (Blueprint $table) {
            $table->id();
            $table->string('type', 1)->default('I');   // I = Incidente, R = Relatório
            $table->string('ref_number');               // # introduzido pelo agente (ID do MDT)
            $table->string('subject_name');
            $table->string('subject_nss')->nullable();
            $table->json('crimes')->nullable();          // artigos selecionados
            $table->string('heaviest_crime')->nullable();
            $table->text('notes')->nullable();
            $table->string('created_by');
            $table->string('thread_url')->nullable();    // link da thread criada no Discord
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('incidents');
    }
};
