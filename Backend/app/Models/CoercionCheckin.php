<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use Illuminate\Database\Eloquent\Model;

/** Uma apresentação do cidadão no departamento, num dia concreto. */
class CoercionCheckin extends Model
{
    use AvisaAlteracoes;

    protected $fillable = ['measure_id', 'day', 'registered_by', 'note'];

    protected $casts = ['day' => 'date:Y-m-d'];

    /** Tempo real — muda o registo a que pertence. */
    public function avisoTempoReal(): array
    {
        return CoercionMeasure::find($this->measure_id)?->avisoTempoReal() ?? ['', []];
    }
}
