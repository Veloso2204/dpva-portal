<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\Complaint;
use App\Models\ComplaintMessage;
use App\Models\Officer;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use App\Support\Ranks;
use App\Support\TextoRico;
use Illuminate\Http\Request;

/**
 * Queixas dos cidadãos.
 *
 * A queixa é escrita pelo próprio, mas só depois de ele ser atendido: pede o
 * código no portal, desloca-se ao departamento, um agente confirma-o e
 * dita-lho. Com o código o formulário abre e a queixa entra no sistema — daí
 * em diante é o estado dela que fala com o cidadão.
 */
class ComplaintController extends Controller
{
    public function index()
    {
        return Complaint::latest()->get();
    }

    /** O cidadão pede o código de acesso ao formulário da queixa. */
    public function requestCode(Request $request)
    {
        $civil = $request->user();

        $aberto = Complaint::where('civilian_id', $civil->id)
            ->whereIn('status', [Complaint::CODIGO_PEDIDO, Complaint::CODIGO_EMITIDO])
            ->exists();
        abort_if($aberto, 422, 'Já tens um pedido de código à espera de atendimento no departamento.');

        $pedido = Complaint::create([
            'civilian_id' => $civil->id,
            'civilian_name' => $civil->full_name,
            'nss' => $civil->nss,
            'status' => Complaint::CODIGO_PEDIDO,
        ]);

        // Só quem está ao serviço atende ao balcão — avisar o efetivo inteiro
        // por cada pedido de código seria ruído puro.
        $deServico = Officer::where('status', 'EM SERVIÇO')->pluck('name')->all();
        app(Notifier::class)->toNames($deServico, 'queixa', 'Pedido de código para queixa',
            "{$civil->full_name} · NSS {$civil->nss} — aguarda atendimento ao balcão", 'complaints');

        return response()->json($pedido->fresh(), 201);
    }

    /**
     * O agente confirma o atendimento e recebe o código para ditar.
     *
     * O código só aparece aqui, uma vez: fica guardado cifrado, como qualquer
     * segredo de curta duração.
     */
    public function issueCode(Request $request, Complaint $complaint)
    {
        $officer = $request->user();
        abort_if(
            $officer->is_provisional || $officer->rank === Ranks::PROVISIONAL,
            403,
            'Só a partir de Agente I é possível atender estes pedidos.'
        );
        abort_unless(
            in_array($complaint->status, [Complaint::CODIGO_PEDIDO, Complaint::CODIGO_EMITIDO], true),
            422,
            'Este pedido já não está à espera de código.'
        );

        $codigo = $complaint->emitirCodigo($officer);
        $complaint->forceFill(['registered_by' => $officer->rank.' '.$officer->name])->save();

        AuditLog::create([
            'actor' => $officer->rank.' '.$officer->name,
            'action' => 'Emitiu código de queixa',
            'entity' => 'Queixa',
            'detail' => "{$complaint->civilian_name} · NSS {$complaint->nss}",
        ]);

        return [
            'code' => $codigo,
            'expires_at' => $complaint->fresh()->code_expires_at,
            'complaint' => $complaint->fresh(),
        ];
    }

    /** O cidadão escreve o código que lhe ditaram e desbloqueia o formulário. */
    public function unlock(Request $request, Complaint $complaint)
    {
        $civil = $request->user();
        abort_unless($complaint->civilian_id === $civil->id, 403, 'Este pedido não é teu.');

        $data = $request->validate(['code' => ['required', 'string', 'size:6']]);

        if ($complaint->desbloqueado()) {
            return $complaint->fresh();
        }

        abort_unless($complaint->codigoUtilizavel(), 422,
            'Este código já não é válido. Pede um novo atendimento no departamento.');

        if (! $complaint->confereCodigo($data['code'])) {
            $complaint->increment('code_attempts');
            $restantes = Complaint::MAX_TENTATIVAS - $complaint->fresh()->code_attempts;

            abort(422, $restantes > 0
                ? "Código errado. Restam {$restantes} tentativa(s)."
                : 'Código errado demasiadas vezes. Volta ao departamento para pedir outro.');
        }

        $complaint->update(['code_used_at' => now()]);

        return $complaint->fresh();
    }

