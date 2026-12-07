<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Mensagem da conversa de um pedido de apoio jurídico. */
class LegalRequestMessage extends Model
{
    use AvisaAlteracoes;

    public const AGENTE = 'Agente';

    public const SUPERVISAO = 'Supervisão';

    public const JURIDICO = 'Jurídico';

    protected $fillable = ['legal_request_id', 'sender', 'sender_name', 'body', 'image_url'];

    /** Tempo real — muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return LegalRequest::find($this->legal_request_id)?->avisoTempoReal() ?? ['', []];
    }
}
