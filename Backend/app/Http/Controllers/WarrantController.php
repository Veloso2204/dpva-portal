<?php

namespace App\Http\Controllers;

use App\Models\Officer;
use App\Models\Warrant;
use App\Models\WarrantMessage;
use App\Services\Notifier;
use App\Support\Auditoria;
use App\Support\Civilians;
use Illuminate\Http\Request;

/**
 * Pedidos de mandado.
 *
 * O agente instrui; a supervisão assina. Um agente só vê os seus — é matéria
 * de processo e não há razão para andar a ler os pedidos dos colegas.
 */
class WarrantController extends Controller
{
    public function index(Request $request)
    {
        $officer = $request->user();

        return Warrant::latest('id')
            ->when(! $officer->isSupervision(), fn ($q) => $q->where('officer_id', $officer->id))
            ->limit(200)
            ->get();
    }

    public function store(Request $request)
    {
        $data = $this->rules($request);
        $officer = $request->user();

        // Visado ainda por registar? Fica no registo de civis com o nome e o
        // NSS deste pedido — o mandado passa a apontar para uma ficha real.
        Civilians::garantir($data['subject_nss'] ?? null, $data['subject_name'] ?? null, $officer);

        $data['reference'] = Warrant::nextReference();
        $data['officer_id'] = $officer->id;
        $data['officer_name'] = $officer->rank.' '.$officer->name;
        $data['status'] = Warrant::PENDENTE;

        $mandado = Warrant::create($data);

        app(Notifier::class)->toSupervision('mandado', 'Pedido de mandado a aguardar assinatura',
            "{$mandado->reference} · {$mandado->kind} — {$mandado->subject_name}", 'admin:warrants');

        return response()->json($mandado, 201);
    }

    /**
     * A supervisão abriu o pedido: passa a "Em Análise".
     *
     * É o sinal de que alguém lhe pegou — o agente deixa de ficar sem saber
     * se o pedido está parado ou a ser visto.
     */
    public function open(Request $request, Warrant $warrant)
    {
        $officer = $request->user();
        Auditoria::registar('Consultou', 'Mandado', 'Abriu o pedido de mandado', [
            'entity_id' => (string) $warrant->id, 'entity_label' => $warrant->reference,
        ]);

        if ($officer->isSupervision() && $warrant->status === Warrant::PENDENTE) {
            $warrant->update(['status' => Warrant::EM_ANALISE]);

            app(Notifier::class)->toOfficer(
                Officer::find($warrant->officer_id),
                'mandado', 'O teu pedido de mandado está em análise',
                "{$warrant->reference} — {$officer->rank} {$officer->name} abriu o pedido.",
                'mandados');
        }

        return $warrant->fresh();
    }

