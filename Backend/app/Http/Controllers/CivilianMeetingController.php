<?php

namespace App\Http\Controllers;

use App\Models\Civilian;
use App\Models\CivilianMeeting;
use App\Models\CivilianMeetingMessage;
use App\Models\TrainingEvent;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use Illuminate\Http\Request;

/**
 * Reuniões entre cidadãos e a supervisão.
 *
 * O cidadão pede; a reunião só fica marcada quando dois membros da supervisão
 * confirmarem que vão. Enquanto isso não acontecer, fica pendente.
 */
class CivilianMeetingController extends Controller
{
    /** O que o agente vê: tudo. O cidadão recebe as suas no arranque do portal. */
    public function index()
    {
        return CivilianMeeting::latest('preferred_at')->limit(200)->get();
    }

    /** Pedido feito pelo cidadão, no portal dele. */
    public function store(Request $request)
    {
        $civil = $request->user();

        $data = $request->validate([
            'subject' => ['required', 'string', 'max:150'],
            'reason' => ['nullable', 'string', 'max:2000'],
            'preferred_at' => ['required', 'date', 'after:now'],
            'location' => ['nullable', 'string', 'max:150'],
        ], [
            'preferred_at.after' => 'Escolhe uma data futura para a reunião.',
        ]);

        $reuniao = CivilianMeeting::create($data + [
            'civilian_id' => $civil->id,
            'civilian_name' => $civil->full_name,
            'nss' => $civil->nss,
            'status' => CivilianMeeting::PENDENTE,
            'attendees' => [],
        ]);

        $quando = $reuniao->preferred_at->format('d/m/Y H:i');
        app(Notifier::class)->toSupervision('reuniao', 'Cidadão pediu reunião',
            "{$reuniao->subject} · {$civil->full_name} — {$quando}", 'reunioes');

        app(DiscordNotifier::class)->send('calendar_staff', 'Pedido de reunião de cidadão', '', [
            ['name' => 'Cidadão', 'value' => $civil->full_name, 'inline' => true],
            ['name' => 'Data pedida', 'value' => $quando, 'inline' => true],
            ['name' => 'Assunto', 'value' => $reuniao->subject, 'inline' => false],
        ]);

        return response()->json($reuniao, 201);
    }

    /**
     * Um membro da supervisão diz que vai (ou desmarca).
     *
     * À segunda presença a reunião fica confirmada — é a regra que evita que
     * um cidadão fique com um encontro marcado com uma pessoa só.
     */
    public function attend(Request $request, CivilianMeeting $civilianMeeting)
    {
        $officer = $request->user();
        abort_unless($officer->isSupervision(), 403, 'Só a supervisão confirma presença nestas reuniões.');
        abort_if(
            in_array($civilianMeeting->status, [CivilianMeeting::RECUSADA, CivilianMeeting::CONCLUIDA], true),
            422,
            'Esta reunião já está fechada.'
        );

        $presencas = collect($civilianMeeting->attendees ?? []);
        $jaVai = $civilianMeeting->temPresenca($officer->id);

        $presencas = $jaVai
            ? $presencas->reject(fn ($a) => (int) ($a['id'] ?? 0) === $officer->id)->values()
            : $presencas->push(['id' => $officer->id, 'name' => $officer->name, 'rank' => $officer->rank]);

        $bastantes = $presencas->count() >= CivilianMeeting::MINIMO;
        $eraConfirmada = $civilianMeeting->status === CivilianMeeting::CONFIRMADA;

        $civilianMeeting->update([
            'attendees' => $presencas->all(),
            'status' => $bastantes ? CivilianMeeting::CONFIRMADA : CivilianMeeting::PENDENTE,
            'confirmed_at' => $bastantes ? ($civilianMeeting->confirmed_at ?? now()) : null,
        ]);

        // O calendário acompanha as presenças: entra quando a reunião fica de
        // pé, sai se alguém desmarcar e voltar a faltar gente.
        $this->sincronizarCalendario($civilianMeeting->fresh());

        // Só se avisa quando a reunião passa a estar de pé.
        if ($bastantes && ! $eraConfirmada) {
            $quando = $civilianMeeting->preferred_at->format('d/m/Y H:i');
            $nomes = $presencas->map(fn ($a) => $a['name'])->implode(', ');

            app(Notifier::class)->toSupervision('reuniao', 'Reunião com cidadão confirmada',
                "{$civilianMeeting->subject} · {$civilianMeeting->civilian_name} — {$quando}", 'reunioes');

            app(DiscordNotifier::class)->send('calendar', 'Reunião com cidadão confirmada', '', [
                ['name' => 'Cidadão', 'value' => $civilianMeeting->civilian_name, 'inline' => true],
                ['name' => 'Data', 'value' => $quando, 'inline' => true],
                ['name' => 'Presenças', 'value' => $nomes, 'inline' => false],
            ], DiscordNotifier::GREEN);
        }

        return $civilianMeeting->fresh();
    }

