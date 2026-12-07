<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Marcações: quem as aceitou, a hora que o agente propõe e a conversa.
 *
 * O cidadão passa a saber com quem está a tratar, e o agente pode sugerir
 * outra hora em vez de rejeitar. O resto combina-se na conversa.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('appointments', function (Blueprint $table) {
            $table->foreignId('officer_id')->nullable()->after('status')->constrained('officers')->nullOnDelete();
            $table->string('officer_name')->nullable()->after('officer_id');
            $table->dateTime('counter_at')->nullable()->after('officer_name');
            $table->string('counter_note', 300)->nullable()->after('counter_at');
        });

        // O estado era um enum: precisa de aceitar a contraproposta.
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_status_check');
            DB::statement("ALTER TABLE appointments ADD CONSTRAINT appointments_status_check
                CHECK (status::text = ANY (ARRAY['Pendente'::text, 'Contraproposta'::text, 'Confirmada'::text, 'Concluída'::text, 'Rejeitada'::text]))");
        }

        Schema::create('appointment_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('appointment_id')->constrained('appointments')->cascadeOnDelete();
            $table->string('sender', 10);        // Agente | Cidadão
            $table->string('sender_name');
            $table->text('body');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('appointment_messages');

        if (DB::getDriverName() === 'pgsql') {
            DB::table('appointments')->where('status', 'Contraproposta')->update(['status' => 'Pendente']);
            DB::statement('ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_status_check');
            DB::statement("ALTER TABLE appointments ADD CONSTRAINT appointments_status_check
                CHECK (status::text = ANY (ARRAY['Pendente'::text, 'Confirmada'::text, 'Concluída'::text, 'Rejeitada'::text]))");
        }

        Schema::table('appointments', function (Blueprint $table) {
            $table->dropConstrainedForeignId('officer_id');
            $table->dropColumn(['officer_name', 'counter_at', 'counter_note']);
        });
    }
};
