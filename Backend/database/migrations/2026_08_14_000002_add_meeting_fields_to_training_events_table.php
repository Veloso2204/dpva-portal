<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('training_events', function (Blueprint $table) {
            if (! Schema::hasColumn('training_events', 'kind')) {
                $table->string('kind')->default('Formação')->after('id'); // Formação / Briefing / Reunião
            }
            if (! Schema::hasColumn('training_events', 'origin')) {
                $table->string('origin')->nullable()->after('handled_by'); // Agentes / Justiça (reuniões)
            }
            if (! Schema::hasColumn('training_events', 'legal_participants')) {
                $table->json('legal_participants')->nullable()->after('participants'); // cédulas do jurídico convidadas
            }
        });
    }

    public function down(): void
    {
        Schema::table('training_events', function (Blueprint $table) {
            foreach (['kind', 'origin', 'legal_participants'] as $col) {
                if (Schema::hasColumn('training_events', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
