<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Alarga os tipos de pedido de apoio jurídico.
 *
 * A coluna nasceu como enum e o Postgres guardou-a com uma restrição de
 * verificação. Juntam-se os pedidos que envolvem o advogado privado do detido.
 */
return new class extends Migration
{
    private const TIPOS = "'Advogado', 'Procurador', 'Ambos', 'Advogado privado', 'Advogado privado e Procurador'";

    public function up(): void
    {
        DB::statement('ALTER TABLE legal_requests DROP CONSTRAINT IF EXISTS legal_requests_type_needed_check');
        DB::statement('ALTER TABLE legal_requests ADD CONSTRAINT legal_requests_type_needed_check
            CHECK (type_needed::text = ANY (ARRAY['.self::TIPOS.']::text[]))');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE legal_requests DROP CONSTRAINT IF EXISTS legal_requests_type_needed_check');
        DB::statement("ALTER TABLE legal_requests ADD CONSTRAINT legal_requests_type_needed_check
            CHECK (type_needed::text = ANY (ARRAY['Advogado', 'Procurador', 'Ambos']::text[]))");
    }
};
