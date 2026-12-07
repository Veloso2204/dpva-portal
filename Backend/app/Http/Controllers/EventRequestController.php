<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Civilian;
use App\Models\EventRequest;
use App\Models\EventRequestMessage;
use App\Models\Officer;
use App\Models\TrainingEvent;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use App\Support\Ranks;
use Illuminate\Http\Request;

/**
 * Pedidos de apoio policial a eventos e festas.
 *
 * O formulário do evento só abre com um código dado ao balcão: o cidadão pede
 * o código no portal, desloca-se ao departamento, um agente confirma-o e
 * dita-lho. Preenchido o plano, o pedido segue para a supervisão, que aprova —
 * e a aprovação põe o evento no calendário de todo o efetivo.
 */
class EventRequestController extends Controller
{
    public function index()
    {
        return EventRequest::latest('id')->limit(200)->get();
    }

    /** O cidadão pede o código de acesso ao formulário. */
    public function store(Request $request)
    {
        $civil = $request->user();

        $aberto = EventRequest::where('civilian_id', $civil->id)
            ->whereIn('status', [EventRequest::CODIGO_PEDIDO, EventRequest::CODIGO_EMITIDO])
            ->exists();
        abort_if($aberto, 422, 'Já tens um pedido de código à espera de atendimento no departamento.');

        $pedido = EventRequest::create([
            'civilian_id' => $civil->id,
            'civilian_name' => $civil->full_name,
            'nss' => $civil->nss,
            'status' => EventRequest::CODIGO_PEDIDO,
        ]);

        // Só quem está de serviço pode atender ao balcão — avisar o efetivo
        // inteiro por cada pedido de código seria ruído puro.
        $deServico = Officer::where('status', 'EM SERVIÇO')->pluck('name')->all();
        app(Notifier::class)->toNames($deServico, 'evento', 'Pedido de código para apoio a evento',
            "{$civil->full_name} · NSS {$civil->nss} — aguarda atendimento ao balcão", 'eventos');

        return response()->json($pedido->fresh(), 201);
    }

    /**
     * O agente confirma o atendimento e recebe o código para ditar.
     *
     * O código só aparece aqui, uma vez: fica guardado cifrado, como qualquer
     * segredo de curta duração.
     */
    public function issueCode(Request $request, EventRequest $eventRequest)
    {
        $officer = $request->user();
        abort_if(
            $officer->is_provisional || $officer->rank === Ranks::PROVISIONAL,
            403,
            'Só a partir de Agente I é possível confirmar estes pedidos.'
        );
        abort_unless(
            in_array($eventRequest->status, [EventRequest::CODIGO_PEDIDO, EventRequest::CODIGO_EMITIDO], true),
            422,
            'Este pedido já não está à espera de código.'
        );

        $codigo = $eventRequest->emitirCodigo($officer);

        AuditLog::create([
            'actor' => $officer->rank.' '.$officer->name,
            'action' => 'Emitiu código de evento',
            'entity' => 'Apoio a evento',
            'detail' => "{$eventRequest->civilian_name} · NSS {$eventRequest->nss}",
        ]);

        return [
            'code' => $codigo,
            'expires_at' => $eventRequest->fresh()->code_expires_at,
            'request' => $eventRequest->fresh(),
        ];
    }

    /** O cidadão escreve o código que lhe ditaram e desbloqueia o formulário. */
    public function unlock(Request $request, EventRequest $eventRequest)
    {
        $civil = $request->user();
        abort_unless($eventRequest->civilian_id === $civil->id, 403, 'Este pedido não é teu.');

        $data = $request->validate(['code' => ['required', 'string', 'size:6']]);

        if ($eventRequest->desbloqueado()) {
            return $eventRequest->fresh();
        }

        abort_unless($eventRequest->codigoUtilizavel(), 422,
            'Este código já não é válido. Pede um novo atendimento no departamento.');

        if (! $eventRequest->confereCodigo($data['code'])) {
            $eventRequest->increment('code_attempts');
            $restantes = EventRequest::MAX_TENTATIVAS - $eventRequest->fresh()->code_attempts;

            abort(422, $restantes > 0
                ? "Código errado. Restam {$restantes} tentativa(s)."
                : 'Código errado demasiadas vezes. Volta ao departamento para pedir outro.');
        }

        $eventRequest->update(['code_used_at' => now()]);

        return $eventRequest->fresh();
    }

