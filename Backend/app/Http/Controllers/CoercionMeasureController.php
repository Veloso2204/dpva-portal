<?php

namespace App\Http\Controllers;

use App\Models\CoercionCheckin;
use App\Models\CoercionMeasure;
use App\Services\Notifier;
use App\Support\Civilians;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Medidas de coação.
 *
 * Os agentes aplicam e registam as apresentações; o Departamento de Justiça
 * (advogados e procuradores) consulta, mas não mexe.
 */
class CoercionMeasureController extends Controller
{
    public function index()
    {
        return CoercionMeasure::latest()->limit(300)->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'civilian_id' => ['nullable', 'integer', 'exists:civilians,id'],
            'civilian_name' => ['required', 'string', 'max:120'],
            'nss' => ['required', 'string', 'max:40'],
            'kind' => ['nullable', 'string', 'max:60'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'frequency' => ['nullable', 'string', 'max:30'],
            'process' => ['nullable', 'string', 'max:60'],
            'notes' => ['nullable', 'string'],
        ]);

        // Fica ligado à ficha do cidadão; se ele ainda não constar do registo,
        // é criado agora com o nome e o NSS que o agente escreveu.
        $data['civilian_id'] = $data['civilian_id']
            ?? Civilians::garantir($data['nss'], $data['civilian_name'], $request->user())?->id;
        $data['status'] = CoercionMeasure::ATIVA;
        $data['created_by'] = $request->user()->name;

        $medida = CoercionMeasure::create($data);

        app(Notifier::class)->toSupervision('coacao', 'Nova medida de coação',
            "{$medida->civilian_name} · {$medida->kind} até ".$medida->end_date->format('d/m/Y'), 'coacao');

        return response()->json($medida->fresh(), 201);
    }

    public function update(Request $request, CoercionMeasure $coercionMeasure)
    {
        $data = $request->validate([
            'end_date' => ['sometimes', 'date', 'after_or_equal:start_date'],
            'frequency' => ['nullable', 'string', 'max:30'],
            'process' => ['nullable', 'string', 'max:60'],
            'notes' => ['nullable', 'string'],
            'status' => ['sometimes', 'in:Ativa,Concluída,Revogada'],
        ]);

        if (isset($data['status']) && $data['status'] !== CoercionMeasure::ATIVA) {
            $data['closed_by'] = $request->user()->name;
        }
        $coercionMeasure->update($data);

        return $coercionMeasure->fresh();
    }

    public function destroy(CoercionMeasure $coercionMeasure)
    {
        $coercionMeasure->delete();

        return response()->noContent();
    }

    /**
     * Regista a apresentação do cidadão. Por omissão é hoje; repetir o mesmo
     * dia não duplica o registo.
     */
    public function checkin(Request $request, CoercionMeasure $coercionMeasure)
    {
        $data = $request->validate([
            'day' => ['nullable', 'date'],
            'note' => ['nullable', 'string', 'max:300'],
        ]);

        $dia = Carbon::parse($data['day'] ?? now())->toDateString();
        abort_if($coercionMeasure->status !== CoercionMeasure::ATIVA, 422, 'Esta medida já não está ativa.');

        CoercionCheckin::updateOrCreate(
            ['measure_id' => $coercionMeasure->id, 'day' => $dia],
            ['registered_by' => $request->user()->name, 'note' => $data['note'] ?? null],
        );

        return $coercionMeasure->fresh();
    }

    /** Apaga a apresentação de um dia (registo enganado). */
    public function removeCheckin(CoercionMeasure $coercionMeasure, string $day)
    {
        CoercionCheckin::where('measure_id', $coercionMeasure->id)
            ->whereDate('day', $day)->delete();

        return $coercionMeasure->fresh();
    }
}
