import { renderPhotostrip } from './photo-renderer.js';
import { readPhotos, readLayout, readStripCustomization } from './photo-storage.js';

function loadSnapScript(checkoutPage) {
    const clientKey = checkoutPage.dataset.snapClientKey;

    if (!clientKey) {
        throw new Error('Client Key Midtrans belum dikonfigurasi.');
    }

    if (window.snap && typeof window.snap.embed === 'function') {
        return Promise.resolve(window.snap);
    }

    const host = checkoutPage.dataset.snapEnvironment === 'production'
        ? 'app.midtrans.com'
        : 'app.sandbox.midtrans.com';

    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `https://${host}/snap/snap.js?client-key=${encodeURIComponent(clientKey)}`;
        script.async = true;
        script.onload = () => {
            if (window.snap && typeof window.snap.embed === 'function') {
                resolve(window.snap);
                return;
            }

            reject(new Error('Komponen pembayaran Midtrans tidak tersedia.'));
        };
        script.onerror = () => reject(new Error('Halaman pembayaran Midtrans tidak dapat dimuat.'));
        document.head.appendChild(script);
    });
}

export function initializeCheckout(form) {
    const submitButton = form.querySelector('[data-checkout-submit]');
    const message = form.querySelector('[data-checkout-message]');
    const orderLink = form.querySelector('[data-checkout-order-link]');
    const checkoutPage = form.closest('[data-checkout-page]');
    const paymentMessage = checkoutPage.querySelector('[data-payment-message]');
    const paymentContainer = checkoutPage.querySelector('[data-payment-container]');
    const paymentFallback = checkoutPage.querySelector('[data-payment-fallback]');

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        message.textContent = '';
        orderLink.hidden = true;
        paymentFallback.hidden = true;
        submitButton.disabled = true;
        submitButton.textContent = 'Menyiapkan QR pembayaran...';
        let paymentCreated = false;

        try {
            const photos = readPhotos();

            if (photos.length === 0) {
                throw new Error('Foto tidak ditemukan. Kembali ke studio dan ambil foto terlebih dahulu.');
            }

            const layout = readLayout();
            const formData = new FormData(form);

            formData.append('layout', layout);
            photos.forEach((photo) => formData.append('photos[]', photo));

            if (layout === 'strip') {
                const customization = readStripCustomization();
                formData.append('composite_photo', await renderPhotostrip(photos, customization));
            }

            const response = await fetch(form.action, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                },
                body: formData,
                credentials: 'same-origin',
            });
            const result = await response.json();

            if (
                response.ok
                && typeof result.snap_token === 'string'
                && typeof result.payment_url === 'string'
                && typeof result.order_url === 'string'
            ) {
                paymentCreated = true;
                paymentContainer.hidden = false;
                paymentMessage.textContent = 'Memuat QR pembayaran...';
                paymentFallback.href = result.payment_url;
                orderLink.href = result.order_url;
                orderLink.hidden = false;
                form.querySelectorAll('input').forEach((input) => {
                    input.disabled = true;
                });
                submitButton.textContent = 'QR pembayaran dibuat';

                try {
                    const snap = await loadSnapScript(checkoutPage);

                    snap.embed(result.snap_token, {
                        embedId: paymentContainer.id,
                        onSuccess: () => {
                            paymentMessage.textContent = 'Pembayaran berhasil. Menyiapkan pengiriman foto...';
                            window.location.assign(result.order_url);
                        },
                        onPending: () => {
                            paymentMessage.textContent = 'Menunggu pembayaran QRIS. Selesaikan pembayaran melalui QR di atas.';
                        },
                        onError: () => {
                            paymentMessage.textContent = 'Pembayaran belum berhasil. Kamu dapat membuka halaman pembayaran Midtrans.';
                            paymentFallback.hidden = false;
                        },
                    });
                } catch (error) {
                    paymentMessage.textContent = error instanceof Error
                        ? error.message
                        : 'QR pembayaran tidak dapat dimuat.';
                    paymentFallback.hidden = false;
                }

                return;
            }

            if (typeof result.order_url === 'string') {
                orderLink.href = result.order_url;
                orderLink.hidden = false;
            }

            const firstError = Object.values(result.errors || {}).flat()[0];
            message.textContent = firstError || result.message || 'Pesanan belum dapat diproses. Silakan coba lagi.';
        } catch (error) {
            message.textContent = error instanceof Error
                ? error.message
                : 'Pesanan belum dapat diproses. Silakan coba lagi.';
        } finally {
            if (!paymentCreated) {
                submitButton.disabled = false;
                submitButton.textContent = 'Buat QR pembayaran';
            }
        }
    });
}
