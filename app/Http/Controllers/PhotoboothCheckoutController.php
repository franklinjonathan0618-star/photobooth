<?php

namespace App\Http\Controllers;

use App\Http\Requests\CreatePhotoboothOrderRequest;
use App\Services\CreatePhotoboothOrder;
use App\Services\MidtransGatewayException;
use App\Services\MidtransSnapService;
use Illuminate\Http\JsonResponse;
use Illuminate\View\View;

class PhotoboothCheckoutController extends Controller
{
    public function show(): View
    {
        return view('photobooth.checkout');
    }

    public function store(
        CreatePhotoboothOrderRequest $request,
        CreatePhotoboothOrder $createPhotoboothOrder,
        MidtransSnapService $midtransSnapService,
    ): JsonResponse {
        $order = $createPhotoboothOrder->handle($request->validated());

        try {
            $transaction = $midtransSnapService->createTransaction($order);
        } catch (MidtransGatewayException $exception) {
            $order->forceFill([
                'payment_status' => 'failed',
            ])->save();

            return response()->json([
                'message' => $exception->getMessage(),
                'order_url' => route('photobooth.orders.show', $order->public_id),
            ], 502);
        }

        $order->forceFill([
            'snap_token' => $transaction['token'],
            'snap_redirect_url' => $transaction['redirect_url'],
        ])->save();

        return response()->json([
            'order_url' => route('photobooth.orders.show', $order->public_id),
            'snap_token' => $transaction['token'],
            'payment_url' => $transaction['redirect_url'],
        ], 201);
    }
}
