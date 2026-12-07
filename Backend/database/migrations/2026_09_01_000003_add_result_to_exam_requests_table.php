<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Resultado do exame de progressão.
 *
 * O examinador decide se o provisório passou; se reprovar, tem de justificar —
 * é essa justificação que o agente recebe.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exam_requests', function (Blueprint $table) {
            $table->string('result', 20)->nullable()->after('status');
            $table->string('result_note', 500)->nullable()->after('result');
        });
    }

    public function down(): void
    {
        Schema::table('exam_requests', function (Blueprint $table) {
            $table->dropColumn(['result', 'result_note']);
        });
    }
};
