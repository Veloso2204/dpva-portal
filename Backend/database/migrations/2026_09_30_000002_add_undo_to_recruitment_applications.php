<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Anular um passo de uma candidatura.
 *
 * - `officer_id`: o agente que a aprovação criou. É o que permite desfazer uma
 *   aprovação por engano sem adivinhar, pelo nome, que agente remover.
 * - Nos eventos, `reverted_at` marca o passo que foi anulado e `kind`
 *   distingue uma passagem normal ('estado') da própria anulação ('anulacao').
 *   Nada se apaga do percurso: fica tudo à vista de quem o consultar.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('recruitment_applications', function (Blueprint $table) {
            $table->foreignId('officer_id')->nullable()->after('civilian_name')
                ->constrained('officers')->nullOnDelete();
        });

        Schema::table('recruitment_application_events', function (Blueprint $table) {
            $table->string('kind', 20)->default('estado')->after('status');
            $table->timestamp('reverted_at')->nullable()->after('note');
        });

        // Candidaturas já aprovadas: liga ao agente que a aprovação criou.
        // Só conta um agente com o mesmo nome criado no minuto da aprovação —
        // um homónimo que já existia não foi criado por ela.
        $aprovadas = DB::table('recruitment_applications')->where('status', 'Aprovada')->get(['id', 'full_name']);
        foreach ($aprovadas as $a) {
            $quando = DB::table('recruitment_application_events')
                ->where('recruitment_application_id', $a->id)
                ->where('status', 'Aprovada')
                ->orderByDesc('id')
                ->value('created_at');
            if (! $quando) {
                continue;
            }

            $agente = DB::table('officers')
                ->where('name', trim((string) $a->full_name))
                ->whereBetween('created_at', [
                    \Illuminate\Support\Carbon::parse($quando)->subMinute(),
                    \Illuminate\Support\Carbon::parse($quando)->addMinute(),
                ])
                ->value('id');

            if ($agente) {
                DB::table('recruitment_applications')->where('id', $a->id)->update(['officer_id' => $agente]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('recruitment_application_events', function (Blueprint $table) {
            $table->dropColumn(['kind', 'reverted_at']);
        });

        Schema::table('recruitment_applications', function (Blueprint $table) {
            $table->dropConstrainedForeignId('officer_id');
        });
    }
};
