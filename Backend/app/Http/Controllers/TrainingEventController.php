<?php

namespace App\Http\Controllers;

use App\Models\Officer;
use App\Models\TrainingEvent;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class TrainingEventController extends Controller
{
    public function index()
    {
        return TrainingEvent::orderBy('scheduled_at')->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
            'scheduled_at' => ['required', 'date'],
            'location' => ['nullable', 'string', 'max:150'],
            'proposed_by' => ['required', 'string', 'max:120'],
            'participants' => ['nullable', 'array'],
            'participants.*' => ['string', 'max:120'],
            'status' => ['nullable', 'in:Sugerida,Aceite,Recusada'],
            'attendance' => ['nullable', 'array'],
            'kind' => ['nullable', 'in:Formação,Briefing,Reunião,Evento'],
            'origin' => ['nullable', 'in:Agentes,Justiça,Interna,Cidadão'],
            'legal_participants' => ['nullable', 'array'],
            'legal_participants.*' => ['string', 'max:120'],
        ]);
        $data['status'] = $data['status'] ?? 'Sugerida';
        $data['kind'] = $data['kind'] ?? 'Formação';

        $event = TrainingEvent::create($data);

        // Uma sugestão espera resposta da supervisão; um briefing já convocado
        // interessa a todo o efetivo.
        $quandoPt = Carbon::parse($data['scheduled_at'])->format('d/m/Y H:i');
        if ($event->status === 'Sugerida') {
            app(Notifier::class)->toSupervision('calendario', "{$event->kind} sugerida a aguardar confirmação",
                "{$event->title} · {$quandoPt} — por {$event->proposed_by}", 'calendar');
        } else {
            $this->avisarConvocados($event, "{$event->kind} marcada", "{$event->title} · {$quandoPt}");
        }

        $notifier = app(DiscordNotifier::class);
        $quando = Carbon::parse($data['scheduled_at'])->format('d/m/Y H:i');
        $baseFields = [['name' => 'Data', 'value' => $quando, 'inline' => true]];
        if (! empty($data['location'])) {
            $baseFields[] = ['name' => 'Local', 'value' => $data['location'], 'inline' => true];
        }

        if ($data['kind'] === 'Formação') {
            // Sugestão vai para o canal de staff (só cargos de comando veem).
            $fields = array_merge($baseFields, [['name' => 'Proposto por', 'value' => $data['proposed_by'], 'inline' => false]]);
            $messageId = $notifier->send('calendar_staff', "Formação sugerida — {$event->title}", 'Aguarda confirmação da Supervisão.', $fields);
            if ($messageId) {
                $event->forceFill(['discord_message_id' => $messageId])->save();
            }
        } elseif ($data['kind'] === 'Briefing') {
            // Briefing é convocado já — tag @dpva dentro do cartão.
            $fields = $baseFields;
            if ($f = $notifier->mentionField('Convocados', [], config('discord.roles.dpva'))) {
                $fields[] = $f;
            }
            $messageId = $notifier->send('calendar', "Briefing — {$event->title}", '', $fields);
            if ($messageId) {
                $event->forceFill(['discord_message_id' => $messageId])->save();
            }
        }

        return response()->json($event, 201);
    }

    public function update(Request $request, TrainingEvent $trainingEvent)
    {
        $data = $request->validate([
            'status' => ['sometimes', 'in:Sugerida,Aceite,Recusada'],
            'handled_by' => ['nullable', 'string', 'max:120'],
            'participants' => ['sometimes', 'array'],
            'participants.*' => ['string', 'max:120'],
            'attendance' => ['sometimes', 'array'],
        ]);

        $wasAccepted = $trainingEvent->status === 'Aceite';
        $novoEstado = $data['status'] ?? null;
        $trainingEvent->update($data);

        // Quem sugeriu fica a saber a decisão; os convocados, que têm formação.
        if (! $wasAccepted && in_array($novoEstado, ['Aceite', 'Recusada'], true)) {
            $aceite = $novoEstado === 'Aceite';
            $quandoPt = optional($trainingEvent->scheduled_at)->format('d/m/Y H:i') ?: 'a definir';

            app(Notifier::class)->toNames([$trainingEvent->proposed_by], 'calendario',
                $aceite ? 'Sugestão confirmada' : 'Sugestão recusada',
                "{$trainingEvent->title} · {$quandoPt}", 'calendar');

            if ($aceite) {
                $this->avisarConvocados($trainingEvent, 'Estás convocado',
                    "{$trainingEvent->title} · {$quandoPt}");
            }
        }

        // Ao aceitar uma Formação: tags dos convocados DENTRO do cartão (ou @dpva se todos).
        if (! $wasAccepted && ($data['status'] ?? null) === 'Aceite' && $trainingEvent->kind === 'Formação') {
            $participants = $trainingEvent->participants ?? [];
            $all = in_array('TODOS', $participants, true);
            $quando = optional($trainingEvent->scheduled_at)->format('d/m/Y H:i');

            $notifier = app(DiscordNotifier::class);
            // Apaga a sugestão (canal de staff) antes de publicar a confirmação (canal público).
            $notifier->deleteMessage('calendar_staff', $trainingEvent->discord_message_id);

            $fields = [['name' => 'Data', 'value' => $quando ?: 'a definir', 'inline' => true]];
            if ($trainingEvent->location) {
                $fields[] = ['name' => 'Local', 'value' => $trainingEvent->location, 'inline' => true];
            }
            if ($all) {
                if ($f = $notifier->mentionField('Convocados', [], config('discord.roles.dpva'))) {
                    $fields[] = $f;
                }
            } else {
                $ids = Officer::whereIn('name', $participants)
                    ->whereNotNull('discord_id')->pluck('discord_id')->all();
                if ($f = $notifier->mentionField('Convocados', $ids)) {
                    $fields[] = $f;
                }
            }
            // Guarda o ID da confirmação (no canal público) para poder apagar se a formação for eliminada.
            $confirmId = $notifier->send('calendar', "Formação confirmada — {$trainingEvent->title}", '', $fields, DiscordNotifier::GREEN);
            $trainingEvent->forceFill(['discord_message_id' => $confirmId])->save();
        }

        return $trainingEvent;
    }

    /**
     * Avisa quem foi convocado para o evento.
     *
     * Sem convocados não se avisa ninguém: há entradas que só existem para
     * ficarem à vista no calendário — o exame de progressão, por exemplo — e
     * não são para o efetivo todo.
     */
    private function avisarConvocados(TrainingEvent $evento, string $titulo, string $corpo): void
    {
        $convocados = array_values(array_filter($evento->participants ?? []));
        if (empty($convocados)) {
            return;
        }

        if (in_array('TODOS', $convocados, true)) {
            app(Notifier::class)->toAll('calendario', $titulo, $corpo, 'calendar');

            return;
        }

        app(Notifier::class)->toNames($convocados, 'calendario', $titulo, $corpo, 'calendar');
    }

    public function destroy(TrainingEvent $trainingEvent)
    {
        // Apaga a mensagem no Discord: canal público se já confirmada/briefing, senão o de staff.
        if ($trainingEvent->discord_message_id) {
            $channel = in_array($trainingEvent->status, ['Aceite'], true) || $trainingEvent->kind === 'Briefing'
                ? 'calendar' : 'calendar_staff';
            app(DiscordNotifier::class)->deleteMessage($channel, $trainingEvent->discord_message_id);
        }
        $trainingEvent->delete();

        return response()->noContent();
    }
}
