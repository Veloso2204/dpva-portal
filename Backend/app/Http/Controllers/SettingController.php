<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Support\Recrutamento;
use Illuminate\Http\Request;

class SettingController extends Controller
{
    /**
     * Devolve todas as definições como mapa key => value (público).
     *
     * Antes de responder confirma a janela do recrutamento: é aqui que ela se
     * fecha sozinha quando o prazo passa, sem precisar de agendador.
     */
    public function index()
    {
        Recrutamento::aberto();

        return Setting::all()->pluck('value', 'key');
    }

    /** Abre (ou fecha) as candidaturas, com prazo opcional. */
    public function recruitmentWindow(Request $request)
    {
        $data = $request->validate([
            'open' => ['required', 'boolean'],
            'closes_at' => ['nullable', 'date', 'after:now'],
        ], [
            'closes_at.after' => 'O prazo de fecho tem de ser no futuro.',
        ]);

        Recrutamento::gravar($data['open'], $data['closes_at'] ?? null);

        return response()->json(Recrutamento::janela());
    }

    /** Atualiza (ou cria) uma definição (protegido). */
    public function update(Request $request)
    {
        $data = $request->validate([
            'key' => ['required', 'string', 'max:60'],
            'value' => ['nullable', 'string', 'max:255'],
        ]);
        Setting::updateOrCreate(['key' => $data['key']], ['value' => $data['value']]);

        return response()->json(Setting::all()->pluck('value', 'key'));
    }
}
