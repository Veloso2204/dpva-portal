<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sugestões de promoção.
 *
 * A supervisão propõe uma subida de patente, cada membro vota uma vez e o
 * debate fica no fio de comentários da própria proposta.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('promotion_proposals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('officer_id')->constrained('officers')->cascadeOnDelete();
            $table->string('officer_name');
            $table->string('current_rank', 60);
            $table->string('proposed_rank', 60);
            $table->text('reason')->nullable();
            $table->string('status', 20)->default('Em Votação'); // Em Votação | Aprovada | Recusada
            $table->string('proposed_by');
            $table->string('decided_by')->nullable();
            $table->timestamps();
        });

        Schema::create('promotion_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('proposal_id')->constrained('promotion_proposals')->cascadeOnDelete();
            $table->foreignId('officer_id')->constrained('officers')->cascadeOnDelete();
            $table->string('officer_name');
            $table->string('vote', 10); // A favor | Contra
            $table->timestamps();

            $table->unique(['proposal_id', 'officer_id']); // um voto por pessoa
        });

        Schema::create('promotion_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('proposal_id')->constrained('promotion_proposals')->cascadeOnDelete();
            $table->foreignId('officer_id')->nullable()->constrained('officers')->nullOnDelete();
            $table->string('officer_name');
            $table->text('body');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('promotion_comments');
        Schema::dropIfExists('promotion_votes');
        Schema::dropIfExists('promotion_proposals');
    }
};
