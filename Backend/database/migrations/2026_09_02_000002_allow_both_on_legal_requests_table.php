<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Permite pedir advogado e procurador ao mesmo tempo.
 *
 * A coluna foi criada como enum, por isso não basta validar no controlador —
 * a restrição da base de dados tem de aceitar o valor novo.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return; // noutros motores a coluna aceita qualquer texto
        }
        DB::statement('ALTER TABLE legal_requests DROP CONSTRAINT IF EXISTS legal_requests_type_needed_check');
        DB::statement("ALTER TABLE legal_requests ADD CONSTRAINT legal_requests_type_needed_check
            CHECK (type_needed::text = ANY (ARRAY['Advogado'::text, 'Procurador'::text, 'Ambos'::text]))");
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'pgsql') {
            return;
        }
        DB::table('legal_requests')->where('type_needed', 'Ambos')->update(['type_needed' => 'Advogado']);
        DB::statement('ALTER TABLE legal_requests DROP CONSTRAINT IF EXISTS legal_requests_type_needed_check');
        DB::statement("ALTER TABLE legal_requests ADD CONSTRAINT legal_requests_type_needed_check
            CHECK (type_needed::text = ANY (ARRAY['Advogado'::text, 'Procurador'::text]))");
    }
};
