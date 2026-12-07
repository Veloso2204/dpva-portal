<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Mensagem da conversa de um pedido de apoio a evento. */
class EventRequestMessage extends Model
{
    use AvisaAlteracoes;

    public const CIDADAO = 'Cidadão';

    public const SUPERVISAO = 'Supervisão';

    protected $fillable = ['event_request_id', 'sender', 'sender_name', 'body', 'image_url'];

    /** Tempo real — muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return EventRequest::find($this->event_request_id)?->avisoTempoReal() ?? ['', []];
    }
}
