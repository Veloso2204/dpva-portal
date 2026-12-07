<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Mensagem da conversa de uma queixa. */
class ComplaintMessage extends Model
{
    use AvisaAlteracoes;

    public const AGENTE = 'Agente';

    public const CIDADAO = 'Cidadão';

    /** Aviso automático do portal quando o estado da queixa muda. */
    public const SISTEMA = 'Sistema';

    protected $fillable = ['complaint_id', 'sender', 'sender_name', 'body', 'image_url'];

    /** Uma mensagem ou passo novo muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return Complaint::find($this->complaint_id)?->avisoTempoReal() ?? ['', []];
    }
}
