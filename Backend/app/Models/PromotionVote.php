<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Voto de um membro da supervisão numa proposta de promoção. */
class PromotionVote extends Model
{
    use AvisaAlteracoes;

    public const A_FAVOR = 'A favor';

    public const CONTRA = 'Contra';

    protected $fillable = ['proposal_id', 'officer_id', 'officer_name', 'vote'];

    /** Tempo real — muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return PromotionProposal::find($this->proposal_id)?->avisoTempoReal() ?? ['', []];
    }
}
