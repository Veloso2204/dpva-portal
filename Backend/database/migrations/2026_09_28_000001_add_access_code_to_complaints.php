<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A queixa passa a ser escrita pelo cidadão, com código dado ao balcão.
 *
 * O mesmo caminho que já existia no apoio a eventos: o cidadão pede o código,
 * um agente atende-o e dita-lho, e só então o formulário abre. Antes da queixa
 * estar escrita não há assunto nem descrição, por isso as duas colunas deixam
 * de ser obrigatórias.
 */
return new class extends Migration
{
    private const ESTADOS = "'Código pedido', 'Código emitido', 'Aberta', 'Em Análise', 'Resolvida'";

    public function up(): void
    {
        Schema::table('complaints', function (Blueprint $table) {
            $table->string('code_hash')->nullable();
            $table->timestamp('code_expires_at')->nullable();
            $table->string('code_issued_by', 120)->nullable();
            $table->timestamp('code_issued_at')->nullable();
            $table->timestamp('code_used_at')->nullable();
            $table->unsignedSmallInteger('code_attempts')->default(0);
        });

        DB::statement('ALTER TABLE complaints ALTER COLUMN subject DROP NOT NULL');

        DB::statement('ALTER TABLE complaints DROP CONSTRAINT IF EXISTS complaints_status_check');
        DB::statement('ALTER TABLE complaints ADD CONSTRAINT complaints_status_check
            CHECK (status::text = ANY (ARRAY['.self::ESTADOS.']::text[]))');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE complaints DROP CONSTRAINT IF EXISTS complaints_status_check');
        DB::statement("ALTER TABLE complaints ADD CONSTRAINT complaints_status_check
            CHECK (status::text = ANY (ARRAY['Aberta', 'Em Análise', 'Resolvida']::text[]))");

        Schema::table('complaints', function (Blueprint $table) {
            $table->dropColumn([
                'code_hash', 'code_expires_at', 'code_issued_by',
                'code_issued_at', 'code_used_at', 'code_attempts',
            ]);
        });
    }
};
