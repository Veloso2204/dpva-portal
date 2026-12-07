<?php

use App\Models\Officer;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Limpa as unidades dos agentes: as unidades passaram a ser apenas
     * progressão de carreira. Remove valores de divisão (Chefia, Supervisão,
     * Coordenação, Patrulha) que ficaram na lista e normaliza rótulos antigos.
     */
    public function up(): void
    {
        $divisions = ['Chefia', 'Supervisão', 'Coordenação', 'Patrulha'];
        $rename = ['Tático' => 'Unidade Tática da Polícia', 'Tatico' => 'Unidade Tática da Polícia'];
        $valid = ['Unidade de Trânsito', 'Investigação', 'Unidade Tática da Polícia'];

        foreach (Officer::all() as $officer) {
            $units = is_array($officer->units) ? $officer->units : [];
            $clean = [];
            foreach ($units as $u) {
                $u = $rename[$u] ?? $u;
                if (in_array($u, $divisions, true)) {
                    continue; // divisão não é unidade
                }
                if (in_array($u, $valid, true) && ! in_array($u, $clean, true)) {
                    $clean[] = $u;
                }
            }
            if ($clean !== $units) {
                $officer->units = $clean;
                $officer->save();
            }
        }
    }

    public function down(): void
    {
        // Sem reversão.
    }
};
