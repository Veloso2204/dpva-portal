<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class PasswordResetRequest extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['username', 'officer_name', 'status', 'handled_by'];

    /** Tempo real — Pedidos de reposição de password (supervisão). */
    public function avisoTempoReal(): array
    {
        return ['resets', [TempoReal::SUPERVISAO]];
    }
}
