@extends('layouts.photobooth')

@section('title', 'Ruang Kilat — Status pesanan')

@section('content')
    <section class="order-page">
        <header class="order-heading">
            <p class="eyebrow"><span>04</span> STATUS PESANAN</p>
            <h1>Pesanan kamu<span>.</span></h1>
            <p>Nomor pesanan: {{ $order->public_id }}</p>
        </header>

        <section class="order-card">
            @if ($order->payment_status === 'failed')
                <span class="order-status is-failed">Pembayaran gagal</span>
                <h2>Pembayaran belum berhasil.</h2>
                <p>Transaksi gagal atau kedaluwarsa. Kembali ke studio untuk membuat pesanan baru.</p>
            @elseif ($order->payment_status !== 'paid')
                <span class="order-status">Menunggu pembayaran</span>
                <h2>Selesaikan pembayaran QRIS.</h2>
                <p>{{ session('email_error', 'Pembayaran belum dikonfirmasi. Setelah membayar, muat ulang halaman ini jika status belum berubah.') }}</p>
            @elseif (session('email_sent') || $order->delivery_status === 'sent')
                <span class="order-status is-sent">Pembayaran berhasil</span>
                <span class="order-status is-sent">Email berhasil dikirim</span>
                <h2>Cek inbox kamu.</h2>
                <p>Foto dikirim ke alamat email yang kamu masukkan. Jika belum terlihat, periksa folder spam atau promosi.</p>
            @elseif ($order->delivery_status === 'failed')
                <span class="order-status is-sent">Pembayaran berhasil</span>
                <span class="order-status is-failed">Email belum terkirim</span>
                <h2>Pengiriman foto gagal.</h2>
                <p>{{ session('email_error', 'Periksa konfigurasi email aplikasi, lalu coba kirim ulang.') }}</p>
                <form action="{{ route('photobooth.orders.resend', $order->public_id) }}" method="POST">
                    @csrf
                    <button class="email-resend-button" type="submit">Coba kirim ulang</button>
                </form>
            @else
                <span class="order-status is-sent">Pembayaran berhasil</span>
                <span class="order-status">Menyiapkan email</span>
                <h2>Pembayaran dikonfirmasi.</h2>
                <p>Foto sedang disiapkan untuk dikirim ke emailmu. Muat ulang halaman ini sebentar lagi.</p>
            @endif

            <a class="order-back-link" href="{{ route('photobooth.capture') }}">Kembali ke studio</a>
        </section>
    </section>
@endsection
