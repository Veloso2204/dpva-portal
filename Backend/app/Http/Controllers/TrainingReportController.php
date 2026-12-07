<?php

namespace App\Http\Controllers;

use App\Models\Officer;
use App\Models\TrainingReport;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use Illuminate\Http\Request;

class TrainingReportController extends Controller
{
    public function index()
    {
        return TrainingReport::active()->latest('date')->get();
    }

    /**
     * Percurso de formação de um agente: todos os relatórios, incluindo os
     * arquivados quando deixou de ser provisório.
     */
    public function forTrainee(Request $request, Officer $officer)
    {
        // São avaliações: veem-nas os FTO, a supervisão e o próprio agente.
        $quem = $request->user();
        abort_unless($quem->is_fto || $quem->isSupervision() || $quem->id === $officer->id, 403);

        return TrainingReport::where('trainee_id', $officer->id)->latest('date')->get();
    }

    public function store(Request $request)
    {
        $data = $this->rules($request);
        $data['trainee_name'] = Officer::find($data['trainee_id'])?->name ?? '';
        $data['fto_name'] = $data['fto_name'] ?? (Officer::find($data['fto_id'])?->name ?? '');

        $report = TrainingReport::create($data);

        app(Notifier::class)->toSupervision('fto', 'Novo relatório de provisório (FTO)',
            "{$report->trainee_name}, avaliado por {$report->fto_name}", 'rota:/fto');

        app(DiscordNotifier::class)->send('fto', 'Novo relatório de provisório (FTO)',
            "O agente **{$data['fto_name']}** submeteu um novo relatório do provisório (**{$data['trainee_name']}**).");

        return response()->json($report, 201);
    }

    public function show(TrainingReport $trainingReport)
    {
        return $trainingReport;
    }

    public function update(Request $request, TrainingReport $trainingReport)
    {
        $this->abortIfArchived($trainingReport);
        $trainingReport->update($this->rules($request));

        return $trainingReport;
    }

    public function destroy(TrainingReport $trainingReport)
    {
        $this->abortIfArchived($trainingReport);
        $trainingReport->delete();

        return response()->noContent();
    }

    /** O histórico de formação de um agente já formado não se altera. */
    private function abortIfArchived(TrainingReport $report): void
    {
        abort_if($report->archived_at !== null, 422,
            'Este relatório faz parte do histórico de formação e já não pode ser alterado.');
    }

    private function rules(Request $request): array
    {
        return $request->validate([
            'trainee_id' => ['required', 'exists:officers,id'],
            'trainee_name' => ['nullable', 'string', 'max:120'],
            'fto_id' => ['required', 'exists:officers,id'],
            'fto_name' => ['nullable', 'string', 'max:150'],
            'patrol' => ['required', 'string', 'max:120'],
            'date' => ['required', 'date'],
            'scores' => ['required', 'array'],
            'summary' => ['nullable', 'string'],
            'strengths' => ['nullable', 'string'],
            'improvements' => ['nullable', 'string'],
            'recommendation' => ['required', 'in:Satisfatório,Necessita Melhorar,Não Recomendado'],
        ]);
    }
}
