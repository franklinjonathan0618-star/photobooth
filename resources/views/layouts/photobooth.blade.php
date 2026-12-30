<!DOCTYPE html>
<html lang="id">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="theme-color" content="#f5f4ed">
        <title>@yield('title', 'Ruang Kilat — Photobooth')</title>
        @vite(['resources/css/app.css', 'resources/js/app.js'])
        @if (config('services.n8n.live_chat_webhook_url') && config('services.n8n.live_chat_messages_webhook_url'))
            <link href="https://cdn.jsdelivr.net/npm/&#64;n8n/chat/dist/style.css" rel="stylesheet">
            @vite('resources/css/support-widget.css')
        @endif
    </head>
    <body>
        <main class="app-shell">
            @include('partials.photobooth-header')
            @yield('content')
            @include('partials.photobooth-footer')
        </main>
        @if (config('services.n8n.live_chat_webhook_url') && config('services.n8n.live_chat_messages_webhook_url'))
            <div
                id="n8n-chat"
                data-webhook-url="{{ config('services.n8n.live_chat_webhook_url') }}"
                data-conversation-url="{{ route('live-chat.conversations.store') }}"
                data-messages-webhook-url="{{ config('services.n8n.live_chat_messages_webhook_url') }}"
                aria-label="Live chat Ruang Kilat"
            ></div>
            @vite('resources/js/support-widget.js')
        @endif
    </body>
</html>
