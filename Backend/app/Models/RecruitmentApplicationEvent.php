<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Uma passagem de estado de uma candidatura. */
class RecruitmentApplicationEvent extends Model
{
    use AvisaAlteracoes;

    /** Passagem normal de estado. */
    public const ESTADO = 'estado';

    /** Anulação do passo anterior (a candidatura volta a `status`). */
    public const ANULACAO = 'anulacao';

    protected $fillable = ['recruitment_application_id', 'status', 'kind', 'actor', 'note', 'reverted_at'];

    protected $casts = [
        'reverted_at' => 'datetime',
    ];

    /** Uma mensagem ou passo novo muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return RecruitmentApplication::find($this->recruitment_application_id)?->avisoTempoReal() ?? ['', []];
    }
}
