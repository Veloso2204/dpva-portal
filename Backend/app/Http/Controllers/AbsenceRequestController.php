<?php

namespace App\Http\Controllers;

use App\Models\AbsenceRequest;
use App\Models\Officer;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AbsenceRequestController extends Controller
{
    public function index()
    {
        return AbsenceRequest::orderByDesc('created_at')->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'officer_id' => ['nullable', 'integer'],
            'officer_name' => ['required', 'string', 'max:120'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
            'reason' => ['nullable', 'string'],
        ]);
        $data['status'] = 'Pendente';

        $pedido = AbsenceRequest::create($data);

        $de = Carbon::parse($pedido->start_date)->format('d/m/Y');
        $ate = Carbon::parse($pedido->end_date)->format('d/m/Y');
        app(Notifier::class)->toSupervision('ausencia', 'Novo pedido de ausência',
            "{$pedido->officer_name} · {$de} a {$ate}", 'calendar');

        return response()->json($pedido, 201);
    }

    public function update(Request $request, AbsenceRequest $absenceRequest)
    {
        $data = $request->validate([
            'status' => ['sometimes', 'in:Pendente,Aceite,Recusada'],
            'handled_by' => ['nullable', 'string', 'max:120'],
        ]);
        $statusBefore = $absenceRequest->status;
        $absenceRequest->update($data);

        // Quando a ausência é aceite, o bot anuncia no canal de ausências.
        if (($data['status'] ?? null) === 'Aceite' && $statusBefore !== 'Aceite') {
            $inicio = Carbon::parse($absenceRequest->start_date);
            $fim = Carbon::parse($absenceRequest->end_date);
            $ini = $inicio->format('d/m/Y');
            $termo = $fim->format('d/m/Y');
            $dias = $inicio->diffInDays($fim) + 1; // inclui o primeiro e o último dia
            $motivo = $absenceRequest->reason ?: '—';

            $agente = Officer::find($absenceRequest->officer_id);
            app(Notifier::class)->toOfficer($agente, 'ausencia', 'Pedido de ausência aceite',
                "{$ini} a {$termo} · {$dias} dia(s)", 'calendar');

            // Cartão no canal de ausências: o agente marcado e a duração, dentro
            // do embed. Só sai quando a supervisão aceita.
            $discord = app(DiscordNotifier::class);
            $fields = [];
            if ($f = $discord->mentionField('Agente', $agente && $agente->discord_id ? [$agente->discord_id] : [])) {
                $fields[] = $f;
            } else {
                $fields[] = ['name' => 'Agente', 'value' => $absenceRequest->officer_name, 'inline' => false];
            }
            $fields[] = ['name' => 'Datas', 'value' => "{$ini} a {$termo}", 'inline' => true];
            $fields[] = ['name' => 'Duração', 'value' => $dias.' dia'.($dias === 1 ? '' : 's'), 'inline' => true];
            $fields[] = ['name' => 'Motivo', 'value' => $motivo, 'inline' => false];

            $discord->send('absences', 'Ausência aceite', '', $fields, DiscordNotifier::GREEN);
        }

        return $absenceRequest;
    }

    public function destroy(AbsenceRequest $absenceRequest)
    {
        $absenceRequest->delete();

        return response()->noContent();
    }
}
