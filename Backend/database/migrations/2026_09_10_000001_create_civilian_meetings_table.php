<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Reuniões pedidas por cidadãos à supervisão.
 *
 * A reunião só fica marcada quando dois membros da supervisão confirmarem
 * presença — daí a lista de presenças viver aqui, e não numa tabela à parte.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('civilian_meetings', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('civilian_id')->index();
            $table->string('civilian_name', 120);
            $table->string('nss', 40);
            $table->string('subject', 150);
            $table->text('reason')->nullable();
            $table->timestamp('preferred_at');
            $table->string('location', 150)->nullable();
            $table->string('status', 20)->default('Pendente');
            $table->json('attendees')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->string('closed_by', 120)->nullable();
            $table->text('decision_note')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('civilian_meetings');
    }
};
