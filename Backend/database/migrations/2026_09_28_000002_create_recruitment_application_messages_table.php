<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Conversa de uma candidatura.
 *
 * Entre o comando e o candidato há sempre coisas a combinar — a hora da
 * entrevista, um documento que falta. Sem isto passava tudo por fora do
 * portal e não ficava registo nenhum.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recruitment_application_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('recruitment_application_id')
                ->constrained('recruitment_applications')
                ->cascadeOnDelete();
            $table->string('sender', 20);        // Candidato | Departamento
            $table->string('sender_name', 120);
            $table->text('body')->nullable();
            $table->text('image_url')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('recruitment_application_messages');
    }
};
