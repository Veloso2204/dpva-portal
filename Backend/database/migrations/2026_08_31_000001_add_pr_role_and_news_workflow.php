<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Função de Relações Públicas e circuito de aprovação das notícias.
 *
 * Um agente de RP escreve a notícia, que fica pendente até a supervisão a
 * confirmar. As notícias já existentes ficam publicadas, para não desaparecerem
 * da página inicial.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('officers', function (Blueprint $table) {
            $table->boolean('is_pr')->default(false)->after('is_fto');
        });

        Schema::table('news', function (Blueprint $table) {
            $table->string('status', 20)->default('Publicada')->after('author');
            $table->foreignId('submitted_by')->nullable()->after('status')
                ->constrained('officers')->nullOnDelete();
            $table->string('reviewed_by')->nullable()->after('submitted_by');
            $table->string('review_note', 500)->nullable()->after('reviewed_by');
        });

        // Tudo o que já estava no ar continua no ar.
        DB::table('news')->update(['status' => 'Publicada']);
    }

    public function down(): void
    {
        Schema::table('officers', fn (Blueprint $t) => $t->dropColumn('is_pr'));
        Schema::table('news', function (Blueprint $table) {
            $table->dropConstrainedForeignId('submitted_by');
            $table->dropColumn(['status', 'reviewed_by', 'review_note']);
        });
    }
};
