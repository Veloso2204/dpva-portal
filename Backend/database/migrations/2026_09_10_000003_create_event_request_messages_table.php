<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Conversa entre o cidadão que pede apoio ao evento e a supervisão. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_request_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_request_id')->constrained('event_requests')->cascadeOnDelete();
            $table->string('sender', 15);   // Cidadão | Supervisão
            $table->string('sender_name');
            $table->text('body')->nullable();
            $table->text('image_url')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_request_messages');
    }
};
