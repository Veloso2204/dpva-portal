<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Mensagem do debate de uma proposta de promoção. */
class PromotionComment extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['proposal_id', 'officer_id', 'officer_name', 'body'];

    /** Tempo real — muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return PromotionProposal::find($this->proposal_id)?->avisoTempoReal() ?? ['', []];
    }
}
