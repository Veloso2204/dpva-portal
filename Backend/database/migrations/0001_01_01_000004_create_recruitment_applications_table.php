<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recruitment_applications', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('civilian_id')->nullable(); // civil que se candidatou
            $table->string('civilian_name')->nullable();
            $table->string('full_name');
            $table->string('nss')->nullable();
            $table->unsignedTinyInteger('age')->nullable();
            $table->string('discord')->nullable();
            $table->string('education')->nullable();
            $table->text('motivations')->nullable();
            $table->text('experience')->nullable();
            $table->text('other')->nullable();
            $table->longText('psych_file')->nullable();  // Exame Psicotécnico (embutido)
            $table->longText('docs_file')->nullable();    // Documentos Complementares (opcional)
            $table->string('status')->default('Em Análise'); // Em Análise / Aprovada / Recusada
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recruitment_applications');
    }
};
