<?php

use App\Http\Controllers\Api\LiveChatConversationController;
use App\Http\Controllers\Api\N8nLiveChatMessageController;
use App\Http\Controllers\MidtransWebhookController;
use Illuminate\Support\Facades\Route;

Route::post('/midtrans/webhook', MidtransWebhookController::class)
    ->name('midtrans.webhook');

Route::prefix('live-chat')->name('live-chat.')->group(function (): void {
    Route::post('/conversations', [LiveChatConversationController::class, 'store'])
        ->middleware('throttle:10,1')
        ->name('conversations.store');
    Route::get('/conversations/{conversation:public_id}/messages', [LiveChatConversationController::class, 'messages'])
        ->middleware('throttle:60,1')
        ->name('conversations.messages');
    Route::post('/n8n/messages', [N8nLiveChatMessageController::class, 'store'])
        ->middleware('throttle:30,1')
        ->name('n8n.messages.store');
});
