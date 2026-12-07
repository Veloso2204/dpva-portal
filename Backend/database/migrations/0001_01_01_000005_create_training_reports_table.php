<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('training_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trainee_id')->constrained('officers')->cascadeOnDelete();
            $table->string('trainee_name');
            $table->foreignId('fto_id')->constrained('officers')->cascadeOnDelete();
            $table->string('fto_name');
            $table->string('patrol');
            $table->dateTime('date');
            $table->json('scores');
            $table->text('summary')->nullable(); // { "Condução Tática": 4, ... }
            $table->text('strengths')->nullable();
            $table->text('improvements')->nullable();
            $table->enum('recommendation', ['Satisfatório', 'Necessita Melhorar', 'Não Recomendado'])->default('Satisfatório');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('training_reports');
    }
};