    /** O cidadão preenche (ou corrige) o plano do evento e submete-o. */
    public function update(Request $request, EventRequest $eventRequest)
    {
        $civil = $request->user();
        abort_unless($eventRequest->civilian_id === $civil->id, 403, 'Este pedido não é teu.');
        abort_unless($eventRequest->desbloqueado(), 403,
            'O formulário só abre com o código dado no departamento.');
        abort_if(
            in_array($eventRequest->status, [EventRequest::APROVADO, EventRequest::RECUSADO], true),
            422,
            'Este pedido já foi decidido pela supervisão.'
        );

        $data = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'kind' => ['required', 'in:'.implode(',', EventRequest::KINDS)],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'location' => ['required', 'string', 'max:200'],
            'expected_people' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'contact' => ['nullable', 'string', 'max:60'],
            'plan' => ['required', 'string', 'max:8000'],
            'needs' => ['nullable', 'string', 'max:2000'],
            'photos' => ['nullable', 'array', 'max:6'],
            'photos.*' => ['string', 'max:4000000'],
        ], [
            'ends_at.after' => 'O fim do evento tem de ser depois do início.',
            'plan.required' => 'Descreve o plano do evento.',
        ]);

        $primeiraVez = $eventRequest->status !== EventRequest::PENDENTE;

        $eventRequest->update($data + [
            'status' => EventRequest::PENDENTE,
            'reference' => $eventRequest->reference ?: EventRequest::nextReference(),
        ]);

        if ($primeiraVez) {
            $quando = $eventRequest->fresh()->starts_at->format('d/m/Y H:i');
            app(Notifier::class)->toSupervision('evento', 'Pedido de apoio a evento',
                "{$eventRequest->title} · {$eventRequest->civilian_name} — {$quando}", 'eventos');

            app(DiscordNotifier::class)->send('calendar_staff', 'Pedido de apoio a evento', '', [
                ['name' => 'Ref.', 'value' => $eventRequest->fresh()->reference, 'inline' => true],
                ['name' => 'Data', 'value' => $quando, 'inline' => true],
                ['name' => 'Evento', 'value' => $eventRequest->title, 'inline' => false],
                ['name' => 'Requerente', 'value' => $eventRequest->civilian_name, 'inline' => false],
            ]);
        }

        return $eventRequest->fresh();
    }

    /** Conversa entre o cidadão que pediu e a supervisão que aprecia. */
    public function message(Request $request, EventRequest $eventRequest)
    {
        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:1000', 'required_without:image_url'],
            'image_url' => ['nullable', 'string', 'max:4000000'],
        ], [
            'body.required_without' => 'Escreve alguma coisa ou anexa uma imagem.',
        ]);

        $user = $request->user();

        if ($user instanceof Civilian) {
            abort_unless($eventRequest->civilian_id === $user->id, 403, 'Este pedido não é teu.');
            $quem = EventRequestMessage::CIDADAO;
            $nome = $user->full_name;
        } else {
            abort_unless($user->isSupervision(), 403, 'Só a supervisão fala neste pedido.');
            $quem = EventRequestMessage::SUPERVISAO;
            $nome = $user->rank.' '.$user->name;
        }

        EventRequestMessage::create([
            'event_request_id' => $eventRequest->id,
            'sender' => $quem,
            'sender_name' => $nome,
            'body' => $data['body'] ?? null,
            'image_url' => $data['image_url'] ?? null,
        ]);

        if ($quem === EventRequestMessage::CIDADAO) {
            app(Notifier::class)->toSupervision('evento', 'Nova mensagem num pedido de evento',
                "{$eventRequest->reference} · {$eventRequest->civilian_name}", 'eventos');
        }

        return $eventRequest->fresh();
    }

    /**
     * A supervisão decide.
     *
     * Aprovado, o evento entra no calendário de todo o efetivo e a autorização
     * passa a poder ser emitida, assinada pelo Chefe da Polícia.
     */
    public function review(Request $request, EventRequest $eventRequest)
    {
        $officer = $request->user();
        abort_unless($officer->isSupervision(), 403, 'Só a supervisão decide pedidos de apoio a eventos.');
        abort_unless($eventRequest->status === EventRequest::PENDENTE, 422, 'Este pedido já foi decidido.');

        $data = $request->validate([
            'status' => ['required', 'in:Aprovado,Recusado'],
            'decision_note' => ['nullable', 'string', 'max:1000', 'required_if:status,Recusado'],
        ], [
            'decision_note.required_if' => 'Explica ao requerente por que motivo o pedido foi recusado.',
        ]);

        $aprovado = $data['status'] === EventRequest::APROVADO;
        $chefe = Officer::where('rank', 'Chefe')->orderBy('id')->first();

        $eventRequest->update([
            'status' => $data['status'],
            'decision_note' => $data['decision_note'] ?? null,
            'reviewed_by' => $officer->rank.' '.$officer->name,
            'reviewed_at' => now(),
            // A autorização é assinada pelo Chefe da Polícia; não havendo Chefe
            // registado, responde quem aprovou.
            'signed_by' => $aprovado
                ? ($chefe ? 'Chefe '.$chefe->name : $officer->rank.' '.$officer->name)
                : null,
        ]);

        if ($aprovado) {
            $evento = TrainingEvent::create([
                'title' => 'Apoio a evento — '.$eventRequest->title,
                'description' => trim("Requerente: {$eventRequest->civilian_name}\n{$eventRequest->plan}"),
                'scheduled_at' => $eventRequest->starts_at,
                'location' => $eventRequest->location,
                'proposed_by' => $eventRequest->civilian_name,
                'status' => 'Aceite',
                'kind' => 'Evento',
                // Sem origem "Interna": essa fica reservada às reuniões entre
                // agentes, que só aparecem no calendário de quem foi convidado.
                // Um apoio a evento é para todo o efetivo ver.
                'participants' => ['TODOS'],
                'handled_by' => $officer->rank.' '.$officer->name,
            ]);
            $eventRequest->update(['training_event_id' => $evento->id]);

            $quando = $eventRequest->starts_at->format('d/m/Y H:i');
            app(Notifier::class)->toAll('evento', 'Apoio a evento aprovado',
                "{$eventRequest->title} · {$quando} — {$eventRequest->location}", 'calendar');

            $notifier = app(DiscordNotifier::class);
            $campos = [
                ['name' => 'Ref.', 'value' => $eventRequest->fresh()->reference, 'inline' => true],
                ['name' => 'Data', 'value' => $quando, 'inline' => true],
                ['name' => 'Local', 'value' => $eventRequest->location, 'inline' => false],
                ['name' => 'Requerente', 'value' => $eventRequest->civilian_name, 'inline' => false],
            ];
            if ($f = $notifier->mentionField('Efetivo', [], config('discord.roles.dpva'))) {
                $campos[] = $f;
            }
            $notifier->send('calendar', 'Apoio a evento aprovado — '.$eventRequest->title, '', $campos, DiscordNotifier::GREEN);
        }

        return $eventRequest->fresh();
    }

    /** O cidadão desiste antes de submeter; a supervisão limpa o registo. */
    public function destroy(Request $request, EventRequest $eventRequest)
    {
        $user = $request->user();

        if ($user instanceof Civilian) {
            abort_unless($eventRequest->civilian_id === $user->id, 403, 'Este pedido não é teu.');
            abort_if($eventRequest->status === EventRequest::PENDENTE, 422,
                'O pedido já está com a supervisão. Fala com ela pela conversa.');
            abort_if(
                in_array($eventRequest->status, [EventRequest::APROVADO, EventRequest::RECUSADO], true),
                422,
                'Este pedido já foi decidido.'
            );
        } else {
            abort_unless($user->isSupervision(), 403, 'Só a supervisão pode apagar estes pedidos.');
        }

        if ($eventRequest->training_event_id) {
            TrainingEvent::find($eventRequest->training_event_id)?->delete();
        }
        $eventRequest->delete();

        return response()->noContent();
    }
}
