<?php

namespace App\Http\Controllers;

use App\Models\PatrolReport;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class PatrolReportController extends Controller
{
    /**
     * Relatórios que o agente pode ver: os que criou e aqueles em que foi
     * acompanhante. A supervisão vê todos — o Painel de Comando depende disso
     * para os Logs de Patrulha e as estatísticas do efetivo.
     */
    public function index(Request $request)
    {
        $officer = $request->user();
        $query = PatrolReport::latest('entry_at')->limit(500);

        if (! $officer->isSupervision()) {
            $nome = mb_strtolower(trim($officer->name));
            $query->where(fn ($q) => $q
                ->where('officer_id', $officer->id)
                // Relatórios anteriores à coluna `officer_id`, ou cujo preenchimento
                // automático falhou, só podem ser reconhecidos pelo nome — sem isto
                // o autor deixava de ver os seus próprios relatórios.
                ->orWhereRaw('LOWER(TRIM(officer_name)) = ?', [$nome])
                ->orWhereRaw('LOWER(accompanied_by) LIKE ?', ['%'.$nome.'%']));
        }

        return $query->get();
    }

    public function store(Request $request)
    {
        $data = $this->rules($request);

        // O autor vem sempre da sessão: sem isto era possível submeter um
        // relatório em nome de outro agente.
        $officer = $request->user();
        $data['officer_id'] = $officer->id;
        $data['officer_name'] = $officer->name;

        $report = PatrolReport::create($data);
        $this->notify($data);

        return response()->json($report, 201);
    }

    /** Editar é exclusivo de quem criou o relatório. */
    public function update(Request $request, PatrolReport $patrolReport)
    {
        $this->authorizeOwner($request, $patrolReport);

        $data = $this->rules($request);
        // O autor não muda numa edição.
        unset($data['officer_id'], $data['officer_name']);
        $patrolReport->update($data);

        return $patrolReport;
    }

    /** Apagar é exclusivo de quem criou o relatório. */
    public function destroy(Request $request, PatrolReport $patrolReport)
    {
        $this->authorizeOwner($request, $patrolReport);
        $patrolReport->delete();

        return response()->noContent();
    }

    /**
     * Só o autor mexe no relatório. A supervisão também, para poder corrigir
     * ou remover registos do efetivo a partir do Painel de Comando.
     *
     * Nos relatórios antigos, anteriores à coluna `officer_id`, cai-se para a
     * comparação pelo nome.
     */
    private function authorizeOwner(Request $request, PatrolReport $report): void
    {
        $officer = $request->user();
        if ($officer->isSupervision()) {
            return;
        }

        $isOwner = $report->officer_id
            ? $report->officer_id === $officer->id
            : mb_strtolower(trim($report->officer_name)) === mb_strtolower(trim($officer->name));

        if (! $isOwner) {
            abort(403, 'Só o agente que criou o relatório o pode editar ou apagar.');
        }
    }

    /** @return array<string,mixed> */
    private function rules(Request $request): array
    {
        return $request->validate([
            'officer_name' => ['nullable', 'string', 'max:120'], // ignorado: vem da sessão
            'entry_at' => ['required', 'date'],
            'exit_at' => ['required', 'date'],
            'patrol_type' => ['required', 'string', 'max:60'],
            'zone' => ['nullable', 'string', 'max:120'],
            'zone_x' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'zone_y' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'vehicles' => ['nullable', 'string', 'max:255'],
            'accompanied_by' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
        ]);
    }

    /** @param  array<string,mixed>  $data */
    private function notify(array $data): void
    {
        $entrada = Carbon::parse($data['entry_at'])->format('d/m/Y H:i');
        $saida = Carbon::parse($data['exit_at'])->format('H:i');
        $zona = ! empty($data['zone']) ? "\n**Zona:** {$data['zone']}" : '';
        $acomp = ! empty($data['accompanied_by']) ? "\n**Acompanhado por:** {$data['accompanied_by']}" : '';

        // O acompanhante fica a saber que foi incluído no relatório de outro agente.
        app(Notifier::class)->toNames(
            array_map('trim', explode(',', (string) ($data['accompanied_by'] ?? ''))),
            'patrulha', 'Foste incluído num relatório de patrulha',
            "{$data['officer_name']} registou uma patrulha em que acompanhaste.", 'patrol');

        app(DiscordNotifier::class)->send('patrol', 'Novo relatório de patrulha',
            "**Agente:** {$data['officer_name']}\n**Tipo:** {$data['patrol_type']}\n**Turno:** {$entrada} → {$saida}{$zona}{$acomp}");
    }
}
