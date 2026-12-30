<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\LiveChatConversation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class LiveChatConversationController extends Controller
{
    public function store(): JsonResponse
    {
        $accessToken = Str::random(64);
        $conversation = LiveChatConversation::query()->create([
            'public_id' => (string) Str::uuid(),
            'access_token_hash' => hash('sha256', $accessToken),
            'status' => 'open',
        ]);

        return response()->json([
            'conversation_id' => $conversation->public_id,
            'access_token' => $accessToken,
        ], 201);
    }

    public function messages(Request $request, LiveChatConversation $conversation): JsonResponse
    {
        $accessToken = $request->bearerToken();

        if (
            ! is_string($accessToken)
            || ! hash_equals($conversation->access_token_hash, hash('sha256', $accessToken))
        ) {
            return response()->json(['message' => 'Token percakapan tidak valid.'], 401);
        }

        $validated = $request->validate([
            'after_id' => ['sometimes', 'integer', 'min:0'],
        ]);

        $messages = $conversation->messages()
            ->where('sender', 'admin')
            ->when(isset($validated['after_id']), function ($query) use ($validated): void {
                $query->where('id', '>', $validated['after_id']);
            })
            ->orderBy('id')
            ->limit(100)
            ->get(['id', 'sender', 'body', 'created_at']);

        return response()->json(['messages' => $messages]);
    }
}
