<?php

namespace App\Http\Controllers;

use App\Models\Appointment;
use App\Models\AppointmentMessage;
use App\Models\Officer;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class AppointmentController extends Controller
{
    public function index()
    {
        return Appointment::latest('scheduled_at')->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'impound_id' => ['required', 'exists:impounded_vehicles,id'],
            'plate' => ['required', 'string', 'max:20'],
            'nss' => ['required', 'string', 'max:40'],
            'civilian_name' => ['required', 'string', 'max:120'],
            'scheduled_at' => ['required', 'date'],
        ]);
        $data['status'] = 'Pendente';

        $appointment = Appointment::create($data);

        $quando = Carbon::parse($data['scheduled_at'])->format('d/m/Y H:i');

        app(Notifier::class)->toSupervision('marcacao', 'Nova marcação de levantamento',
            "{$data['civilian_name']} · {$data['plate']} · {$quando}", 'appointments');

        $messageId = app(DiscordNotifier::class)->send('appointments', 'Nova marcação de levantamento de viatura', '', [
            ['name' => 'Matrícula', 'value' => $data['plate'], 'inline' => true],
            ['name' => 'Cidadão', 'value' => $data['civilian_name'], 'inline' => true],
            ['name' => 'Data', 'value' => $quando, 'inline' => false],
        ]);
        if ($messageId) {
            $appointment->forceFill(['discord_message_id' => $messageId])->save();
        }

        return response()->json($appointment, 201);
    }

    public function show(Appointment $appointment)
    {
        return $appointment;
    }

    public function update(Request $request, Appointment $appointment)
    {
        $data = $request->validate([
            'status' => ['sometimes', 'in:Pendente,Contraproposta,Confirmada,Concluída,Rejeitada'],
            'scheduled_at' => ['sometimes', 'date'],
        ]);
        $before = $appointment->status;

        // Quem aceita a marcação fica com ela: é com este agente que o cidadão
        // trata daqui para a frente.
        if (($data['status'] ?? null) === 'Confirmada' && ! $appointment->officer_id) {
            $agente = $request->user();
            $data['officer_id'] = $agente->id;
            $data['officer_name'] = $agente->rank.' '.$agente->name;
        }

        $appointment->update($data);

        // Avisa no Discord quando a marcação é confirmada, concluída ou rejeitada.
        $new = $data['status'] ?? null;
        if ($new && $new !== $before && in_array($new, ['Confirmada', 'Concluída', 'Rejeitada'], true)) {
            $notifier = app(DiscordNotifier::class);
            $color = $new === 'Rejeitada' ? DiscordNotifier::RED : DiscordNotifier::GREEN;
            $notifier->send('appointments', "Marcação {$new} — {$appointment->plate}", '', [
                ['name' => 'Cidadão', 'value' => $appointment->civilian_name, 'inline' => true],
                ['name' => 'Matrícula', 'value' => $appointment->plate, 'inline' => true],
            ], $color);
        }

        return $appointment;
    }

    /**
     * O agente propõe outra hora, em vez de rejeitar. Fica à espera da
     * resposta do cidadão, que aceita ou continua a conversa.
     */
    public function counter(Request $request, Appointment $appointment)
    {
        $data = $request->validate([
            'counter_at' => ['required', 'date'],
            'counter_note' => ['nullable', 'string', 'max:300'],
        ]);

        $agente = $request->user();
        $appointment->update([
            'counter_at' => $data['counter_at'],
            'counter_note' => $data['counter_note'] ?? null,
            'status' => 'Contraproposta',
            'officer_id' => $appointment->officer_id ?? $agente->id,
            'officer_name' => $appointment->officer_name ?? $agente->rank.' '.$agente->name,
        ]);

        return $appointment->fresh();
    }

    /** O cidadão responde à hora proposta pelo agente. */
    public function answer(Request $request, Appointment $appointment)
    {
        $data = $request->validate(['accept' => ['required', 'boolean']]);
        $civil = $request->user();
        abort_unless($appointment->nss === $civil->nss, 403, 'Esta marcação não é tua.');
        abort_unless($appointment->status === 'Contraproposta', 422, 'Não há nenhuma hora por responder.');

        if ($data['accept']) {
            $appointment->update([
                'scheduled_at' => $appointment->counter_at,
                'status' => 'Confirmada',
                'counter_at' => null,
                'counter_note' => null,
            ]);
            app(Notifier::class)->toOfficer(Officer::find($appointment->officer_id),
                'marcacao', 'Hora aceite pelo cidadão',
                "{$appointment->civilian_name} · {$appointment->plate}", 'appointments');
        } else {
            $appointment->update(['status' => 'Pendente', 'counter_at' => null, 'counter_note' => null]);
            app(Notifier::class)->toOfficer(Officer::find($appointment->officer_id),
                'marcacao', 'Hora recusada pelo cidadão',
                "{$appointment->civilian_name} · {$appointment->plate}", 'appointments');
        }

        return $appointment->fresh();
    }

    /**
     * Envia uma mensagem na conversa.
     *
     * Do lado do cidadão só a sua própria marcação; do lado do departamento, o
     * agente que a aceitou — ou a supervisão, para nenhuma conversa ficar sem
     * resposta se ele estiver ausente.
     */
    public function message(Request $request, Appointment $appointment)
    {
        $data = $request->validate([
            // Uma mensagem é texto, imagem, ou as duas coisas — mas nunca vazia.
            'body' => ['nullable', 'string', 'max:1000', 'required_without:image_url'],
            'image_url' => ['nullable', 'string', 'max:4000000'],
        ], [
            'body.required_without' => 'Escreve alguma coisa ou anexa uma imagem.',
        ]);
        $user = $request->user();

        if ($user instanceof Officer) {
            $meu = $appointment->officer_id === null || $appointment->officer_id === $user->id;
            abort_unless($meu || $user->isSupervision(), 403, 'Esta marcação está a ser tratada por outro agente.');
            $quem = AppointmentMessage::AGENTE;
            $nome = $user->rank.' '.$user->name;
        } else {
            abort_unless($appointment->nss === $user->nss, 403, 'Esta marcação não é tua.');
            $quem = AppointmentMessage::CIDADAO;
            $nome = $user->full_name;
        }

        AppointmentMessage::create([
            'appointment_id' => $appointment->id,
            'sender' => $quem,
            'sender_name' => $nome,
            'body' => $data['body'] ?? null,
            'image_url' => $data['image_url'] ?? null,
        ]);

        // O outro lado fica a saber que tem resposta.
        if ($quem === AppointmentMessage::CIDADAO && $appointment->officer_id) {
            app(Notifier::class)->toOfficer(Officer::find($appointment->officer_id),
                'marcacao', 'Nova mensagem numa marcação',
                "{$appointment->civilian_name} · {$appointment->plate}".(empty($data['body']) ? ' — enviou uma imagem' : ''),
                'appointments');
        }

        return $appointment->fresh();
    }

    public function destroy(Appointment $appointment)
    {
        app(DiscordNotifier::class)->deleteMessage('appointments', $appointment->discord_message_id);
        $appointment->delete();

        return response()->noContent();
    }
}
