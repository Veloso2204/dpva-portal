<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Mensagem da conversa de uma candidatura. */
class RecruitmentApplicationMessage extends Model
{
    use AvisaAlteracoes;

    public const CANDIDATO = 'Candidato';

    public const DEPARTAMENTO = 'Departamento';

    protected $fillable = ['recruitment_application_id', 'sender', 'sender_name', 'body', 'image_url'];

    /** Uma mensagem ou passo novo muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return RecruitmentApplication::find($this->recruitment_application_id)?->avisoTempoReal() ?? ['', []];
    }
}
