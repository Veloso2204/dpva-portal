<?php

namespace App\Http\Controllers;

use App\Models\ExamRequest;
use App\Models\Officer;
use App\Models\TrainingReport;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use App\Support\Badges;
use App\Support\Ranks;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ExamRequestController extends Controller
{
    public function index()
    {
        return ExamRequest::latest()->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'officer_id' => ['nullable', 'integer'],
            'officer_name' => ['required', 'string', 'max:120'],
            'preferred_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
        ]);
        $data['status'] = 'Pendente';

        $pedido = ExamRequest::create($data);

        app(Notifier::class)->toSupervision('exame', 'Novo pedido de exame de progressão',
            $pedido->officer_name, 'admin:exams');

        return response()->json($pedido, 201);
    }

    /**
     * Resposta do provisório à data que a supervisão propôs: aceita (fica
     * agendado) ou propõe outra, e o pedido volta a ficar pendente.
     *
     * Vive fora do `update` porque quem responde é o próprio provisório, que
     * não tem — nem deve ter — acesso às rotas de comando.
     */
    public function answer(Request $request, ExamRequest $examRequest)
    {
        $data = $request->validate([
            'accept' => ['required', 'boolean'],
            'preferred_at' => ['nullable', 'date', 'required_if:accept,false'],
        ], [
            'preferred_at.required_if' => 'Indica a data que queres propor.',
        ]);

        $officer = $request->user();
        abort_unless($examRequest->officer_id === $officer->id, 403, 'Este exame não é teu.');
        abort_unless($examRequest->status === 'Contraproposta', 422, 'Não há nenhuma data por responder.');

        if ($data['accept']) {
            $examRequest->update([
                'status' => 'Agendado',
                'scheduled_at' => $examRequest->counter_at,
            ]);
            app(Notifier::class)->toSupervision('exame', 'Data de exame aceite',
                "{$examRequest->officer_name} aceitou ".$examRequest->counter_at?->format('d/m/Y H:i'), 'admin:exams');
        } else {
            $examRequest->update([
                'status' => 'Pendente',
                'preferred_at' => $data['preferred_at'],
                'counter_at' => null,
                'counter_by' => null,
                'counter_note' => null,
            ]);
            $quando = Carbon::parse($data['preferred_at'])->format('d/m/Y H:i');
            app(Notifier::class)->toSupervision('exame', 'Nova data proposta pelo agente',
                "{$examRequest->officer_name} propôs {$quando}", 'admin:exams');
        }

        return $examRequest->fresh();
    }

    public function update(Request $request, ExamRequest $examRequest)
    {
        $data = $request->validate([
            'status' => ['sometimes', 'in:Pendente,Contraproposta,Agendado,Recusado,Concluído'],
            'examiner' => ['nullable', 'string', 'max:120'],
            'counter_at' => ['nullable', 'date'],
            'counter_note' => ['nullable', 'string', 'max:300'],
            'scheduled_at' => ['nullable', 'date'],
            'handled_by' => ['nullable', 'string', 'max:120'],
            'result' => ['nullable', 'in:Aprovado,Reprovado'],
            // Reprovar sem dizer porquê deixa o agente sem saber o que corrigir.
            'result_note' => ['nullable', 'string', 'max:500', 'required_if:result,Reprovado'],
        ], [
            'result_note.required_if' => 'Para reprovar tens de justificar.',
        ]);

        // Contraproposta da supervisão: a data que sugere fica registada e o
        // provisório é avisado para aceitar ou propor outra.
        if (! empty($data['counter_at'])) {
            $data['counter_by'] = $request->user()->name;
            $data['status'] = 'Contraproposta';
        }

        // O resultado é de quem fez o exame — a chefia pode lançá-lo se o
        // examinador designado já cá não estiver.
        if (! empty($data['result'])) {
            $this->apenasExaminador($request, $examRequest);
            $data['status'] = 'Concluído';
        }

        $statusBefore = $examRequest->status;
        $examRequest->update($data);

        // Quando o exame fica Agendado, avisa o agente provisório (menção).
        if (($data['status'] ?? null) === 'Agendado' && $statusBefore !== 'Agendado') {
            $officer = Officer::find($examRequest->officer_id);
            $mention = $officer && $officer->discord_id ? [$officer->discord_id] : [];
            $quando = $examRequest->scheduled_at ? Carbon::parse($examRequest->scheduled_at)->format('d/m/Y H:i') : 'a definir';
            app(Notifier::class)->toOfficer(
                Officer::find($examRequest->officer_id),
                'exame', 'Exame de progressão agendado',
                $examRequest->examiner ? "Examinador: {$examRequest->examiner}" : null, 'exam');

            $notifier = app(DiscordNotifier::class);
            $fields = [
                ['name' => 'Data', 'value' => $quando, 'inline' => true],
                ['name' => 'Examinador', 'value' => $examRequest->examiner ?? '—', 'inline' => true],
            ];
            if ($f = $notifier->mentionField('Agente', $mention)) {
                $fields[] = $f;
            }
            $notifier->send('agents', 'Exame de progressão agendado',
                'O teu exame para Agente I foi agendado.', $fields);
        }

        if (! empty($data['counter_at'])) {
            $quando = Carbon::parse($data['counter_at'])->format('d/m/Y H:i');
            app(Notifier::class)->toOfficer(
                Officer::find($examRequest->officer_id),
                'exame', 'A supervisão propôs outra data para o teu exame',
                $quando.($examRequest->counter_note ? ' — '.$examRequest->counter_note : ''), 'exam');
        }

        // Resultado lançado: o agente fica a saber, com a justificação quando reprova.
        if (! empty($data['result'])) {
            $aprovado = $data['result'] === 'Aprovado';
            $agente = Officer::find($examRequest->officer_id);

            // Aprovado é aprovado: o provisório passa a Agente I, recebe o
            // indicativo livre da gama nova e a formação de campo dá-se por
            // terminada — os relatórios de FTO passam ao histórico do agente.
            $extra = '';
            if ($aprovado && $agente) {
                $novoIndicativo = Badges::nextFree('Agente I', $agente->id);

                $agente->update(array_filter([
                    'rank' => 'Agente I',
                    'is_provisional' => false,
                    'badge' => $novoIndicativo,
                ], fn ($v) => $v !== null));

                TrainingReport::arquivarDe($agente);

                $extra = $novoIndicativo
                    ? " · Passas a Agente I com o indicativo #{$novoIndicativo}"
                    : ' · Passas a Agente I (indicativo a atribuir pelo comando)';

                if (! $novoIndicativo) {
                    app(Notifier::class)->toSupervision('exame', 'Sem indicativo livre para Agente I',
                        "{$agente->name} passou no exame mas a gama 170-189 está cheia.", 'admin:officers');
                }
            }

            app(Notifier::class)->toOfficer(
                $agente,
                'exame',
                $aprovado ? 'Passaste no exame de progressão' : 'Não passaste no exame de progressão',
                $aprovado
                    ? (($examRequest->examiner ? "Examinador: {$examRequest->examiner}" : 'Exame concluído').$extra)
                    : $examRequest->result_note,
                'exam');
        }

        return $examRequest;
    }

    /**
     * Só o examinador designado lança o resultado; a chefia pode fazê-lo em
     * substituição, para o exame não ficar preso a alguém que saiu.
     */
    private function apenasExaminador(Request $request, ExamRequest $examRequest): void
    {
        $officer = $request->user();
        if (in_array($officer->rank ?? '', Ranks::MANAGE, true) || ($officer->role ?? '') === 'admin') {
            return;
        }

        $designado = mb_strtolower(trim((string) $examRequest->examiner));
        $meuNome = mb_strtolower(trim($officer->name));
        if ($designado === '' || ! str_contains($designado, $meuNome)) {
            abort(403, 'Só o examinador designado pode lançar o resultado deste exame.');
        }
    }

    public function destroy(ExamRequest $examRequest)
    {
        $examRequest->delete();

        return response()->noContent();
    }
}
