<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pedido de apoio jurídico com os dados do processo.
 *
 * Era um pedido de duas linhas — quem pede e para quê. Passa a levar o detido,
 * o relatório ou incidente que lhe deu origem, os crimes imputados e, quando o
 * detido tem advogado privado, quem é. Ganha também conversa própria, para o
 * agente, a supervisão e o foro tratarem do caso no mesmo sítio.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('legal_requests', function (Blueprint $table) {
            $table->unsignedBigInteger('officer_id')->nullable();
            $table->string('reference', 20)->nullable()->index();

            $table->string('detainee_name', 120)->nullable();
            $table->string('detainee_nss', 40)->nullable();
            $table->unsignedBigInteger('detainee_id')->nullable();

            $table->string('record_kind', 20)->nullable();   // Relatório | Incidente
            $table->string('record_ref', 40)->nullable();
            $table->json('articles')->nullable();

            // Advogado privado do detido, escolhido entre os registados.
            $table->unsignedBigInteger('private_lawyer_id')->nullable();
            $table->string('private_lawyer_name', 120)->nullable();
        });

        Schema::create('legal_request_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('legal_request_id')->constrained('legal_requests')->cascadeOnDelete();
            $table->string('sender', 15);   // Agente | Supervisão | Jurídico
            $table->string('sender_name');
            $table->text('body')->nullable();
            $table->text('image_url')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('legal_request_messages');
        Schema::table('legal_requests', function (Blueprint $table) {
            $table->dropColumn([
                'officer_id', 'reference', 'detainee_name', 'detainee_nss', 'detainee_id',
                'record_kind', 'record_ref', 'articles', 'private_lawyer_id', 'private_lawyer_name',
            ]);
        });
    }
};
