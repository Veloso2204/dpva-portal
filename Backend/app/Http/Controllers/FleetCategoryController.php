<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Models\Vehicle;
use App\Support\Auditoria;
use App\Support\TempoReal;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * As etiquetas da frota — Patrulha, Interceção, Tático…
 *
 * Estavam fixas no código, o que obrigava a uma alteração de programa para
 * acrescentar um tipo de viatura novo. Agora vivem nas definições e a
 * supervisão gere-as no próprio portal.
 */
class FleetCategoryController extends Controller
{
    private const CHAVE = 'fleet_categories';

    /** As de origem, para quem nunca tiver mexido nisto. */
    private const DEFEITO = ['Patrulha', 'Interceção', 'SUV', 'Aéreo', 'Tático / SWAT'];

    public function index()
    {
        return response()->json(self::lista());
    }

    /** A lista guardada, ou a de origem enquanto não houver nenhuma. */
    public static function lista(): array
    {
        $bruto = Setting::where('key', self::CHAVE)->value('value');
        $lista = $bruto ? json_decode($bruto, true) : null;

        return is_array($lista) && $lista !== [] ? array_values($lista) : self::DEFEITO;
    }

    /**
     * Grava a lista inteira.
     *
     * As etiquetas renomeadas seguem em `renames` para as viaturas irem atrás
     * — sem isso, mudar o nome de uma etiqueta deixava as viaturas presas ao
     * nome antigo. E uma etiqueta ainda em uso não se apaga: dizemos quantas
     * viaturas a usam, para a supervisão as mudar primeiro.
     */
    public function update(Request $request)
    {
        $officer = $request->user();
        abort_unless($officer->isSupervision(), 403, 'Só a supervisão gere as etiquetas da frota.');

        $data = $request->validate([
            'categories' => ['required', 'array', 'min:1', 'max:30'],
            'categories.*' => ['required', 'string', 'max:40'],
            'renames' => ['nullable', 'array'],
        ]);

        $lista = collect($data['categories'])
            ->map(fn ($c) => trim($c))
            ->filter()
            ->values();

        if ($lista->duplicates()->isNotEmpty()) {
            throw ValidationException::withMessages([
                'categories' => 'Há etiquetas repetidas na lista.',
            ]);
        }

        // Primeiro os nomes novos, para a verificação de uso ser sobre a lista final.
        foreach ($data['renames'] ?? [] as $antigo => $novo) {
            $novo = trim((string) $novo);
            if ($novo !== '' && $novo !== $antigo) {
                Vehicle::where('category', $antigo)->update(['category' => $novo]);
                TempoReal::avisar('vehicles', [TempoReal::PUBLICO]);
                Auditoria::registar('Atualizou', 'Viatura da frota', "Etiqueta «{$antigo}» renomeada para «{$novo}» em todas as viaturas");
            }
        }

        $emUso = Vehicle::whereNotIn('category', $lista->all())
            ->selectRaw('category, count(*) as total')
            ->groupBy('category')
            ->pluck('total', 'category');

        if ($emUso->isNotEmpty()) {
            $texto = $emUso->map(fn ($n, $c) => "{$c} ({$n})")->implode(', ');
            throw ValidationException::withMessages([
                'categories' => "Ainda há viaturas nestas etiquetas: {$texto}. Muda-lhes a etiqueta antes de as apagar.",
            ]);
        }

        Setting::updateOrCreate(['key' => self::CHAVE], ['value' => json_encode($lista->all())]);

        return response()->json($lista->all());
    }
}
