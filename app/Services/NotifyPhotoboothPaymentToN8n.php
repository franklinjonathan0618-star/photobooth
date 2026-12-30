<?php

namespace App\Services;

use App\Models\PhotoboothOrder;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class NotifyPhotoboothPaymentToN8n
{
    public function handle(PhotoboothOrder $order): void
    {
        $webhookUrl = config('services.n8n.photobooth_webhook_url');

        if (! is_string($webhookUrl) || trim($webhookUrl) === '') {
            return;
        }

        $headers = [];
        $webhookSecret = config('services.n8n.webhook_secret');

        if (is_string($webhookSecret) && $webhookSecret !== '') {
            $headers['X-Webhook-Secret'] = $webhookSecret;
        }

        try {
            $response = Http::acceptJson()
                ->asJson()
                ->withHeaders($headers)
                ->connectTimeout(3)
                ->timeout(5)
                ->post($webhookUrl, [
                    'event' => 'payment.paid',
                    'public_id' => $order->public_id,
                    'order_id' => $order->midtrans_order_id,
                    'amount' => (int) $order->amount,
                    'layout' => $order->layout,
                    'paid_at' => $order->paid_at?->toIso8601String(),
                    'payment_type' => $order->midtrans_payment_type,
                ]);

            if (! $response->successful()) {
                Log::warning('n8n payment notification returned an unsuccessful response.', [
                    'order_id' => $order->midtrans_order_id,
                    'http_status' => $response->status(),
                ]);
            }
        } catch (Throwable $exception) {
            Log::warning('n8n payment notification could not be delivered.', [
                'order_id' => $order->midtrans_order_id,
                'exception' => $exception::class,
            ]);
        }
    }
}
