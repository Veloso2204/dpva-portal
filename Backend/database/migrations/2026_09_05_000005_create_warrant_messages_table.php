<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Conversa entre o agente que pediu o mandado e a supervisão que o aprecia. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('warrant_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('warrant_id')->constrained('warrants')->cascadeOnDelete();
            $table->string('sender', 15);   // Agente | Supervisão
            $table->string('sender_name');
            $table->text('body')->nullable();
            $table->text('image_url')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('warrant_messages');
    }
};
