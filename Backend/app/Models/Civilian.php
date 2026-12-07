<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Laravel\Sanctum\HasApiTokens;

class Civilian extends Model
{
    use AvisaAlteracoes;

    use HasApiTokens;

    protected $fillable = ['full_name', 'nss', 'birth_date', 'phone', 'photo_url', 'password', 'status', 'reviewed_by', 'registered_by', 'must_change_password', 'discord_message_id'];

    protected $casts = [
        'password' => 'hashed', // hash automático da password de cidadão
        'must_change_password' => 'boolean',
        'birth_date' => 'date:Y-m-d',
    ];

    protected $hidden = ['password'];

    /** Carros registados em nome deste civil. */
    public function vehicles(): HasMany
    {
        return $this->hasMany(CivilianVehicle::class, 'owner_id');
    }

    /** Tempo real — Registo de civis (validação pelos agentes). */
    public function avisoTempoReal(): array
    {
        return ['civilians', [TempoReal::AGENTES]];
    }
}
