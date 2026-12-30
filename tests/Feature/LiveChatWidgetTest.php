<?php

namespace Tests\Feature;

use Tests\TestCase;

class LiveChatWidgetTest extends TestCase
{
    public function test_chat_widget_is_rendered_with_the_configured_n8n_chat_url(): void
    {
        config([
            'services.n8n.live_chat_webhook_url' => 'https://n8n.example/webhook/chat',
            'services.n8n.live_chat_messages_webhook_url' => 'https://n8n.example/webhook/live-chat-messages',
        ]);

        $response = $this->get(route('photobooth.capture'));

        $response->assertOk()
            ->assertSee('id="n8n-chat"', false)
            ->assertSee('data-webhook-url="https://n8n.example/webhook/chat"', false)
            ->assertSee('data-conversation-url=', false)
            ->assertSee('data-messages-webhook-url="https://n8n.example/webhook/live-chat-messages"', false)
            ->assertSee('support-widget-', false);
    }

    public function test_chat_widget_is_not_rendered_without_an_n8n_chat_url(): void
    {
        config(['services.n8n.live_chat_webhook_url' => null]);

        $response = $this->get(route('photobooth.capture'));

        $response->assertOk()
            ->assertDontSee('id="n8n-chat"', false);
    }

    public function test_chat_widget_is_not_rendered_without_an_n8n_messages_webhook_url(): void
    {
        config([
            'services.n8n.live_chat_webhook_url' => 'https://n8n.example/webhook/chat',
            'services.n8n.live_chat_messages_webhook_url' => null,
        ]);

        $response = $this->get(route('photobooth.capture'));

        $response->assertOk()
            ->assertDontSee('id="n8n-chat"', false);
    }
}
