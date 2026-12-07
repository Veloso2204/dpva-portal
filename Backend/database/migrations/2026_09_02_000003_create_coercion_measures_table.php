<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Medidas de coação aplicadas a cidadãos.
 *
 * Hoje só existe a apresentação periódica no departamento, mas a medida fica
 * com tipo próprio para poderem ser acrescentadas outras sem mudar a tabela.
 * Cada apresentação é registada à parte, para se ver quem faltou.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('coercion_measures', function (Blueprint $table) {
            $table->id();
            $table->foreignId('civilian_id')->nullable()->constrained('civilians')->nullOnDelete();
            $table->string('civilian_name');       // cópia, para o registo sobreviver ao civil
            $table->string('nss', 40);
            $table->string('kind', 60)->default('Apresentação periódica');
            $table->date('start_date');
            $table->date('end_date');
            $table->string('frequency', 30)->default('Diária');
            $table->string('process', 60)->nullable();   // n.º do processo judicial
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('Ativa'); // Ativa | Concluída | Revogada
            $table->string('created_by');                 // agente que aplicou
            $table->string('closed_by')->nullable();
            $table->timestamps();

            $table->index(['nss', 'status']);
        });

        Schema::create('coercion_checkins', function (Blueprint $table) {
            $table->id();
            $table->foreignId('measure_id')->constrained('coercion_measures')->cascadeOnDelete();
            $table->date('day');
            $table->string('registered_by');  // agente que confirmou a apresentação
            $table->string('note', 300)->nullable();
            $table->timestamps();

            $table->unique(['measure_id', 'day']); // uma apresentação por dia
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coercion_checkins');
        Schema::dropIfExists('coercion_measures');
    }
};
