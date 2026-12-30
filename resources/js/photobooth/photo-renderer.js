const FILTERS = {
    natural: 'none',
    warm: 'sepia(.24) saturate(1.13) contrast(1.03)',
    mono: 'grayscale(1) contrast(1.08)',
    vintage: 'sepia(.42) saturate(.82) contrast(.93)',
    cool: 'saturate(.88) hue-rotate(10deg) brightness(1.04)',
    rose: 'sepia(.18) saturate(1.25) hue-rotate(320deg) brightness(1.02)',
    fade: 'saturate(.72) contrast(.86) brightness(1.08)',
    pop: 'saturate(1.35) contrast(1.08)',
    golden: 'sepia(.28) saturate(1.22) contrast(1.02)',
};

function drawCover(context, source, x, y, width, height, filter, mirrored = false) {
    const sourceWidth = source.videoWidth || source.width;
    const sourceHeight = source.videoHeight || source.height;
    const sourceRatio = sourceWidth / sourceHeight;
    const targetRatio = width / height;
    let cropX = 0;
    let cropY = 0;
    let cropWidth = sourceWidth;
    let cropHeight = sourceHeight;

    if (sourceRatio > targetRatio) {
        cropWidth = sourceHeight * targetRatio;
        cropX = (sourceWidth - cropWidth) / 2;
    } else {
        cropHeight = sourceWidth / targetRatio;
        cropY = (sourceHeight - cropHeight) / 2;
    }

    context.save();
    context.filter = FILTERS[filter];
    if (mirrored) {
        context.translate(x + width, y);
        context.scale(-1, 1);
        context.drawImage(source, cropX, cropY, cropWidth, cropHeight, 0, 0, width, height);
    } else {
        context.drawImage(source, cropX, cropY, cropWidth, cropHeight, x, y, width, height);
    }
    context.restore();
}

export function renderPhoto(source, frame, filter, mirrored = false) {
    const output = document.createElement('canvas');
    output.width = 1200;
    output.height = 900;

    const context = output.getContext('2d');

    if (!context) {
        throw new Error('Browser tidak dapat memproses foto.');
    }

    if (frame === 'polaroid') {
        context.fillStyle = '#fff8e9';
        context.fillRect(0, 0, output.width, output.height);
        drawCover(context, source, 42, 34, 1116, 735, filter, mirrored);
        context.fillStyle = '#817866';
        context.textAlign = 'center';
        context.font = '600 19px sans-serif';
        context.fillText('MOMEN KECIL, CERITA BESAR  ·  RUANG KILAT', 600, 835);
    } else if (frame === 'berry') {
        context.fillStyle = '#f7c5ce';
        context.fillRect(0, 0, output.width, output.height);
        drawCover(context, source, 35, 35, 1130, 830, filter, mirrored);
        context.strokeStyle = '#fff7ef';
        context.lineWidth = 5;
        context.strokeRect(45, 45, 1110, 810);
        context.fillStyle = '#fff7ef';
        context.textAlign = 'center';
        context.font = '600 25px sans-serif';
        context.fillText('♥', 600, 890);
    } else if (frame === 'midnight') {
        context.fillStyle = '#242b28';
        context.fillRect(0, 0, output.width, output.height);
        drawCover(context, source, 35, 35, 1130, 830, filter, mirrored);
        context.strokeStyle = '#e7d3a6';
        context.lineWidth = 2;
        context.strokeRect(45, 45, 1110, 810);
        context.fillStyle = '#e7d3a6';
        context.textAlign = 'center';
        context.font = '600 17px sans-serif';
        context.fillText('R U A N G   K I L A T', 600, 891);
    } else if (frame === 'film') {
        context.fillStyle = '#f2dfb6';
        context.fillRect(0, 0, output.width, output.height);
        drawCover(context, source, 35, 35, 1130, 790, filter, mirrored);
        context.strokeStyle = '#fff8e9';
        context.lineWidth = 8;
        context.strokeRect(45, 45, 1110, 770);
        context.fillStyle = '#755c3f';
        context.textAlign = 'center';
        context.font = '600 22px sans-serif';
        context.fillText('LITTLE MOMENTS · 01', 600, 870);
    } else if (frame === 'mint') {
        context.fillStyle = '#dcebe1';
        context.fillRect(0, 0, output.width, output.height);
        drawCover(context, source, 50, 50, 1100, 800, filter, mirrored);
        context.strokeStyle = '#f8fff8';
        context.lineWidth = 12;
        context.strokeRect(32, 32, 1136, 836);
        context.fillStyle = '#426b55';
        context.textAlign = 'center';
        context.font = '600 18px sans-serif';
        context.fillText('GROWING TOGETHER', 600, 882);
    } else if (frame === 'neon') {
        context.fillStyle = '#211b32';
        context.fillRect(0, 0, output.width, output.height);
        drawCover(context, source, 45, 45, 1110, 800, filter, mirrored);
        context.strokeStyle = '#ff78b7';
        context.lineWidth = 8;
        context.strokeRect(35, 35, 1130, 820);
        context.fillStyle = '#ffcae1';
        context.textAlign = 'center';
        context.font = '600 20px sans-serif';
        context.fillText('GOOD VIBES ONLY', 600, 882);
    } else {
        drawCover(context, source, 0, 0, output.width, output.height, filter, mirrored);
    }

    return output.toDataURL('image/jpeg', 0.9);
}

