<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Cargos do Departamento de Justiça.
 *
 * A coluna nasceu com dois valores — advogado e procurador — e o foro cresceu:
 * tem direção, juízes, ministério público, ordem dos advogados e a AFA. Os dois
 * valores antigos continuam aceites para não invalidar quem já está registado.
 */
return new class extends Migration
{
    private const CARGOS = "'Diretor', 'Vice-diretor', 'Juiz-Presidente', 'Juiz', 'Juiz de Apelação',
        'Procurador Geral', 'Procurador', 'Diretora da Ordem de Advogados', 'Advogado de Estado',
        'Diretor-AFA', 'Vice-diretor AFA', 'Auditor Fiscal', 'Advogado'";

    public function up(): void
    {
        DB::statement('ALTER TABLE legal_professionals DROP CONSTRAINT IF EXISTS legal_professionals_type_check');
        DB::statement('ALTER TABLE legal_professionals ADD CONSTRAINT legal_professionals_type_check
            CHECK (type::text = ANY (ARRAY['.self::CARGOS.']::text[]))');
    }

    public function down(): void
    {
        DB::statement('ALTER TABLE legal_professionals DROP CONSTRAINT IF EXISTS legal_professionals_type_check');
        DB::statement("ALTER TABLE legal_professionals ADD CONSTRAINT legal_professionals_type_check
            CHECK (type::text = ANY (ARRAY['Advogado', 'Procurador']::text[]))");
    }
};
