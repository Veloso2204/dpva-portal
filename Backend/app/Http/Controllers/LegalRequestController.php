<?php

namespace App\Http\Controllers;

use App\Models\LegalProfessional;
use App\Models\LegalRequest;
use App\Models\LegalRequestMessage;
use App\Models\Officer;
use App\Services\DiscordNotifier;
use App\Services\Notifier;
use App\Support\Civilians;
use Illuminate\Http\Request;

class LegalRequestController extends Controller
{
    public function index()
    {
        return LegalRequest::latest()->limit(200)->get();
    }

    public function store(Request $request)
    {
        $data = $this->regras($request);
        $officer = $request->user();

        // Detido ainda por registar? Fica no registo de civis com o nome e o
        // NSS escritos aqui — o pedido passa a apontar para uma ficha real.
        if ($civil = Civilians::garantir($data['detainee_nss'] ?? null, $data['detainee_name'] ?? null, $officer)) {
            $data['detainee_id'] = $civil->id;
        }

        $data['officer_id'] = $officer->id;
        $data['officer_name'] = $data['officer_name'] ?? $officer->rank.' '.$officer->name;
        $data['reference'] = LegalRequest::nextReference();
        $data['status'] = 'Pendente';

        $pedido = LegalRequest::create($data);

        app(Notifier::class)->toSupervision('juridico', 'Novo pedido de apoio jurídico',
            "{$pedido->officer_name} · {$pedido->type_needed} — {$pedido->subject}", 'legal');

        $this->avisarNoDiscord($pedido);

        return response()->json($pedido->fresh(), 201);
    }

    /** O agente que pediu (ou a supervisão) corrige o pedido. */
    public function update(Request $request, LegalRequest $legalRequest)
    {
        $user = $request->user();

        // O foro só mexe no estado; o resto é de quem pediu.
        if ($user instanceof LegalProfessional) {
            $data = $request->validate([
                'status' => ['sometimes', 'in:Pendente,Aceite,Concluído'],
                'handled_by' => ['nullable', 'string', 'max:120'],
            ]);
            $legalRequest->update($data);

            return $legalRequest->fresh();
        }

        if ($request->hasAny(['subject', 'details', 'type_needed', 'detainee_name', 'record_ref', 'articles'])) {
            $this->apenasDono($request, $legalRequest);
            $data = $this->regras($request);

            if ($civil = Civilians::garantir($data['detainee_nss'] ?? null, $data['detainee_name'] ?? null, $user)) {
                $data['detainee_id'] = $civil->id;
            }
            unset($data['officer_name']);
            $legalRequest->update($data);

            return $legalRequest->fresh();
        }

        $data = $request->validate([
            'status' => ['sometimes', 'in:Pendente,Aceite,Concluído'],
            'handled_by' => ['nullable', 'string', 'max:120'],
        ]);
        $legalRequest->update($data);

        return $legalRequest->fresh();
    }