export const STRIP_THEMES = {
    cream: {
        id: 'cream',
        name: 'Cream Classic',
        bg: '#fff8e9',
        border: '#e8dfc8',
        textColor: '#6d6252',
        accentColor: '#817866',
        branding: 'MOMEN KECIL, CERITA BESAR  ·  RUANG KILAT',
        font: 'serif',
    },
    midnight: {
        id: 'midnight',
        name: 'Midnight Dark',
        bg: '#18181b',
        border: '#2e3035',
        textColor: '#f4f4f5',
        accentColor: '#e4e4e7',
        branding: 'R U A N G   K I L A T',
        font: 'sans-serif',
    },
    white: {
        id: 'white',
        name: 'Clean White',
        bg: '#ffffff',
        border: '#e2e8f0',
        textColor: '#334155',
        accentColor: '#64748b',
        branding: 'RUANG KILAT PHOTOBOOTH',
        font: 'sans-serif',
    },
    berry: {
        id: 'berry',
        name: 'Berry Pink',
        bg: '#fce7f3',
        border: '#fbcfe8',
        textColor: '#831843',
        accentColor: '#9d174d',
        branding: '♥ RUANG KILAT ♥',
        font: 'sans-serif',
    },
    matcha: {
        id: 'matcha',
        name: 'Sage Matcha',
        bg: '#e8efe6',
        border: '#d4ded1',
        textColor: '#2d4a3e',
        accentColor: '#406353',
        branding: 'RUANG KILAT · GREEN MEMORIES',
        font: 'sans-serif',
    },
    sky: {
        id: 'sky',
        name: 'Sky Blue',
        bg: '#e0f2fe',
        border: '#bae6fd',
        textColor: '#0369a1',
        accentColor: '#0284c7',
        branding: 'SKYLINE · RUANG KILAT',
        font: 'sans-serif',
    },
    lilac: {
        id: 'lilac',
        name: 'Soft Lilac',
        bg: '#f3e8ff',
        border: '#e9d5ff',
        textColor: '#6b21a8',
        accentColor: '#7e22ce',
        branding: 'SWEET MOMENTS · RUANG KILAT',
        font: 'sans-serif',
    },
    butter: {
        id: 'butter',
        name: 'Butter Yellow',
        bg: '#fef9c3',
        border: '#fef08a',
        textColor: '#713f12',
        accentColor: '#854d0e',
        branding: 'SUNSHINE · RUANG KILAT',
        font: 'sans-serif',
    },
    coral: {
        id: 'coral',
        name: 'Coral Crush',
        bg: '#ffe1d6',
        border: '#ffb9a2',
        textColor: '#843d35',
        accentColor: '#b94f45',
        branding: 'GOOD DAYS · RUANG KILAT',
        font: 'sans-serif',
    },
    ocean: {
        id: 'ocean',
        name: 'Ocean Blue',
        bg: '#d9f0ef',
        border: '#a7ddda',
        textColor: '#164e63',
        accentColor: '#0e7490',
        branding: 'SEA YOU SOON · RUANG KILAT',
        font: 'sans-serif',
    },
    grape: {
        id: 'grape',
        name: 'Grape Soda',
        bg: '#eee4ff',
        border: '#d5baff',
        textColor: '#53258a',
        accentColor: '#7438b5',
        branding: 'SWEET MEMORIES · RUANG KILAT',
        font: 'sans-serif',
    },
};

function loadImage(source) {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.addEventListener('load', () => resolve(image), { once: true });
        image.addEventListener('error', () => reject(new Error('Salah satu foto tidak dapat dibuka. Ambil foto kembali.')), { once: true });
        image.src = source;
    });
}

export async function renderPhotostrip(photos, customization = {}) {
    const images = await Promise.all(photos.map(loadImage));
    const photoWidth = 820;
    const photoHeight = 615;
    const padding = 40;
    const gap = 18;
    const footerHeight = 80;
    const output = document.createElement('canvas');
    output.width = photoWidth + padding * 2;
    output.height = padding * 2 + photoHeight * images.length + gap * (images.length - 1) + footerHeight;

    const context = output.getContext('2d');

    if (!context) {
        throw new Error('Browser tidak dapat menyusun photostrip.');
    }

    const themeKey = customization.theme || 'cream';
    const theme = STRIP_THEMES[themeKey] || STRIP_THEMES.cream;

    context.fillStyle = theme.bg;
    context.fillRect(0, 0, output.width, output.height);

    context.strokeStyle = theme.border;
    context.lineWidth = 3;
    context.strokeRect(12, 12, output.width - 24, output.height - 24);

    images.forEach((image, index) => {
        const photoY = padding + index * (photoHeight + gap);
        context.drawImage(image, padding, photoY, photoWidth, photoHeight);
    });

    context.fillStyle = theme.textColor;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '600 20px ' + (theme.font === 'serif' ? 'Georgia, "Times New Roman", serif' : 'sans-serif');
    const footerY = output.height - padding - (footerHeight / 2) + 10;
    context.fillText(theme.branding, output.width / 2, footerY);

    const items = Array.isArray(customization.items) ? customization.items : [];
    items.forEach((item) => {
        if (!item || typeof item.content !== 'string' || item.content.trim() === '') {
            return;
        }

        const x = (item.x / 100) * output.width;
        const y = (item.y / 100) * output.height;
        const baseSize = Number(item.size) || (item.type === 'emoji' ? 32 : 22);
        const scaledSize = Math.round(baseSize * (output.width / 300));

        context.save();
        context.translate(x, y);
        context.rotate((Number(item.rotation) || 0) * Math.PI / 180);

        context.textAlign = 'center';
        context.textBaseline = 'middle';

        if (item.type === 'emoji') {
            context.font = `${scaledSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
            context.fillText(item.content, 0, 0);
        } else {
            context.fillStyle = item.color || theme.textColor || '#222222';
            context.font = `bold ${scaledSize}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
            context.shadowColor = 'rgba(0, 0, 0, 0.35)';
            context.shadowBlur = 4;
            context.fillText(item.content, 0, 0);
        }

        context.restore();
    });

    return output.toDataURL('image/jpeg', 0.92);
}