    /**
     * Põe (ou tira) a reunião do calendário dos agentes que vão.
     *
     * É uma reunião entre pessoas concretas, por isso entra como reunião
     * interna: aparece no calendário de quem confirmou presença, e não no de
     * todo o efetivo.
     */
    private function sincronizarCalendario(CivilianMeeting $reuniao): void
    {
        $confirmada = $reuniao->status === CivilianMeeting::CONFIRMADA;
        $nomes = collect($reuniao->attendees ?? [])->pluck('name')->all();

        if (! $confirmada) {
            if ($reuniao->training_event_id) {
                TrainingEvent::find($reuniao->training_event_id)?->delete();
                $reuniao->forceFill(['training_event_id' => null])->save();
            }

            return;
        }

        $dados = [
            'title' => 'Reunião com cidadão — '.$reuniao->civilian_name,
            'description' => trim("Assunto: {$reuniao->subject}\n".($reuniao->reason ?? '')),
            'scheduled_at' => $reuniao->preferred_at,
            'location' => $reuniao->location,
            'proposed_by' => $reuniao->civilian_name,
            'status' => 'Aceite',
            'kind' => 'Reunião',
            // Origem própria: é uma reunião de pessoas concretas, mas a presença
            // já foi dada na própria reunião — não se volta a confirmar aqui.
            'origin' => 'Cidadão',
            'participants' => $nomes,
        ];

        $evento = $reuniao->training_event_id
            ? TrainingEvent::find($reuniao->training_event_id)
            : null;

        if ($evento) {
            $evento->update($dados);
        } else {
            $evento = TrainingEvent::create($dados);
            $reuniao->forceFill(['training_event_id' => $evento->id])->save();
        }
    }

    /**
     * Propor outra hora.
     *
     * Falam os dois lados: o cidadão pediu uma hora que pode não servir à
     * supervisão, e ao contrário. Quem recebe a proposta aceita ou recusa.
     */
    public function propose(Request $request, CivilianMeeting $civilianMeeting)
    {
        $data = $request->validate([
            'proposed_at' => ['required', 'date', 'after:now'],
            'note' => ['nullable', 'string', 'max:255'],
        ], [
            'proposed_at.after' => 'Escolhe uma data futura.',
        ]);

        $user = $request->user();
        $doCidadao = $user instanceof Civilian;

        if ($doCidadao) {
            abort_unless($civilianMeeting->civilian_id === $user->id, 403, 'Esta reunião não é tua.');
        } else {
            abort_unless($user->isSupervision(), 403, 'Só a supervisão propõe horas nestas reuniões.');
        }
        abort_if(
            in_array($civilianMeeting->status, [CivilianMeeting::RECUSADA, CivilianMeeting::CONCLUIDA], true),
            422,
            'Esta reunião já está fechada.'
        );

        $civilianMeeting->update([
            'proposed_at' => $data['proposed_at'],
            'proposed_by' => $doCidadao ? CivilianMeetingMessage::CIDADAO : CivilianMeetingMessage::SUPERVISAO,
            'proposed_by_name' => $doCidadao ? $user->full_name : $user->rank.' '.$user->name,
            'proposal_note' => $data['note'] ?? null,
        ]);

        if ($doCidadao) {
            app(Notifier::class)->toSupervision('reuniao', 'Cidadão propôs outra hora',
                "{$civilianMeeting->subject} · ".$civilianMeeting->fresh()->proposed_at->format('d/m/Y H:i'), 'reunioes');
        }

        return $civilianMeeting->fresh();
    }

    /**
     * Responder à hora proposta.
     *
     * Aceite, passa a ser a hora da reunião — e o calendário vai atrás.
     */
    public function answerProposal(Request $request, CivilianMeeting $civilianMeeting)
    {
        $data = $request->validate(['accept' => ['required', 'boolean']]);

        $user = $request->user();
        $doCidadao = $user instanceof Civilian;
        $ladoDeQuemPropos = $civilianMeeting->proposed_by;

        abort_unless($civilianMeeting->proposed_at, 422, 'Não há nenhuma hora proposta.');
        // Responde o outro lado, não quem propôs.
        abort_if(
            ($doCidadao && $ladoDeQuemPropos === CivilianMeetingMessage::CIDADAO)
            || (! $doCidadao && $ladoDeQuemPropos === CivilianMeetingMessage::SUPERVISAO),
            422,
            'A proposta é tua — espera pela resposta do outro lado.'
        );
        if ($doCidadao) {
            abort_unless($civilianMeeting->civilian_id === $user->id, 403, 'Esta reunião não é tua.');
        } else {
            abort_unless($user->isSupervision(), 403, 'Só a supervisão responde a estas propostas.');
        }

        if ($data['accept']) {
            $civilianMeeting->update([
                'preferred_at' => $civilianMeeting->proposed_at,
                'proposed_at' => null,
                'proposed_by' => null,
                'proposed_by_name' => null,
                'proposal_note' => null,
            ]);
            $this->sincronizarCalendario($civilianMeeting->fresh());
        } else {
            $civilianMeeting->update([
                'proposed_at' => null,
                'proposed_by' => null,
                'proposed_by_name' => null,
                'proposal_note' => null,
            ]);
        }

        return $civilianMeeting->fresh();
    }