    /** Conversa do pedido: o agente, a supervisão e o foro no mesmo sítio. */
    public function message(Request $request, LegalRequest $legalRequest)
    {
        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:1000', 'required_without:image_url'],
            'image_url' => ['nullable', 'string', 'max:4000000'],
        ], [
            'body.required_without' => 'Escreve alguma coisa ou anexa uma imagem.',
        ]);

        $user = $request->user();

        if ($user instanceof LegalProfessional) {
            $quem = LegalRequestMessage::JURIDICO;
            $nome = $user->type.' '.$user->full_name;
        } else {
            $quem = $user->isSupervision() ? LegalRequestMessage::SUPERVISAO : LegalRequestMessage::AGENTE;
            $nome = $user->rank.' '.$user->name;
        }

        LegalRequestMessage::create([
            'legal_request_id' => $legalRequest->id,
            'sender' => $quem,
            'sender_name' => $nome,
            'body' => $data['body'] ?? null,
            'image_url' => $data['image_url'] ?? null,
        ]);

        // Quem não escreveu fica a saber que há resposta.
        if ($quem === LegalRequestMessage::JURIDICO) {
            app(Notifier::class)->toOfficer(Officer::find($legalRequest->officer_id), 'juridico',
                'Resposta no teu pedido de apoio jurídico', $legalRequest->reference, 'legal');
        }

        return $legalRequest->fresh();
    }

    /** Apaga o pedido: quem o fez, ou a supervisão. */
    public function destroy(Request $request, LegalRequest $legalRequest)
    {
        $this->apenasDono($request, $legalRequest);
        $legalRequest->delete();

        return response()->noContent();
    }

    // -----------------------------------------------------------------

    private function regras(Request $request): array
    {
        return $request->validate([
            'officer_name' => ['nullable', 'string', 'max:120'],
            'type_needed' => ['required', 'in:'.implode(',', LegalRequest::TIPOS)],
            'subject' => ['required', 'string', 'max:150'],
            'details' => ['nullable', 'string', 'max:4000'],
            'detainee_name' => ['nullable', 'string', 'max:120'],
            'detainee_nss' => ['nullable', 'string', 'max:40'],
            'record_kind' => ['nullable', 'in:'.implode(',', LegalRequest::KINDS)],
            'record_ref' => ['nullable', 'string', 'max:40'],
            'articles' => ['nullable', 'array', 'max:30'],
            'articles.*.code' => ['required', 'string', 'max:20'],
            'articles.*.title' => ['required', 'string', 'max:200'],
            // O advogado privado tem de existir no registo do foro.
            'private_lawyer_id' => ['nullable', 'integer', 'exists:legal_professionals,id'],
            'private_lawyer_name' => ['nullable', 'string', 'max:120'],
        ]);
    }

    private function apenasDono(Request $request, LegalRequest $legalRequest): void
    {
        $user = $request->user();
        abort_if($user instanceof LegalProfessional, 403, 'Este pedido não é teu.');
        abort_unless(
            $user->isSupervision() || $legalRequest->officer_id === $user->id,
            403,
            'Só quem pediu (ou a supervisão) pode mexer neste pedido.'
        );
    }

    /**
     * Cartão no Discord.
     *
     * Com advogado privado a chamada é pessoal — a tag vai para ele, e não
     * para o cargo inteiro. É esse o sentido de o detido ter advogado próprio.
     */
    private function avisarNoDiscord(LegalRequest $pedido): void
    {
        $notifier = app(DiscordNotifier::class);

        $campos = [['name' => 'Assunto', 'value' => $pedido->subject, 'inline' => false]];
        if ($pedido->detainee_name) {
            $campos[] = ['name' => 'Detido', 'value' => $pedido->detainee_name
                .($pedido->detainee_nss ? " (NSS {$pedido->detainee_nss})" : ''), 'inline' => true];
        }
        if ($pedido->record_ref) {
            $campos[] = ['name' => $pedido->record_kind ?: 'Processo', 'value' => $pedido->record_ref, 'inline' => true];
        }
        if ($crimes = collect($pedido->articles ?? [])->pluck('code')->implode(', ')) {
            $campos[] = ['name' => 'Crimes', 'value' => $crimes, 'inline' => false];
        }
        $campos[] = ['name' => 'Pedido', 'value' => $pedido->type_needed, 'inline' => true];

        if ($pedido->comAdvogadoPrivado()) {
            $advogado = LegalProfessional::find($pedido->private_lawyer_id);
            $ids = array_filter([$advogado?->discord_id]);

            if ($campo = $notifier->mentionField('Advogado privado', $ids)) {
                $campos[] = $campo;
            } elseif ($pedido->private_lawyer_name) {
                $campos[] = ['name' => 'Advogado privado', 'value' => $pedido->private_lawyer_name, 'inline' => false];
            }

            // Com procurador à mistura, esse continua a ser chamado pelo cargo.
            if ($pedido->pedeProcurador()) {
                if ($campo = $notifier->mentionField('Procurador', [], config('discord.roles.prosecutor'))) {
                    $campos[] = $campo;
                }
            }
        } else {
            $cargos = [];
            if ($pedido->pedeAdvogado()) {
                $cargos[] = ['Advogado', config('discord.roles.lawyer')];
            }
            if ($pedido->pedeProcurador()) {
                $cargos[] = ['Procurador', config('discord.roles.prosecutor')];
            }
            foreach ($cargos as [$rotulo, $cargo]) {
                if ($campo = $notifier->mentionField($rotulo, [], $cargo)) {
                    $campos[] = $campo;
                }
            }
        }

        $notifier->send('legal', 'Pedido de apoio jurídico — '.$pedido->reference,
            "O agente **{$pedido->officer_name}** pediu apoio no departamento.", $campos);
    }
}
