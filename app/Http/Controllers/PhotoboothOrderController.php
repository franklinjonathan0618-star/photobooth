<?php

namespace App\Http\Controllers;

use App\Models\PhotoboothOrder;
use App\Services\NotifyPhotoboothPaymentToN8n;
use App\Services\PhotoDeliveryException;
use App\Services\SendPhotoboothPhotos;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\View\View;

class PhotoboothOrderController extends Controller
{
    public function show(
        PhotoboothOrder $order,
        SendPhotoboothPhotos $sendPhotoboothPhotos,
        NotifyPhotoboothPaymentToN8n $notifyPhotoboothPaymentToN8n,
    ): View {
        if ($order->payment_status !== 'paid' && is_string($order->midtrans_order_id) && $order->midtrans_order_id !== '') {
            $this->syncPaymentStatusFromMidtrans($order, $sendPhotoboothPhotos, $notifyPhotoboothPaymentToN8n);
        }

        return view('photobooth.order', compact('order'));
    }

    public function resend(PhotoboothOrder $order, SendPhotoboothPhotos $sendPhotoboothPhotos): RedirectResponse
    {
        try {
            $sendPhotoboothPhotos->handle($order);
        } catch (PhotoDeliveryException $exception) {
            return redirect()
                ->route('photobooth.orders.show', $order->public_id)
                ->with('email_error', $exception->getMessage());
        }

        return redirect()
            ->route('photobooth.orders.show', $order->public_id)
            ->with('email_sent', 'Foto berhasil dikirim ulang. Periksa inbox dan folder spam.');
    }

    private function syncPaymentStatusFromMidtrans(
        PhotoboothOrder $order,
        SendPhotoboothPhotos $sendPhotoboothPhotos,
        NotifyPhotoboothPaymentToN8n $notifyPhotoboothPaymentToN8n,
    ): void {
        $serverKey = config('services.midtrans.server_key');

        if (! is_string($serverKey) || $serverKey === '') {
            return;
        }

        $baseUrl = config('services.midtrans.is_production')
            ? 'https://api.midtrans.com'
            : 'https://api.sandbox.midtrans.com';

        try {
            $response = Http::withBasicAuth($serverKey, '')
                ->connectTimeout(3)
                ->timeout(10)
                ->get("{$baseUrl}/v2/{$order->midtrans_order_id}/status");

            if (! $response->successful()) {
                return;
            }

            $payload = $response->json();
            $statusCode = $payload['status_code'] ?? null;
            $transactionStatus = $payload['transaction_status'] ?? null;
            $fraudStatus = $payload['fraud_status'] ?? null;

            $isPaid = $statusCode === '200' && (
                $transactionStatus === 'settlement'
                || ($transactionStatus === 'capture' && $fraudStatus === 'accept')
            );

            $shouldSendPhotos = false;

            if ($isPaid) {
                $shouldSendPhotos = DB::transaction(function () use ($order, $payload): bool {
                    $lockedOrder = PhotoboothOrder::query()
                        ->whereKey($order->getKey())
                        ->lockForUpdate()
                        ->firstOrFail();

                    if ($lockedOrder->payment_status !== 'paid') {
                        $lockedOrder->forceFill([
                            'payment_status' => 'paid',
                            'paid_at' => now(),
                            'midtrans_transaction_id' => $payload['transaction_id'] ?? null,
                            'midtrans_payment_type' => $payload['payment_type'] ?? null,
                        ])->save();

                        return true;
                    }

                    return false;
                });
            } elseif (in_array($transactionStatus, ['deny', 'cancel', 'expire'], true)) {
                DB::transaction(function () use ($order, $payload): void {
                    $lockedOrder = PhotoboothOrder::query()
                        ->whereKey($order->getKey())
                        ->lockForUpdate()
                        ->firstOrFail();

                    if ($lockedOrder->payment_status !== 'paid') {
                        $lockedOrder->forceFill([
                            'payment_status' => 'failed',
                            'midtrans_transaction_id' => $payload['transaction_id'] ?? null,
                            'midtrans_payment_type' => $payload['payment_type'] ?? null,
                        ])->save();
                    }
                });
            }

            $order->refresh();

            if ($shouldSendPhotos) {
                $notifyPhotoboothPaymentToN8n->handle($order);

                try {
                    $sendPhotoboothPhotos->handle($order);
                } catch (PhotoDeliveryException $exception) {
                    Log::warning('Payment was synced via Midtrans API but photobooth photo delivery failed.', [
                        'order_id' => $order->midtrans_order_id,
                        'exception' => $exception->getMessage(),
                    ]);
                }
            }
        } catch (\Throwable $exception) {
            Log::warning('Failed to sync payment status from Midtrans.', [
                'order_id' => $order->midtrans_order_id,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
