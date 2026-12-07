<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Notificação do portal dirigida a um agente. */
class Notification extends Model
{
    protected $fillable = ['officer_id', 'kind', 'title', 'body', 'link', 'read_at'];

    protected $casts = ['read_at' => 'datetime'];

    public function officer(): BelongsTo
    {
        return $this->belongsTo(Officer::class, 'officer_id');
    }

    public function scopeUnread($query)
    {
        return $query->whereNull('read_at');
    }
}
