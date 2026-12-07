<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Laravel\Sanctum\HasApiTokens;

class LegalProfessional extends Model
{
    use AvisaAlteracoes;

    use HasApiTokens;

    protected $fillable = ['full_name', 'bar_number', 'type', 'password', 'status', 'reviewed_by', 'must_change_password', 'discord_id', 'discord_notice_id'];

    protected $casts = ['password' => 'hashed', 'must_change_password' => 'boolean'];

    protected $hidden = ['password'];

    /** Tempo real — Profissionais do foro (validação pelos agentes). */
    public function avisoTempoReal(): array
    {
        return ['legals', [TempoReal::AGENTES]];
    }
}
