<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LiveChatConversation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class N8nLiveChatMessageController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $secret = config('services.n8n.live_chat_webhook_secret');
        $providedSecret = $request->bearerToken();

        if (
            ! is_string($secret)
            || $secret === ''
            || ! is_string($providedSecret)
            || ! hash_equals($secret, $providedSecret)
        ) {
            return response()->json(['message' => 'Kredensial webhook tidak valid.'], 401);
        }

        $validated = $request->validate([
            'conversation_id' => ['required', 'uuid', 'exists:live_chat_conversations,public_id'],
            'message' => ['required', 'string', 'max:5000'],
        ]);

        $conversation = LiveChatConversation::query()
            ->where('public_id', $validated['conversation_id'])
            ->firstOrFail();
        $message = $conversation->messages()->create([
            'sender' => 'admin',
            'body' => $validated['message'],
        ]);

        return response()->json([
            'message' => 'Balasan admin berhasil disimpan.',
            'data' => [
                'id' => $message->id,
                'sender' => $message->sender,
                'body' => $message->body,
                'created_at' => $message->created_at,
            ],
        ], 201);
    }
}
