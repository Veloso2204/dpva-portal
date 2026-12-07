<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Conversa e remarcação nas reuniões com cidadãos.
 *
 * A hora pedida raramente serve aos dois lados à primeira: qualquer um pode
 * propor outra e o outro responde. O evento do calendário fica guardado aqui
 * para poder ser desmarcado se a reunião cair.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('civilian_meetings', function (Blueprint $table) {
            $table->timestamp('proposed_at')->nullable();       // hora proposta em alternativa
            $table->string('proposed_by', 15)->nullable();      // Cidadão | Supervisão
            $table->string('proposed_by_name', 120)->nullable();
            $table->string('proposal_note', 255)->nullable();
            $table->unsignedBigInteger('training_event_id')->nullable();
        });

        Schema::create('civilian_meeting_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('civilian_meeting_id')->constrained('civilian_meetings')->cascadeOnDelete();
            $table->string('sender', 15);   // Cidadão | Supervisão
            $table->string('sender_name');
            $table->text('body')->nullable();
            $table->text('image_url')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('civilian_meeting_messages');
        Schema::table('civilian_meetings', function (Blueprint $table) {
            $table->dropColumn(['proposed_at', 'proposed_by', 'proposed_by_name', 'proposal_note', 'training_event_id']);
        });
    }
};
