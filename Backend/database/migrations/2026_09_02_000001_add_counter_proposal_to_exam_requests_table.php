<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Contraproposta de data para o exame.
 *
 * O provisório propõe uma data; a supervisão, se não lhe der jeito, propõe
 * outra em vez de recusar o pedido. O provisório aceita ou volta a propor.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exam_requests', function (Blueprint $table) {
            $table->dateTime('counter_at')->nullable()->after('preferred_at');
            $table->string('counter_by')->nullable()->after('counter_at');
            $table->string('counter_note', 300)->nullable()->after('counter_by');
        });
    }

    public function down(): void
    {
        Schema::table('exam_requests', function (Blueprint $table) {
            $table->dropColumn(['counter_at', 'counter_by', 'counter_note']);
        });
    }
};
