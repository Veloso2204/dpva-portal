<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Mensagem da conversa de um pedido de mandado. */
class WarrantMessage extends Model
{
    use AvisaAlteracoes;

    public const AGENTE = 'Agente';

    public const SUPERVISAO = 'Supervisão';

    protected $fillable = ['warrant_id', 'sender', 'sender_name', 'body', 'image_url'];

    /** Tempo real — muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return Warrant::find($this->warrant_id)?->avisoTempoReal() ?? ['', []];
    }
}
