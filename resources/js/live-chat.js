const chatContainer = document.querySelector('#n8n-chat');
const webhookUrl = chatContainer?.dataset.webhookUrl;

if (chatContainer && webhookUrl) {
    import('https://cdn.jsdelivr.net/npm/%40n8n/chat/dist/chat.bundle.es.js')
        .then(({ createChat }) => {
            createChat({
                webhookUrl,
                target: '#n8n-chat',
                mode: 'window',
                defaultLanguage: 'id',
                loadPreviousSession: false,
                initialMessages: [
                    'Halo! Selamat datang di Ruang Kilat.',
                    'Kamu bisa bertanya kepada AI atau ketik "Hubungi admin" untuk meminta bantuan admin melalui Telegram.',
                ],
                i18n: {
                    id: {
                        title: 'Bantuan Ruang Kilat',
                        subtitle: 'Tanya AI atau minta bantuan admin',
                        footer: '',
                        getStarted: 'Mulai percakapan',
                        inputPlaceholder: 'Tulis pesan kamu...',
                    },
                },
            });
        })
        .catch(() => {
            chatContainer.textContent = 'Live chat sedang tidak tersedia. Silakan coba lagi nanti.';
            chatContainer.setAttribute('role', 'status');
        });
}