    /**
     * Conversa do pedido.
     *
     * Falam o agente que o pediu e a supervisão — é onde se esclarecem as
     * dúvidas antes de assinar, sem ter de recusar o pedido para as fazer.
     */
    public function message(Request $request, Warrant $warrant)
    {
        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:1000', 'required_without:image_url'],
            'image_url' => ['nullable', 'string', 'max:4000000'],
        ], [
            'body.required_without' => 'Escreve alguma coisa ou anexa uma imagem.',
        ]);

        $officer = $request->user();
        $daSupervisao = $officer->isSupervision();
        abort_unless($daSupervisao || $warrant->officer_id === $officer->id, 403, 'Este mandado não é teu.');

        WarrantMessage::create([
            'warrant_id' => $warrant->id,
            'sender' => $daSupervisao ? WarrantMessage::SUPERVISAO : WarrantMessage::AGENTE,
            'sender_name' => $officer->rank.' '.$officer->name,
            'body' => $data['body'] ?? null,
            'image_url' => $data['image_url'] ?? null,
        ]);

        // O outro lado fica a saber que tem resposta.
        if ($daSupervisao) {
            app(Notifier::class)->toOfficer(Officer::find($warrant->officer_id),
                'mandado', 'Nova mensagem no teu pedido de mandado', $warrant->reference, 'mandados');
        } else {
            app(Notifier::class)->toSupervision('mandado', 'Nova mensagem num pedido de mandado',
                "{$warrant->reference} — {$officer->name}", 'mandados');
        }

        return $warrant->fresh();
    }

    /**
     * A supervisão assina ou recusa.
     *
     * Assinar é o que dá valor ao documento: fica lá o nome de quem assinou e
     * a data, e só a partir daí o agente o pode descarregar.
     */
    public function review(Request $request, Warrant $warrant)
    {
        $data = $request->validate([
            'status' => ['required', 'in:'.Warrant::APROVADO.','.Warrant::RECUSADO],
            'review_note' => ['nullable', 'string', 'max:500', 'required_if:status,'.Warrant::RECUSADO],
        ], [
            'review_note.required_if' => 'Para recusar tens de justificar.',
        ]);

        abort_unless(
            in_array($warrant->status, [Warrant::PENDENTE, Warrant::EM_ANALISE], true),
            422,
            'Este mandado já foi decidido.'
        );

        $officer = $request->user();
        $warrant->update([
            'status' => $data['status'],
            'reviewed_by' => $officer->rank.' '.$officer->name,
            'reviewed_at' => now(),
            'review_note' => $data['review_note'] ?? null,
        ]);

        $assinado = $data['status'] === Warrant::APROVADO;
        app(Notifier::class)->toOfficer(
            Officer::find($warrant->officer_id),
            'mandado',
            $assinado ? 'Mandado assinado' : 'Pedido de mandado recusado',
            $assinado
                ? "{$warrant->reference} — assinado por {$warrant->reviewed_by}"
                : ($warrant->review_note ?: $warrant->reference),
            'mandados');

        return $warrant->fresh();
    }

    /** Executado. A partir daqui, o autor ou a supervisão podem apagá-lo. */
    public function complete(Request $request, Warrant $warrant)
    {
        abort_unless($warrant->status === Warrant::APROVADO, 422, 'Só um mandado assinado pode ser dado como executado.');
        $this->apenasDono($request, $warrant);

        $officer = $request->user();
        $warrant->update([
            'status' => Warrant::CONCLUIDO,
            'completed_at' => now(),
            'completed_by' => $officer->rank.' '.$officer->name,
        ]);

        return $warrant->fresh();
    }

    /**
     * Só se apaga um mandado já executado, e só por quem o pediu ou pela
     * supervisão — um pedido por decidir não desaparece sem deixar rasto.
     */
    public function destroy(Request $request, Warrant $warrant)
    {
        // Só sai do registo depois de decidido — e só pela mão da supervisão,
        // que é quem responde pelo arquivo dos mandados.
        abort_unless(
            in_array($warrant->status, [Warrant::APROVADO, Warrant::RECUSADO, Warrant::CONCLUIDO], true),
            422,
            'Um mandado só pode ser apagado depois de decidido.'
        );
        abort_unless($request->user()->isSupervision(), 403, 'Só a supervisão pode apagar mandados.');

        $warrant->delete();

        return response()->noContent();
    }

    private function apenasDono(Request $request, Warrant $warrant): void
    {
        $officer = $request->user();
        abort_unless(
            $officer->isSupervision() || $warrant->officer_id === $officer->id,
            403,
            'Este mandado não é teu.'
        );
    }

    /** @return array<string,mixed> */
    private function rules(Request $request): array
    {
        return $request->validate([
            'subject_name' => ['required', 'string', 'max:120'],
            'subject_birth_date' => ['nullable', 'date', 'before:today'],
            'subject_nss' => ['nullable', 'string', 'max:40'],
            'kind' => ['required', 'in:'.implode(',', Warrant::KINDS)],
            'report_ref' => ['nullable', 'string', 'max:60'],
            'occurred_at' => ['required', 'date'],
            'location' => ['nullable', 'string', 'max:200'],
            'lat' => ['nullable', 'numeric', 'between:-90,90'],
            'lng' => ['nullable', 'numeric', 'between:-180,180'],
            'articles' => ['nullable', 'array', 'max:30'],
            'articles.*.code' => ['required', 'string', 'max:30'],
            'articles.*.title' => ['required', 'string', 'max:200'],
            'reason' => ['required', 'string', 'max:4000'],
            'evidence' => ['nullable', 'array', 'max:10'],
            'evidence.*' => ['string', 'max:4000000'],
        ]);
    }
}
