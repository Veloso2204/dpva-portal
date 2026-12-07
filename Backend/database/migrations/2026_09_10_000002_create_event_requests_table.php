<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pedidos de apoio policial a eventos e festas.
 *
 * O formulário só abre com um código dado ao balcão por um agente: é isso que
 * garante que o cidadão se deslocou ao departamento antes de o preencher.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('event_requests', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 20)->nullable()->index();
            $table->unsignedBigInteger('civilian_id')->index();
            $table->string('civilian_name', 120);
            $table->string('nss', 40);

            // Código de acesso ao formulário, dado ao balcão.
            $table->string('code_hash')->nullable();
            $table->timestamp('code_expires_at')->nullable();
            $table->string('code_issued_by', 120)->nullable();
            $table->timestamp('code_issued_at')->nullable();
            $table->timestamp('code_used_at')->nullable();
            $table->unsignedTinyInteger('code_attempts')->default(0);

            // Dados do evento (preenchidos depois de desbloqueado).
            $table->string('title', 150)->nullable();
            $table->string('kind', 40)->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->string('location', 200)->nullable();
            $table->unsignedInteger('expected_people')->nullable();
            $table->string('contact', 60)->nullable();
            $table->text('plan')->nullable();
            $table->text('needs')->nullable();
            $table->json('photos')->nullable();

            $table->string('status', 20)->default('Código pedido');
            $table->string('reviewed_by', 120)->nullable();
            // Quem assina a autorização: o Chefe da Polícia à data da aprovação.
            $table->string('signed_by', 120)->nullable();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('decision_note')->nullable();
            $table->unsignedBigInteger('training_event_id')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_requests');
    }
};
