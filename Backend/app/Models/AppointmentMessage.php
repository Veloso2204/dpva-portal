<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Mensagem da conversa entre o cidadão e o agente que aceitou a marcação. */
class AppointmentMessage extends Model
{
    use AvisaAlteracoes;

    public const AGENTE = 'Agente';

    public const CIDADAO = 'Cidadão';

    protected $fillable = ['appointment_id', 'sender', 'sender_name', 'body', 'image_url'];

    /** Tempo real — muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return Appointment::find($this->appointment_id)?->avisoTempoReal() ?? ['', []];
    }
}
