<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Mensagem da conversa de uma reunião com um cidadão. */
class CivilianMeetingMessage extends Model
{
    use AvisaAlteracoes;

    public const CIDADAO = 'Cidadão';

    public const SUPERVISAO = 'Supervisão';

    protected $fillable = ['civilian_meeting_id', 'sender', 'sender_name', 'body', 'image_url'];

    /** Tempo real — muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return CivilianMeeting::find($this->civilian_meeting_id)?->avisoTempoReal() ?? ['', []];
    }
}
