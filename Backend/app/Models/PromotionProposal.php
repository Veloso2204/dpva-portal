<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Sugestão de subida de patente, votada e debatida pela supervisão. */
class PromotionProposal extends Model
{
    use AvisaAlteracoes;

    public const ABERTA = 'Em Votação';

    public const APROVADA = 'Aprovada';

    public const RECUSADA = 'Recusada';

    protected $fillable = [
        'officer_id', 'officer_name', 'current_rank', 'proposed_rank',
        'reason', 'status', 'proposed_by', 'decided_by',
    ];

    protected $with = ['votes', 'comments'];

    public function votes(): HasMany
    {
        return $this->hasMany(PromotionVote::class, 'proposal_id');
    }

    public function comments(): HasMany
    {
        return $this->hasMany(PromotionComment::class, 'proposal_id')->orderBy('id');
    }

    /** Tempo real — Sugestões de promoção (supervisão). */
    public function avisoTempoReal(): array
    {
        return ['promotions', [TempoReal::SUPERVISAO]];
    }
}
