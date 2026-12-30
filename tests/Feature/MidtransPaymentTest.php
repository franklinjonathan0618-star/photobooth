<?php

namespace Tests\Feature;

use App\Models\PhotoboothOrder;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class MidtransPaymentTest extends TestCase
{
    use LazilyRefreshDatabase;

    /**
     * A basic feature test example.
     */
    public function test_example(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
    }

    public function test_invalid_webhook_signature_does_not_mark_an_order_as_paid(): void
    {
        config([
            'services.midtrans.server_key' => 'SB-Mid-server-test',
            'services.midtrans.merchant_id' => 'merchant-test',
        ]);
        Mail::fake();

        $order = PhotoboothOrder::query()->create([
            'public_id' => (string) Str::uuid(),
            'email' => 'customer@example.com',
            'phone' => '081234567890',
            'layout' => 'strip',
            'amount' => 1000,
            'payment_status' => 'pending',
            'midtrans_order_id' => 'RK-'.Str::uuid(),
            'delivery_status' => 'pending',
        ]);

        $response = $this->postJson(route('midtrans.webhook'), [
            'order_id' => $order->midtrans_order_id,
            'status_code' => '200',
            'gross_amount' => '1000.00',
            'signature_key' => str_repeat('a', 128),
            'transaction_status' => 'settlement',
            'merchant_id' => 'merchant-test',
        ]);

        $response->assertForbidden()
            ->assertJsonPath('message', 'Signature pembayaran tidak valid.');
        $this->assertSame('pending', $order->fresh()->payment_status);
        Mail::assertNothingOutgoing();
    }

    public function test_returns_403_for_invalid_signature_with_order_id_longer_than_50_characters(): void
    {
        config([
            'services.midtrans.server_key' => 'SB-Mid-server-test',
        ]);

        $response = $this->postJson(route('midtrans.webhook'), [
            'order_id' => str_repeat('T', 66),
            'status_code' => '200',
            'gross_amount' => '1000.00',
            'signature_key' => str_repeat('a', 128),
            'transaction_status' => 'settlement',
        ]);

        $response->assertForbidden()
            ->assertJsonPath('message', 'Signature pembayaran tidak valid.');
    }

    public function test_returns_404_when_dedicated_signature_secret_validates_an_unknown_long_order_id(): void
    {
        $serverKey = 'SB-Mid-server-api-test';
        $signatureSecretKey = 'Mid-signature-secret-test';
        $orderId = str_repeat('T', 66);

        config([
            'services.midtrans.server_key' => $serverKey,
            'services.midtrans.signature_secret_key' => $signatureSecretKey,
        ]);

        $response = $this->postJson(route('midtrans.webhook'), [
            'order_id' => $orderId,
            'status_code' => '200',
            'gross_amount' => '1000.00',
            'signature_key' => hash(
                'sha512',
                $orderId.'2001000.00'.$signatureSecretKey,
            ),
            'transaction_status' => 'settlement',
        ]);

        $response->assertNotFound()
            ->assertJsonPath('message', 'Pesanan tidak ditemukan.');
    }

    public function test_successful_payment_sends_one_normalized_notification_to_n8n(): void
    {
        $serverKey = 'SB-Mid-server-n8n-test';
        $webhookUrl = 'https://n8n.example.test/webhook/photobooth-payment-paid';
        $order = $this->createPendingOrderForWebhook();

        config([
            'services.midtrans.server_key' => $serverKey,
            'services.midtrans.signature_secret_key' => $serverKey,
            'services.n8n.photobooth_webhook_url' => $webhookUrl,
            'services.n8n.webhook_secret' => 'n8n-secret-test',
            'mail.default' => 'log',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            $webhookUrl => Http::response([], 200),
        ]);

        $this->sendSuccessfulPaymentNotification($order, $serverKey)->assertOk();
        $this->sendSuccessfulPaymentNotification($order, $serverKey)->assertOk();

        Http::assertSent(fn (Request $request): bool => $request->url() === $webhookUrl
            && $request->hasHeader('X-Webhook-Secret', 'n8n-secret-test')
            && $request['event'] === 'payment.paid'
            && $request['public_id'] === $order->public_id
            && $request['order_id'] === $order->midtrans_order_id
            && $request['amount'] === 1000
            && $request['layout'] === 'strip'
            && $request['payment_type'] === 'qris');
        Http::assertSentCount(1);
        $this->assertSame('paid', $order->fresh()->payment_status);
    }

    public function test_n8n_failure_does_not_reject_midtrans_payment_notification(): void
    {
        $serverKey = 'SB-Mid-server-n8n-test';
        $webhookUrl = 'https://n8n.example.test/webhook/photobooth-payment-paid';
        $order = $this->createPendingOrderForWebhook();

        config([
            'services.midtrans.server_key' => $serverKey,
            'services.midtrans.signature_secret_key' => $serverKey,
            'services.n8n.photobooth_webhook_url' => $webhookUrl,
            'mail.default' => 'log',
        ]);
        Http::preventStrayRequests();
        Http::fake([
            $webhookUrl => Http::response([], 503),
        ]);

        $response = $this->sendSuccessfulPaymentNotification($order, $serverKey);

        $response->assertOk()
            ->assertJsonPath('message', 'Notifikasi pembayaran diterima.');
        $this->assertSame('paid', $order->fresh()->payment_status);
    }

    private function createPendingOrderForWebhook(): PhotoboothOrder
    {
        return PhotoboothOrder::query()->create([
            'public_id' => (string) Str::uuid(),
            'email' => 'customer@example.com',
            'phone' => '081234567890',
            'layout' => 'strip',
            'amount' => 1000,
            'payment_status' => 'pending',
            'midtrans_order_id' => 'RK-'.Str::uuid(),
            'delivery_status' => 'pending',
        ]);
    }

    private function sendSuccessfulPaymentNotification(PhotoboothOrder $order, string $serverKey): TestResponse
    {
        $statusCode = '200';
        $grossAmount = '1000.00';

        return $this->postJson(route('midtrans.webhook'), [
            'order_id' => $order->midtrans_order_id,
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'signature_key' => hash(
                'sha512',
                $order->midtrans_order_id.$statusCode.$grossAmount.$serverKey,
            ),
            'transaction_status' => 'settlement',
            'transaction_id' => 'transaction-n8n-test',
            'payment_type' => 'qris',
        ]);
    }
}
