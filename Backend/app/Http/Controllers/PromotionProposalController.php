<?php

namespace App\Http\Controllers;

use App\Models\Officer;
use App\Models\PromotionComment;
use App\Models\PromotionProposal;
use App\Models\PromotionVote;
use App\Services\Notifier;
use App\Support\Ranks;
use Illuminate\Http\Request;

/**
 * Sugestões de promoção.
 *
 * Só a supervisão vê e mexe — as rotas estão atrás de `rank:command`. Cada
 * membro vota uma vez e o debate fica no fio de comentários da proposta.
 */
class PromotionProposalController extends Controller
{
    public function index()
    {
        return PromotionProposal::latest()->limit(100)->get();
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'officer_id' => ['required', 'integer', 'exists:officers,id'],
            'proposed_rank' => ['required', 'string', 'max:60'],
            'reason' => ['nullable', 'string', 'max:2000'],
        ]);

        $agente = Officer::findOrFail($data['officer_id']);
        abort_if($agente->rank === $data['proposed_rank'], 422, 'O agente já tem essa patente.');

        $proposta = PromotionProposal::create([
            'officer_id' => $agente->id,
            'officer_name' => $agente->name,
            'current_rank' => $agente->rank,
            'proposed_rank' => $data['proposed_rank'],
            'reason' => $data['reason'] ?? null,
            'status' => PromotionProposal::ABERTA,
            'proposed_by' => $request->user()->name,
        ]);

        app(Notifier::class)->toSupervision('promocao', 'Nova sugestão de promoção',
            "{$agente->name}: {$agente->rank} → {$data['proposed_rank']}", 'admin:promotions');

        return response()->json($proposta->fresh(), 201);
    }

    /** Cada membro da supervisão vota uma vez; votar outra vez muda o voto. */
    public function vote(Request $request, PromotionProposal $promotion)
    {
        $data = $request->validate([
            'vote' => ['required', 'in:A favor,Contra'],
        ]);
        abort_if($promotion->status !== PromotionProposal::ABERTA, 422, 'A votação já está fechada.');

        $officer = $request->user();
        PromotionVote::updateOrCreate(
            ['proposal_id' => $promotion->id, 'officer_id' => $officer->id],
            ['officer_name' => $officer->name, 'vote' => $data['vote']],
        );

        return $promotion->fresh();
    }

    /** O debate. */
    public function comment(Request $request, PromotionProposal $promotion)
    {
        $data = $request->validate([
            'body' => ['required', 'string', 'max:2000'],
        ]);

        $officer = $request->user();
        PromotionComment::create([
            'proposal_id' => $promotion->id,
            'officer_id' => $officer->id,
            'officer_name' => $officer->name,
            'body' => $data['body'],
        ]);

        return $promotion->fresh();
    }

    /**
     * Fecha a votação.
     *
     * Aprovar é a decisão do grupo, não a promoção em si: a patente continua a
     * mudar-se à mão no separador Agentes, quando o comando entender. Quem
     * fica a saber é a supervisão, para não ficar por aplicar.
     */
    public function decide(Request $request, PromotionProposal $promotion)
    {
        $data = $request->validate([
            'status' => ['required', 'in:Aprovada,Recusada'],
        ]);
        abort_if($promotion->status !== PromotionProposal::ABERTA, 422, 'Esta proposta já foi decidida.');

        $promotion->update([
            'status' => $data['status'],
            'decided_by' => $request->user()->name,
        ]);

        if ($data['status'] === PromotionProposal::APROVADA) {
            app(Notifier::class)->toSupervision('promocao', 'Promoção aprovada — falta aplicar',
                "{$promotion->officer_name}: {$promotion->current_rank} → {$promotion->proposed_rank}", 'admin:officers');
        }

        return $promotion->fresh();
    }

    /**
     * Elimina a sugestão. É de quem a criou — a chefia também a pode retirar,
     * para não ficar presa a alguém que saiu do departamento.
     */
    public function destroy(Request $request, PromotionProposal $promotion)
    {
        $officer = $request->user();
        $minha = mb_strtolower(trim($promotion->proposed_by)) === mb_strtolower(trim($officer->name));
        $chefia = ($officer->role ?? '') === 'admin'
            || in_array($officer->rank ?? '', Ranks::MANAGE, true);

        abort_unless($minha || $chefia, 403, 'Só quem criou a sugestão a pode eliminar.');

        $promotion->delete();

        return response()->noContent();
    }
}
