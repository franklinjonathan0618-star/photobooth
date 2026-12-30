<?php

namespace Tests\Feature;

use App\Mail\PhotoboothPhotos;
use App\Models\PhotoboothOrder;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class PhotoboothEmailDeliveryTest extends TestCase
{
    use LazilyRefreshDatabase;

    private const JPEG_DATA_URL = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAH/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/AKf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/AKf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/AKf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAwE/AKf/2Q==';

    public function test_checkout_form_displays_qris_payment_details(): void
    {
        $response = $this->get(route('photobooth.checkout'));

        $response->assertOk()
            ->assertViewIs('photobooth.checkout')
            ->assertSeeText('Foto dikirim setelah pembayaran berhasil.')
            ->assertSeeText('Pembayaran GoPay / QRIS')
            ->assertSeeText('Rp 1.000');
    }

    public function test_order_saves_photos_and_sends_the_selected_photostrip_by_email(): void
    {
        Storage::fake('local');
        Mail::fake();
        config(['mail.default' => 'smtp']);

        $order = $this->createPendingOrder($this->validPayload());
        Http::assertSent(fn (Request $request): bool => $request->url() === 'https://app.sandbox.midtrans.com/snap/v1/transactions'
            && $request['transaction_details']['gross_amount'] === 1000
            && $request['enabled_payments'] === ['qris', 'gopay']);
        $this->notifySuccessfulPayment($order)->assertOk();
        $order = $order->fresh()->load('photos');

        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('sent', $order->delivery_status);
        $this->assertSame(1000, $order->amount);
        $this->assertSame('snap-token-test', $order->snap_token);
        $this->assertCount(2, $order->photos);

        foreach ($order->photos as $photo) {
            $this->assertSame('local', $photo->disk);
            Storage::disk('local')->assertExists($photo->path);
        }

        Mail::assertSent(PhotoboothPhotos::class, function (PhotoboothPhotos $mail) use ($order): bool {
            $strip = $order->photos->firstWhere('kind', 'strip');

            return $strip !== null
                && $mail->hasTo($order->email)
                && count($mail->attachments()) === 1
                && $mail->hasAttachment(
                    Attachment::fromStorageDisk('local', $strip->path)
                        ->as('ruang-kilat-photostrip.jpg')
                        ->withMime('image/jpeg'),
                );
        });
    }

    public function test_separate_layout_attaches_each_original_photo(): void
    {
        Storage::fake('local');
        Mail::fake();
        config(['mail.default' => 'smtp']);
        $payload = $this->validPayload();
        $payload['layout'] = 'separate';
        $payload['photos'] = array_fill(0, 3, self::JPEG_DATA_URL);
        unset($payload['composite_photo']);

        $order = $this->createPendingOrder($payload);
        $this->notifySuccessfulPayment($order)->assertOk();
        $order = $order->fresh()->load('photos');

        $this->assertCount(3, $order->photos);
        Mail::assertSent(PhotoboothPhotos::class, fn (PhotoboothPhotos $mail): bool => count($mail->attachments()) === 3);
    }

    public function test_payment_is_confirmed_and_email_delivery_stays_retryable_when_mail_is_not_configured(): void
    {
        Storage::fake('local');
        Mail::fake();
        config(['mail.default' => 'log']);

        $order = $this->createPendingOrder($this->validPayload());
        $response = $this->notifySuccessfulPayment($order);

        $response->assertOk()
            ->assertJsonPath('message', 'Notifikasi pembayaran diterima.');
        $order->refresh();

        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('failed', $order->delivery_status);
        Mail::assertNothingOutgoing();
    }

    public function test_failed_email_can_be_retried_after_smtp_is_configured(): void
    {
        Storage::fake('local');
        Mail::fake();
        config(['mail.default' => 'log']);

        $order = $this->createPendingOrder($this->validPayload());
        $this->notifySuccessfulPayment($order)->assertOk();
        $order->refresh();

        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('failed', $order->delivery_status);

        config(['mail.default' => 'smtp']);

        $response = $this->post(route('photobooth.orders.resend', $order->public_id));

        $response->assertRedirect(route('photobooth.orders.show', $order->public_id));
        $this->assertSame('sent', $order->fresh()->delivery_status);
        Mail::assertSent(PhotoboothPhotos::class);
    }

    public function test_invalid_photo_is_rejected_without_saving_an_order_or_sending_email(): void
    {
        Storage::fake('local');
        Mail::fake();
        config(['mail.default' => 'smtp']);
        $payload = $this->validPayload();
        $payload['photos'] = ['data:image/png;base64,ZmFrZQ=='];

        $response = $this->postJson(route('photobooth.checkout.store'), $payload);

        $response->assertUnprocessable()
            ->assertJsonValidationErrors(['photos.0']);

        $this->assertDatabaseCount('photobooth_orders', 0);
        Mail::assertNothingOutgoing();
    }

    public function test_order_status_shows_payment_and_email_success_without_download_controls(): void
    {
        Storage::fake('local');
        Mail::fake();
        config(['mail.default' => 'smtp']);
        $order = $this->createPendingOrder($this->validPayload());
        $this->notifySuccessfulPayment($order)->assertOk();

        $response = $this->get(route('photobooth.orders.show', $order->public_id));

        $response->assertOk()
            ->assertSeeText('Pembayaran berhasil')
            ->assertSeeText('Email berhasil dikirim')
            ->assertSeeText('Cek inbox kamu.')
            ->assertDontSeeText('Unduh photostrip');
    }

    public function test_photos_cannot_be_resent_before_payment_is_confirmed(): void
    {
        Storage::fake('local');
        Mail::fake();
        config(['mail.default' => 'smtp']);
        $order = $this->createPendingOrder($this->validPayload());

        $response = $this->post(route('photobooth.orders.resend', $order->public_id));

        $response->assertRedirect(route('photobooth.orders.show', $order->public_id));
        $this->assertSame('pending', $order->fresh()->payment_status);
        Mail::assertNothingOutgoing();
    }

    public function test_duplicate_payment_notifications_do_not_send_photos_twice(): void
    {
        Storage::fake('local');
        Mail::fake();
        config(['mail.default' => 'smtp']);
        $order = $this->createPendingOrder($this->validPayload());

        $this->notifySuccessfulPayment($order)->assertOk();
        $this->notifySuccessfulPayment($order)->assertOk();

        Mail::assertSentTimes(PhotoboothPhotos::class, 1);
        $this->assertSame('sent', $order->fresh()->delivery_status);
    }

    /**
     * @param  array{email: string, phone: string, layout: string, photos: array<int, string>, composite_photo?: string}  $payload
     */
    private function createPendingOrder(array $payload): PhotoboothOrder
    {
        $this->configureMidtrans();

        $response = $this->postJson(route('photobooth.checkout.store'), $payload);

        $response->assertCreated()
            ->assertJsonStructure(['order_url', 'snap_token', 'payment_url']);

        return PhotoboothOrder::query()->sole();
    }

    private function notifySuccessfulPayment(PhotoboothOrder $order): TestResponse
    {
        $serverKey = 'SB-Mid-server-test';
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
            'transaction_id' => 'transaction-test',
            'payment_type' => 'qris',
        ]);
    }

    private function configureMidtrans(): void
    {
        config([
            'services.midtrans.server_key' => 'SB-Mid-server-test',
            'services.midtrans.client_key' => 'SB-Mid-client-test',
            'services.midtrans.merchant_id' => '',
            'services.midtrans.is_production' => false,
        ]);

        Http::preventStrayRequests();
        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-test',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-test',
            ]),
        ]);
    }

    /**
     * @return array{email: string, phone: string, layout: string, photos: array<int, string>, composite_photo: string}
     */
    private function validPayload(): array
    {
        return [
            'email' => 'customer@example.com',
            'phone' => '081234567890',
            'layout' => 'strip',
            'photos' => [self::JPEG_DATA_URL],
            'composite_photo' => self::JPEG_DATA_URL,
        ];
    }
}
