@extends('layouts.photobooth')

@section('title', 'Ruang Kilat — Kirim foto')

@section('content')
    <section
        class="checkout-page"
        data-checkout-page
        data-snap-client-key="{{ config('services.midtrans.client_key') }}"
        data-snap-environment="{{ config('services.midtrans.is_production') ? 'production' : 'sandbox' }}"
    >
        <header class="checkout-heading">
            <p class="eyebrow"><span>03</span> KIRIM FOTO</p>
            <h1>Foto ke emailmu<span>.</span></h1>
            <p>Isi kontakmu, lalu bayar dengan GoPay atau QRIS. Foto dikirim setelah pembayaran berhasil.</p>
        </header>

        <div class="checkout-grid">
            <section class="checkout-card">
                <h2>Kontak pemesan</h2>
                <form action="{{ route('photobooth.checkout.store') }}" method="POST" data-checkout-form>
                    @csrf
                    <div class="checkout-fields">
                        <label for="checkout-email">
                            Email
                            <input id="checkout-email" type="email" name="email" autocomplete="email" maxlength="255" required>
                        </label>
                        <label for="checkout-phone">
                            Nomor telepon
                            <input id="checkout-phone" type="tel" name="phone" autocomplete="tel" maxlength="24" placeholder="08xxxxxxxxxx" required>
                        </label>
                        <button class="checkout-submit" type="submit" data-checkout-submit>
                            Buat QR pembayaran
                        </button>
                        <p class="checkout-message" data-checkout-message role="alert" aria-live="polite"></p>
                        <a class="checkout-order-link" data-checkout-order-link hidden>Buka status pesanan</a>
                    </div>
                </form>
            </section>

            <aside class="checkout-card checkout-summary" aria-label="Pembayaran GoPay atau QRIS">
                <h2>Pembayaran GoPay / QRIS</h2>
                <div class="checkout-price">
                    <span>Total pembayaran</span>
                    <strong>Rp {{ number_format(config('photobooth.price_rupiah'), 0, ',', '.') }}</strong>
                </div>
                <p class="payment-note" data-payment-message role="status" aria-live="polite">QR pembayaran akan tampil di sini setelah kamu mengisi email dan nomor telepon.</p>
                <div id="midtrans-snap-container" class="checkout-snap-container" data-payment-container hidden></div>
                <a
                    class="checkout-payment-fallback"
                    data-payment-fallback
                    target="_blank"
                    rel="noopener noreferrer"
                    hidden
                >Buka halaman pembayaran Midtrans</a>
                <p>Foto dikirim ke email setelah pembayaran dikonfirmasi. Jika pengiriman email gagal, kamu bisa mencoba lagi dari halaman status pesanan.</p>
            </aside>
        </div>
    </section>
@endsection
