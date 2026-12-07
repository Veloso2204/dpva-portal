<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pedidos de mandado.
 *
 * Um agente instrui o pedido; a supervisão aprova e, ao aprovar, assina o
 * documento. As provas ficam embutidas (data URL), como as restantes imagens
 * do portal, para sobreviverem aos deploys.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('warrants', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 30)->unique();      // MND-2026-0001
            $table->foreignId('officer_id')->nullable()->constrained('officers')->nullOnDelete();
            $table->string('officer_name');                 // quem pediu (cópia)

            // Visado
            $table->string('subject_name', 120);
            $table->date('subject_birth_date')->nullable();
            $table->string('subject_nss', 40)->nullable();

            $table->string('kind', 40);                     // Captura | Intimação/Intimidação | Prisão
            $table->string('report_ref', 60)->nullable();   // n.º de relatório/incidente, escrito à mão
            $table->dateTime('occurred_at');

            $table->string('location', 200)->nullable();
            $table->decimal('lat', 10, 6)->nullable();
            $table->decimal('lng', 10, 6)->nullable();

            $table->json('articles')->nullable();           // artigos do Código Penal
            $table->text('reason');
            $table->json('evidence')->nullable();           // imagens (data URL)

            $table->string('status', 20)->default('Pendente'); // Pendente|Aprovado|Recusado|Concluído
            $table->string('reviewed_by')->nullable();      // quem assinou
            $table->dateTime('reviewed_at')->nullable();
            $table->string('review_note', 500)->nullable();
            $table->dateTime('completed_at')->nullable();
            $table->string('completed_by')->nullable();

            $table->timestamps();
            $table->index(['status', 'officer_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('warrants');
    }
};
