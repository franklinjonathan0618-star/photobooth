const chatContainer = document.querySelector('#n8n-chat');
const webhookUrl = chatContainer?.dataset.webhookUrl;
const conversationUrl = chatContainer?.dataset.conversationUrl;
const messagesWebhookUrl = chatContainer?.dataset.messagesWebhookUrl;
const conversationStorageKey = 'ruang-kilat-live-chat';
const pollingInterval = 4000;
const receivedAdminMessages = new Map();
let lastRenderedMessageTimestamp = 0;

async function createOrRestoreConversation() {
    try {
        const savedConversation = JSON.parse(localStorage.getItem(conversationStorageKey) || 'null');

        if (
            savedConversation
            && typeof savedConversation.conversationId === 'string'
            && savedConversation.conversationId.length > 0
            && typeof savedConversation.accessToken === 'string'
            && savedConversation.accessToken.length > 0
        ) {
            return savedConversation;
        }
    } catch {
        localStorage.removeItem(conversationStorageKey);
    }

    const response = await fetch(conversationUrl, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error('Percakapan live chat belum dapat dimulai.');
    }

    const payload = await response.json();
    if (
        typeof payload.conversation_id !== 'string'
        || payload.conversation_id.length === 0
        || typeof payload.access_token !== 'string'
        || payload.access_token.length === 0
    ) {
        throw new Error('Token akses percakapan tidak tersedia.');
    }

    const conversation = {
        conversationId: payload.conversation_id,
        accessToken: payload.access_token,
    };

    localStorage.setItem(conversationStorageKey, JSON.stringify(conversation));

    return conversation;
}

function getMessagesList() {
    const messagesList = chatContainer.querySelector('.chat-message-list')
        || chatContainer.querySelector('.chat-messages-list')
        || chatContainer.querySelector('[class*="messages-list"]')
        || chatContainer.querySelector('[role="log"]')
        || chatContainer.querySelector('.chat-body');

    return messagesList;
}

function getMessageTimestamp(message) {
    const rawTimestamp = message.createdAt
        || message.created_at
        || message.timestamp
        || '';
    const numericTimestamp = Number(rawTimestamp);
    const timestamp = Number.isFinite(numericTimestamp) && numericTimestamp > 0
        ? (numericTimestamp < 1_000_000_000_000 ? numericTimestamp * 1000 : numericTimestamp)
        : Date.parse(String(rawTimestamp).replace(' ', 'T'));

    return Number.isFinite(timestamp) ? timestamp : Date.now();
}

function formatMessageTime(timestamp) {
    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(timestamp));
}

function addMessageTime(messageElement, timestamp) {
    messageElement.dataset.supportTimestamp = String(timestamp);

    if (messageElement.querySelector(':scope > .support-message-time')) {
        return;
    }

    const time = document.createElement('time');
    time.className = 'support-message-time';
    time.dateTime = new Date(timestamp).toISOString();
    time.textContent = formatMessageTime(timestamp);
    messageElement.appendChild(time);
}

function timestampNativeMessages(messagesList) {
    const nativeMessages = messagesList.querySelectorAll(
        ':scope > .chat-message:not(.chat-message-typing)',
    );

    nativeMessages.forEach((messageElement) => {
        if (messageElement.dataset.supportTimestamp) {
            return;
        }

        lastRenderedMessageTimestamp = Math.max(Date.now(), lastRenderedMessageTimestamp + 1);
        addMessageTime(messageElement, lastRenderedMessageTimestamp);
    });
}

function insertAdminMessage(messagesList, message) {
    const messageId = Number(message.id);
    const existingMessage = messagesList.querySelector(
        `[data-support-message-id="${messageId}"]`,
    );

    if (existingMessage) {
        return;
    }

    const messageElement = document.createElement('article');
    messageElement.className = 'support-admin-message';
    messageElement.dataset.supportMessageId = String(messageId);
    messageElement.setAttribute('aria-live', 'polite');

    const sender = document.createElement('span');
    sender.className = 'support-admin-message-sender';
    sender.textContent = 'Admin Ruang Kilat';

    const body = document.createElement('p');
    body.className = 'support-admin-message-body';
    body.textContent = message.body;

    const timestamp = getMessageTimestamp(message);
    addMessageTime(messageElement, timestamp);
    messageElement.prepend(sender, body);

    messagesList.appendChild(messageElement);
}

function sortMessagesByTimestamp(messagesList) {
    const messages = Array.from(messagesList.children).filter((element) => (
        element.matches('.chat-message:not(.chat-message-typing), .support-admin-message')
        && Number.isFinite(Number(element.dataset.supportTimestamp))
    ));
    const sortedMessages = [...messages].sort((first, second) => (
        Number(first.dataset.supportTimestamp) - Number(second.dataset.supportTimestamp)
    ));

    sortedMessages.forEach((messageElement, index) => {
        const currentMessage = messagesList.children[index];

        if (currentMessage !== messageElement) {
            messagesList.insertBefore(messageElement, currentMessage || null);
        }
    });
}

function renderMessages() {
    const messagesList = getMessagesList();

    if (!messagesList) {
        return false;
    }

    timestampNativeMessages(messagesList);
    receivedAdminMessages.forEach((message) => insertAdminMessage(messagesList, message));
    sortMessagesByTimestamp(messagesList);

    return true;
}

function observeChatRenders() {
    const observer = new MutationObserver(renderMessages);

    observer.observe(chatContainer, {
        childList: true,
        subtree: true,
    });
}

async function pollAdminMessages(conversation) {
    const url = new URL(messagesWebhookUrl);
    let lastMessageId = 0;

    async function poll() {
        try {
            url.searchParams.set('conversation_id', conversation.conversationId);
            url.searchParams.set('access_token', conversation.accessToken);
            url.searchParams.set('after_id', String(lastMessageId));

            const response = await fetch(url, {
                headers: {
                    Accept: 'application/json',
                    'ngrok-skip-browser-warning': '1',
                },
            });

            if (!response.ok) {
                return;
            }

            const payload = await response.json();

            for (const message of payload.messages || []) {
                receivedAdminMessages.set(Number(message.id), message);
                lastMessageId = Math.max(lastMessageId, Number(message.id) || 0);
            }

            renderMessages();
        } catch {
            // A later polling attempt will retry if the connection is temporarily unavailable.
        }
    }

    await poll();
    window.setInterval(poll, pollingInterval);
}

async function initializeSupportChat() {
    if (!chatContainer || !webhookUrl || !conversationUrl || !messagesWebhookUrl) {
        return;
    }

    try {
        const conversation = await createOrRestoreConversation();
        const { createChat } = await import('https://cdn.jsdelivr.net/npm/@n8n/chat/dist/chat.bundle.es.js');

        observeChatRenders();
        createChat({
            webhookUrl,
            target: '#n8n-chat',
            mode: 'window',
            defaultLanguage: 'id',
            loadPreviousSession: true,
            metadata: {
                conversation_id: conversation.conversationId,
                access_token: conversation.accessToken,
            },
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

        await pollAdminMessages(conversation);
    } catch {
        chatContainer.textContent = 'Live chat sedang tidak tersedia. Silakan coba lagi nanti.';
        chatContainer.setAttribute('role', 'status');
    }
}

initializeSupportChat();
