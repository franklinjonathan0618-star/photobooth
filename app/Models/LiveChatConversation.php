<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LiveChatConversation extends Model
{
    protected $fillable = [
        'public_id',
        'access_token_hash',
        'status',
    ];

    protected $hidden = [
        'access_token_hash',
    ];

    public function messages(): HasMany
    {
        return $this->hasMany(LiveChatMessage::class);
    }
}