    /** O ponto de encontro, definido pela supervisão depois de a reunião estar de pé. */
    public function place(Request $request, CivilianMeeting $civilianMeeting)
    {
        $officer = $request->user();
        abort_unless($officer->isSupervision(), 403, 'Só a supervisão define o ponto de encontro.');

        $data = $request->validate([
            'location' => ['required', 'string', 'max:150'],
        ]);

        $civilianMeeting->update($data);
        $this->sincronizarCalendario($civilianMeeting->fresh());

        return $civilianMeeting->fresh();
    }

    /** Conversa da reunião: fala o cidadão que a pediu e a supervisão. */
    public function message(Request $request, CivilianMeeting $civilianMeeting)
    {
        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:1000', 'required_without:image_url'],
            'image_url' => ['nullable', 'string', 'max:4000000'],
        ], [
            'body.required_without' => 'Escreve alguma coisa ou anexa uma imagem.',
        ]);

        $user = $request->user();

        if ($user instanceof Civilian) {
            abort_unless($civilianMeeting->civilian_id === $user->id, 403, 'Esta reunião não é tua.');
            $quem = CivilianMeetingMessage::CIDADAO;
            $nome = $user->full_name;
        } else {
            abort_unless($user->isSupervision(), 403, 'Só a supervisão fala nestas reuniões.');
            $quem = CivilianMeetingMessage::SUPERVISAO;
            $nome = $user->rank.' '.$user->name;
        }

        CivilianMeetingMessage::create([
            'civilian_meeting_id' => $civilianMeeting->id,
            'sender' => $quem,
            'sender_name' => $nome,
            'body' => $data['body'] ?? null,
            'image_url' => $data['image_url'] ?? null,
        ]);

        if ($quem === CivilianMeetingMessage::CIDADAO) {
            app(Notifier::class)->toSupervision('reuniao', 'Nova mensagem num pedido de reunião',
                "{$civilianMeeting->subject} · {$civilianMeeting->civilian_name}", 'reunioes');
        }

        return $civilianMeeting->fresh();
    }

    /** A supervisão recusa ou dá a reunião por realizada. */
    public function answer(Request $request, CivilianMeeting $civilianMeeting)
    {
        $officer = $request->user();
        abort_unless($officer->isSupervision(), 403, 'Só a supervisão decide estas reuniões.');

        $data = $request->validate([
            'status' => ['required', 'in:Recusada,Concluída'],
            'decision_note' => ['nullable', 'string', 'max:1000', 'required_if:status,Recusada'],
        ], [
            'decision_note.required_if' => 'Explica ao cidadão por que motivo a reunião foi recusada.',
        ]);

        $civilianMeeting->update([
            'status' => $data['status'],
            'decision_note' => $data['decision_note'] ?? null,
            'closed_by' => $officer->rank.' '.$officer->name,
        ]);

        // Recusada ou realizada, deixa de fazer sentido no calendário.
        $this->sincronizarCalendario($civilianMeeting->fresh());

        return $civilianMeeting->fresh();
    }

    /** O cidadão desiste enquanto ninguém decidiu. */
    public function destroy(Request $request, CivilianMeeting $civilianMeeting)
    {
        $user = $request->user();

        if ($user instanceof Civilian) {
            abort_unless($civilianMeeting->civilian_id === $user->id, 403, 'Esta reunião não é tua.');
            abort_unless($civilianMeeting->status === CivilianMeeting::PENDENTE, 422,
                'A reunião já foi tratada pela supervisão.');
        } else {
            abort_unless($user->isSupervision(), 403, 'Só a supervisão pode apagar reuniões.');
        }

        if ($civilianMeeting->training_event_id) {
            TrainingEvent::find($civilianMeeting->training_event_id)?->delete();
        }
        $civilianMeeting->delete();

        return response()->noContent();
    }
}
