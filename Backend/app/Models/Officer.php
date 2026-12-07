<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use App\Support\Ranks;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class Officer extends Authenticatable
{
    use AvisaAlteracoes;

    use HasApiTokens;

    protected $fillable = [
        'name', 'rank', 'badge', 'division', 'units', 'unit_roles', 'status',
        'photo', 'photo_url', 'bio', 'joined',
        'role', 'username', 'uid', 'email', 'password', 'is_fto', 'is_pr', 'is_provisional', 'must_change_password', 'discord_id', 'discord_notice_id',
    ];

    protected $casts = [
        'joined' => 'date:Y-m-d',
        'is_fto' => 'boolean',
        'is_pr' => 'boolean',
        'is_provisional' => 'boolean',
        'units' => 'array',
        'unit_roles' => 'array',
        'must_change_password' => 'boolean',
        'password' => 'hashed', // hash automático ao definir a password
    ];

    // A password (hash) nunca é exposta na API.
    protected $hidden = ['password'];

    /**
     * Patente de comando (ou administrador).
     *
     * Mesma regra que o middleware `rank:command` aplica às rotas — aqui serve
     * para os controladores decidirem o que mostrar, não o que autorizar.
     */
    public function isSupervision(): bool
    {
        return $this->role === 'admin' || in_array($this->rank ?? '', Ranks::COMMAND, true);
    }

    public function reportsAsTrainee(): HasMany
    {
        return $this->hasMany(TrainingReport::class, 'trainee_id');
    }

    public function reportsAsFto(): HasMany
    {
        return $this->hasMany(TrainingReport::class, 'fto_id');
    }

    /** Tempo real — O efetivo é público (o site mostra-o a todos). */
    public function avisoTempoReal(): array
    {
        return ['officers', [TempoReal::PUBLICO]];
    }
}
