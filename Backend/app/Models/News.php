<?php

namespace App\Models;

use App\Models\Concerns\AvisaAlteracoes;
use App\Support\TempoReal;
use Illuminate\Database\Eloquent\Model;

class News extends Model
{
    use AvisaAlteracoes;

    protected $table = 'news';

    /** Estados por que passa uma notícia. */
    public const PENDENTE = 'Pendente';

    public const PUBLICADA = 'Publicada';

    public const RECUSADA = 'Recusada';

    protected $fillable = [
        'title', 'body', 'image_url', 'author',
        'status', 'submitted_by', 'reviewed_by', 'review_note',
    ];

    /** Tempo real — Notícias (públicas). */
    public function avisoTempoReal(): array
    {
        return ['news', [TempoReal::PUBLICO]];
    }
}