    /** O cidadão escreve (ou corrige) a queixa e submete-a. */
    public function submit(Request $request, Complaint $complaint)
    {
        $civil = $request->user();
        abort_unless($complaint->civilian_id === $civil->id, 403, 'Esta queixa não é tua.');
        abort_unless($complaint->desbloqueado(), 403,
            'O formulário só abre com o código dado no departamento.');
        abort_if($complaint->status === Complaint::RESOLVIDA, 422, 'Esta queixa já foi dada como resolvida.');

        $data = $request->validate([
            'subject' => ['required', 'string', 'max:150'],
            'category' => ['nullable', 'string', 'max:60'],
            'description' => ['required', 'string', 'max:20000'],
        ], [
            'description.required' => 'Descreve o que aconteceu.',
        ]);

        // A descrição vem de um editor com formatação: guarda-se o que é
        // formatação e deita-se fora tudo o resto.
        $data['description'] = TextoRico::limpar($data['description']);
        abort_if(TextoRico::vazio($data['description']), 422, 'Descreve o que aconteceu.');

        $primeiraVez = ! in_array($complaint->status, Complaint::ESTADOS_ABERTOS, true);

        $complaint->update($data + ($primeiraVez ? [
            'status' => Complaint::ABERTA,
            'reference' => $complaint->reference ?: 'QX-'.str_pad((string) $complaint->id, 5, '0', STR_PAD_LEFT),
        ] : []));

        if (! $primeiraVez) {
            return $complaint->fresh();
        }

        // O cidadão fica logo a saber que a queixa entrou.
        $complaint->fresh()->registarAvisoDeEstado();

        app(Notifier::class)->toSupervision('queixa', 'Nova queixa registada',
            "{$complaint->subject} — {$complaint->civilian_name}", 'complaints');

        $messageId = app(DiscordNotifier::class)->send('complaints', 'Existe uma nova queixa no Portal', '', [
            ['name' => 'Ref.', 'value' => $complaint->fresh()->reference, 'inline' => true],
            ['name' => 'Cidadão', 'value' => $complaint->civilian_name, 'inline' => true],
            ['name' => 'Assunto', 'value' => $complaint->subject, 'inline' => false],
        ]);
        if ($messageId) {
            $complaint->forceFill(['discord_message_id' => $messageId])->save();
        }

        // fresh() para o aviso de estado seguir já na conversa devolvida.
        return $complaint->fresh();
    }

    public function show(Complaint $complaint)
    {
        return $complaint;
    }

    /**
     * Conversa da queixa.
     *
     * Fala o cidadão a quem a queixa pertence e qualquer agente — uma queixa
     * pode passar por vários, e não faz sentido prendê-la a quem a atendeu.
     */
    public function message(Request $request, Complaint $complaint)
    {
        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:1000', 'required_without:image_url'],
            'image_url' => ['nullable', 'string', 'max:4000000'],
        ], [
            'body.required_without' => 'Escreve alguma coisa ou anexa uma imagem.',
        ]);

        $user = $request->user();
        if ($user instanceof Officer) {
            $quem = ComplaintMessage::AGENTE;
            $nome = $user->rank.' '.$user->name;
        } else {
            abort_unless(
                $complaint->civilian_id === $user->id || $complaint->nss === $user->nss,
                403,
                'Esta queixa não é tua.'
            );
            $quem = ComplaintMessage::CIDADAO;
            $nome = $user->full_name;
        }

        ComplaintMessage::create([
            'complaint_id' => $complaint->id,
            'sender' => $quem,
            'sender_name' => $nome,
            'body' => $data['body'] ?? null,
            'image_url' => $data['image_url'] ?? null,
        ]);

        // Do lado do cidadão, quem trata das queixas fica a saber.
        if ($quem === ComplaintMessage::CIDADAO) {
            app(Notifier::class)->toSupervision('queixa', 'Nova mensagem numa queixa',
                "{$complaint->reference} · {$complaint->civilian_name}", 'complaints');
        }

        return $complaint->fresh();
    }

    public function update(Request $request, Complaint $complaint)
    {
        // A resposta ao cidadão não se escreve: sai do estado da queixa.
        $data = $request->validate([
            'status' => ['sometimes', 'in:Aberta,Em Análise,Resolvida'],
            'subject' => ['sometimes', 'string', 'max:150'],
            'category' => ['nullable', 'string', 'max:60'],
            'description' => ['sometimes', 'string', 'max:20000'],
        ]);

        abort_unless(
            in_array($complaint->status, Complaint::ESTADOS_ABERTOS, true),
            422,
            'Esta queixa ainda está à espera de ser escrita pelo cidadão.'
        );

        if (isset($data['description'])) {
            $data['description'] = TextoRico::limpar($data['description']);
        }

        $before = $complaint->status;
        $complaint->update($data);

        if (($data['status'] ?? $before) !== $before) {
            $complaint->registarAvisoDeEstado();
        }

        // Avisa no Discord quando a queixa é resolvida.
        if (($data['status'] ?? null) === 'Resolvida' && $before !== 'Resolvida') {
            app(Notifier::class)->toSupervision('queixa', 'Queixa resolvida',
                "{$complaint->reference} — {$complaint->subject}", 'complaints');

            app(DiscordNotifier::class)->send('complaints', "Queixa resolvida — {$complaint->reference}", '', [
                ['name' => 'Cidadão', 'value' => $complaint->civilian_name, 'inline' => true],
                ['name' => 'Assunto', 'value' => $complaint->subject, 'inline' => true],
            ], DiscordNotifier::GREEN);
        }

        return $complaint->fresh();
    }

    public function destroy(Complaint $complaint)
    {
        app(DiscordNotifier::class)->deleteMessage('complaints', $complaint->discord_message_id);
        $complaint->delete();

        return response()->noContent();
    }
}
