import { renderPhotostrip, STRIP_THEMES } from './photo-renderer.js';
import {
    readPhotos,
    readLayout,
    saveLayout,
    readStripCustomization,
    saveStripCustomization,
} from './photo-storage.js';

const POPULAR_EMOJIS = [
    '❤️', '✨', '🌸', '🎀', '🧸', '📸', '✌️', '😎',
    '💖', '🔥', '⭐', '🎉', '🌷', '🐾', '🌻', '🌙',
    '💫', '🍀', '🕶️', '👑',
];

export function initializeArrangement(page) {
    const captureUrl = page.dataset.captureUrl;
    const checkoutUrl = page.dataset.checkoutUrl;
    const photoCount = page.querySelector('[data-layout-photo-count]');
    const layoutError = page.querySelector('[data-layout-error]');
    const stripPreview = page.querySelector('[data-strip-preview]');
    const separatePreview = page.querySelector('[data-separate-preview]');
    const resultTitle = page.querySelector('[data-result-title]');
    const resultNote = page.querySelector('[data-result-note]');
    const checkoutLink = page.querySelector('[data-checkout-link]');
    const layoutOptions = [...page.querySelectorAll('[data-layout-option]')];

    // Strip customizer elements
    const stripCustomizer = page.querySelector('[data-strip-customizer]');
    const themePicker = page.querySelector('[data-theme-picker]');
    const emojiPalette = page.querySelector('[data-emoji-palette]');
    const textInput = page.querySelector('[data-text-input]');
    const addTextButton = page.querySelector('[data-add-text]');
    const clearItemsButton = page.querySelector('[data-clear-items]');
    const stripStage = page.querySelector('[data-strip-stage]');
    const stripBaseImage = page.querySelector('[data-strip-base-image]');
    const stripOverlay = page.querySelector('[data-strip-overlay]');

    let photos = [];
    let customization = readStripCustomization();

    function showError(message) {
        layoutError.textContent = message;
        layoutError.hidden = false;
        checkoutLink.hidden = true;
    }

    function generateId() {
        return `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    }

    function mountOverlayItem(item) {
        const itemElement = document.createElement('div');
        itemElement.className = 'strip-item';
        itemElement.dataset.id = item.id;
        itemElement.style.left = `${item.x}%`;
        itemElement.style.top = `${item.y}%`;
        itemElement.tabIndex = 0;
        itemElement.setAttribute('role', 'group');
        itemElement.setAttribute('aria-label', `Hiasan: ${item.content}`);
        item.rotation = Number.isFinite(Number(item.rotation)) ? Number(item.rotation) : 0;

        if (item.type === 'emoji') {
            itemElement.style.fontSize = `${item.size || 30}px`;
        } else {
            itemElement.style.fontSize = `${item.size || 18}px`;
            if (item.color) {
                itemElement.style.color = item.color;
            }
        }

        const contentSpan = document.createElement('span');
        contentSpan.className = 'strip-item-content';
        contentSpan.textContent = item.content;
        contentSpan.style.setProperty('--item-rotation', `${item.rotation}deg`);

        const tools = document.createElement('div');
        tools.className = 'strip-item-tools';
        tools.setAttribute('aria-label', 'Atur ukuran dan rotasi hiasan');

        [
            { action: 'smaller', label: 'Perkecil', text: '−' },
            { action: 'larger', label: 'Perbesar', text: '+' },
            { action: 'rotate-left', label: 'Putar ke kiri', text: '↶' },
            { action: 'rotate-right', label: 'Putar ke kanan', text: '↻' },
        ].forEach(({ action, label, text }) => {
            const button = document.createElement('button');
            button.className = 'strip-item-tool';
            button.type = 'button';
            button.dataset.itemAction = action;
            button.setAttribute('aria-label', label);
            button.title = label;
            button.textContent = text;
            button.addEventListener('click', (event) => {
                event.stopPropagation();

                if (action === 'smaller' || action === 'larger') {
                    const sizeChange = item.type === 'emoji' ? 4 : 2;
                    const currentSize = Number(item.size) || (item.type === 'emoji' ? 30 : 18);
                    item.size = Math.min(72, Math.max(12, currentSize + (action === 'larger' ? sizeChange : -sizeChange)));
                    itemElement.style.fontSize = `${item.size}px`;
                } else {
                    const direction = action === 'rotate-right' ? 15 : -15;
                    item.rotation = (item.rotation + direction + 360) % 360;
                    contentSpan.style.setProperty('--item-rotation', `${item.rotation}deg`);
                }

                saveStripCustomization(customization);
            });
            tools.appendChild(button);
        });

        const removeButton = document.createElement('button');
        removeButton.className = 'strip-item-remove';
        removeButton.type = 'button';
        removeButton.setAttribute('aria-label', 'Hapus');
        removeButton.textContent = '✕';

        removeButton.addEventListener('click', (event) => {
            event.stopPropagation();
            removeItem(item.id);
        });

        // Pointer drag interaction (works for touch and mouse)
        itemElement.addEventListener('pointerdown', (event) => {
            if (event.target.closest('button')) {
                return;
            }

            event.preventDefault();
            stripOverlay.querySelectorAll('.strip-item.is-selected').forEach((selectedItem) => {
                selectedItem.classList.remove('is-selected');
            });
            itemElement.classList.add('is-selected');
            itemElement.classList.add('is-dragging');

            function onPointerMove(moveEvent) {
                const rect = stripOverlay.getBoundingClientRect();
                if (rect.width === 0 || rect.height === 0) {
                    return;
                }

                const newX = Math.min(95, Math.max(5, ((moveEvent.clientX - rect.left) / rect.width) * 100));
                const newY = Math.min(96, Math.max(4, ((moveEvent.clientY - rect.top) / rect.height) * 100));

                item.x = Math.round(newX * 10) / 10;
                item.y = Math.round(newY * 10) / 10;

                itemElement.style.left = `${item.x}%`;
                itemElement.style.top = `${item.y}%`;
            }

            function onPointerUp() {
                itemElement.classList.remove('is-dragging');
                window.removeEventListener('pointermove', onPointerMove);
                window.removeEventListener('pointerup', onPointerUp);
                saveStripCustomization(customization);
            }

            window.addEventListener('pointermove', onPointerMove);
            window.addEventListener('pointerup', onPointerUp);
        });

        itemElement.addEventListener('focusin', () => {
            stripOverlay.querySelectorAll('.strip-item.is-selected').forEach((selectedItem) => {
                selectedItem.classList.remove('is-selected');
            });
            itemElement.classList.add('is-selected');
        });

        itemElement.append(contentSpan, tools, removeButton);
        stripOverlay.appendChild(itemElement);
    }

    function removeItem(itemId) {
        customization.items = customization.items.filter((item) => item.id !== itemId);
        const element = stripOverlay.querySelector(`[data-id="${itemId}"]`);
        if (element) {
            element.remove();
        }
        saveStripCustomization(customization);
    }

    function addItem(itemData) {
        const item = {
            id: generateId(),
            type: itemData.type,
            content: itemData.content,
            x: itemData.x ?? 50,
            y: itemData.y ?? 85,
            size: itemData.size,
            color: itemData.color,
            rotation: itemData.rotation ?? 0,
        };

        if (!Array.isArray(customization.items)) {
            customization.items = [];
        }

        customization.items.push(item);
        mountOverlayItem(item);
        saveStripCustomization(customization);
    }

    function renderAllOverlayItems() {
        stripOverlay.replaceChildren();
        if (Array.isArray(customization.items)) {
            customization.items.forEach((item) => mountOverlayItem(item));
        }
    }

    function setupThemePicker() {
        themePicker.replaceChildren();

        Object.values(STRIP_THEMES).forEach((theme) => {
            const button = document.createElement('button');
            button.className = 'theme-chip';
            button.type = 'button';
            button.dataset.themeKey = theme.id;
            button.setAttribute('aria-label', theme.name);
            button.setAttribute('aria-pressed', String((customization.theme || 'cream') === theme.id));

            const isSelected = (customization.theme || 'cream') === theme.id;
            if (isSelected) {
                button.classList.add('is-active');
            }

            const previewStrip = document.createElement('span');
            previewStrip.className = 'theme-preview-strip';
            previewStrip.style.backgroundColor = theme.bg;
            previewStrip.style.borderColor = theme.border;
            previewStrip.setAttribute('aria-hidden', 'true');

            const samplePhotos = Array.from(
                { length: 3 },
                (_, index) => photos[index % photos.length],
            );
            samplePhotos.forEach((photo) => {
                const photoImage = document.createElement('img');
                photoImage.src = photo;
                photoImage.alt = '';
                photoImage.draggable = false;
                previewStrip.appendChild(photoImage);
            });

            const previewFooter = document.createElement('span');
            previewFooter.className = 'theme-preview-footer';
            previewFooter.style.color = theme.accentColor;
            previewFooter.textContent = theme.branding;
            previewStrip.appendChild(previewFooter);

            const themeName = document.createElement('span');
            themeName.className = 'theme-chip-name';
            themeName.textContent = theme.name;

            button.append(previewStrip, themeName);

            button.addEventListener('click', async () => {
                themePicker.querySelectorAll('.theme-chip').forEach((chip) => {
                    chip.classList.remove('is-active');
                    chip.setAttribute('aria-pressed', 'false');
                });
                button.classList.add('is-active');
                button.setAttribute('aria-pressed', 'true');
                customization.theme = theme.id;
                saveStripCustomization(customization);
                await renderStrip();
            });

            themePicker.appendChild(button);
        });
    }

    function setupEmojiPalette() {
        emojiPalette.replaceChildren();

        POPULAR_EMOJIS.forEach((emoji) => {
            const button = document.createElement('button');
            button.className = 'emoji-chip';
            button.type = 'button';
            button.textContent = emoji;
            button.draggable = true;
            button.dataset.emoji = emoji;

            // Click to add at bottom or center area
            button.addEventListener('click', () => {
                const randomOffset = (Math.random() - 0.5) * 16;
                addItem({
                    type: 'emoji',
                    content: emoji,
                    x: Math.round(50 + randomOffset),
                    y: Math.round(82 + randomOffset / 2),
                    size: 32,
                });
            });

            // Dragstart to allow dragging into strip
            button.addEventListener('dragstart', (event) => {
                event.dataTransfer.setData('text/plain', emoji);
                event.dataTransfer.effectAllowed = 'copy';
            });

            emojiPalette.appendChild(button);
        });
    }

    function setupDropZone() {
        stripStage.addEventListener('dragover', (event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = 'copy';
        });

        stripStage.addEventListener('drop', (event) => {
            event.preventDefault();
            const emoji = event.dataTransfer.getData('text/plain');
            if (!emoji) {
                return;
            }

            const rect = stripOverlay.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) {
                return;
            }

            const x = Math.min(94, Math.max(6, ((event.clientX - rect.left) / rect.width) * 100));
            const y = Math.min(95, Math.max(5, ((event.clientY - rect.top) / rect.height) * 100));

            addItem({
                type: 'emoji',
                content: emoji,
                x: Math.round(x * 10) / 10,
                y: Math.round(y * 10) / 10,
                size: 32,
            });
        });
    }

    function setupTextAdder() {
        function addText() {
            const text = textInput.value.trim();
            if (!text) {
                return;
            }

            const currentTheme = STRIP_THEMES[customization.theme || 'cream'] || STRIP_THEMES.cream;
            addItem({
                type: 'text',
                content: text,
                x: 50,
                y: 86,
                size: 20,
                color: currentTheme.textColor,
            });

            textInput.value = '';
        }

        addTextButton.addEventListener('click', addText);

        textInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                addText();
            }
        });
    }

    function setupClearButton() {
        clearItemsButton.addEventListener('click', () => {
            if (customization.items.length === 0) {
                return;
            }

            customization.items = [];
            saveStripCustomization(customization);
            stripOverlay.replaceChildren();
        });
    }

    async function renderStrip() {
        try {
            // Render base strip with chosen theme (items are rendered via interactive overlay in preview)
            const strip = await renderPhotostrip(photos, {
                theme: customization.theme || 'cream',
                items: [],
            });

            stripBaseImage.src = strip;
            renderAllOverlayItems();

            stripPreview.hidden = false;
            separatePreview.hidden = true;
            if (stripCustomizer) {
                stripCustomizer.hidden = false;
            }

            resultTitle.textContent = 'Photostrip kamu';
            resultNote.textContent = 'Photostrip dengan hiasan dan tema akan dikirim sebagai lampiran email.';
            checkoutLink.href = checkoutUrl;
            checkoutLink.hidden = false;
        } catch (error) {
            showError(error.message);
        }
    }

    function renderSeparatePhotos() {
        separatePreview.replaceChildren();

        photos.forEach((photo, index) => {
            const card = document.createElement('article');
            card.className = 'separate-photo-card';

            const image = document.createElement('img');
            image.src = photo;
            image.alt = `Foto ${index + 1}`;

            const label = document.createElement('span');
            label.className = 'separate-photo-label';
            label.textContent = `Foto ${index + 1}`;

            card.append(image, label);
            separatePreview.append(card);
        });

        stripPreview.hidden = true;
        separatePreview.hidden = false;
        if (stripCustomizer) {
            stripCustomizer.hidden = true;
        }

        resultTitle.textContent = 'Foto satu per satu';
        resultNote.textContent = 'Foto-foto akan dikirim sebagai lampiran email.';
        checkoutLink.href = checkoutUrl;
        checkoutLink.hidden = false;
    }

    function selectLayout(selectedLayout) {
        layoutOptions.forEach((button) => {
            const isSelected = button.dataset.layoutOption === selectedLayout;
            button.classList.toggle('is-selected', isSelected);
            button.setAttribute('aria-pressed', String(isSelected));
        });

        layoutError.hidden = true;

        try {
            saveLayout(selectedLayout);
        } catch (error) {
            showError(error.message);
            return;
        }

        if (selectedLayout === 'strip') {
            renderStrip();
            return;
        }

        renderSeparatePhotos();
    }

    layoutOptions.forEach((button) => {
        button.addEventListener('click', () => selectLayout(button.dataset.layoutOption));
    });

    try {
        photos = readPhotos();

        if (photos.length === 0) {
            throw new Error('Belum ada foto untuk disusun. Ambil minimal satu foto di studio terlebih dahulu.');
        }

        photoCount.textContent = `${photos.length} foto`;

        setupThemePicker();
        setupEmojiPalette();
        setupDropZone();
        setupTextAdder();
        setupClearButton();

        selectLayout(readLayout());
    } catch (error) {
        photoCount.textContent = '0 foto';
        showError(error.message);
        stripPreview.hidden = true;
        if (stripCustomizer) {
            stripCustomizer.hidden = true;
        }
        layoutOptions.forEach((button) => {
            button.disabled = true;
        });

        const backLink = page.querySelector('.back-button');
        backLink.href = captureUrl;
    }
}
