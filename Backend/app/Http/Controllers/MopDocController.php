<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * Manuais de operações alojados no Google Docs.
 *
 * O manual vivia escrito dentro do portal, o que obrigava a manter o mesmo
 * texto em dois sítios. Passa a ser o documento partilhado a mandar: o portal
 * mostra-o embutido e qualquer alteração feita no Docs aparece aqui sem mais
 * nada. A lista é gerida pela supervisão, que pode ter vários manuais.
 */
class MopDocController extends Controller
{
    private const CHAVE = 'mop_docs';

    /**
     * Sem manuais por defeito: a supervisão adiciona os links dos seus
     * documentos Google Docs no portal (Painel → Manuais).
     */
    private const DEFEITO = [];

    public function index()
    {
        return response()->json(self::lista());
    }

    public static function lista(): array
    {
        $bruto = Setting::where('key', self::CHAVE)->value('value');
        $lista = $bruto ? json_decode($bruto, true) : null;

        return is_array($lista) && $lista !== [] ? array_values($lista) : self::DEFEITO;
    }

    /** Grava a lista inteira. Só a supervisão mexe nos manuais. */
    public function update(Request $request)
    {
        abort_unless($request->user()->isSupervision(), 403, 'Só a supervisão gere os manuais.');

        $data = $request->validate([
            'docs' => ['required', 'array', 'max:12'],
            'docs.*.name' => ['required', 'string', 'max:60'],
            'docs.*.url' => ['required', 'url', 'max:500'],
        ], [
            'docs.*.url.url' => 'O endereço do manual tem de ser um link completo.',
        ]);

        $lista = collect($data['docs'])->map(fn ($d) => [
            'name' => trim($d['name']),
            'url' => trim($d['url']),
        ])->values();

        foreach ($lista as $d) {
            if (! str_contains($d['url'], 'docs.google.com/document/')) {
                throw ValidationException::withMessages([
                    'docs' => "\"{$d['name']}\" não é um link de um Google Docs.",
                ]);
            }
        }

        Setting::updateOrCreate(['key' => self::CHAVE], ['value' => json_encode($lista->all())]);

        return response()->json($lista->all());
    }
}
