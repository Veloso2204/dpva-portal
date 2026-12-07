<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class Certificate extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['officer_id', 'officer_name', 'title', 'kind', 'description', 'issued_by'];

    /** Tempo real — Certificados e formações. */
    public function avisoTempoReal(): array
    {
        return ['certificates', [TempoReal::AGENTES]];
    }
}
