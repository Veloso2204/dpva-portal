<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PenalArticle extends Model
{
    protected $fillable = ['article_no', 'code', 'title', 'body', 'category', 'severity', 'fine', 'jail'];

    protected $casts = [
        'article_no' => 'integer',
        'fine' => 'integer',
        'jail' => 'integer',
    ];
}
