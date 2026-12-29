// Vercel Serverless Function: Baca Pengaturan Form PO dari Google Spreadsheet (Tab "FormConfig")
const RESI_SHEET_ID = process.env.RESI_SHEET_ID || '1LA-ecDAWg2-jOnnK7w1rQqLzRHXhvuHEPyy8ZfwKjDM';

// Set FORM_CONFIG_GID if FormConfig is in a different spreadsheet tab.
const FORM_CONFIG_GID = process.env.FORM_CONFIG_GID || '1905786830';

// Local product photos are served with the PO page.
const ADDITIONAL_PRODUCTS = [
    { label: 'Pashmina Bambi', price: '50000', dp: '28000', image: 'assets/po/optimized/syall.webp', match: /syall|pashmina\s*bambi/i },
    { label: 'Fluffy Bag Bambi', price: '140000', dp: '110000', image: 'assets/po/optimized/minibambibag.webp', match: /mini\s*bambi\s*bag|fluffy\s*bag\s*bambi/i },
    { label: 'Beanie Bambi', price: '95000', dp: '72000', image: 'assets/po/optimized/kuplukbambi.webp', match: /kupluk\s*bambi|beanie\s*bambi/i },
    { label: 'Case Bambi + Griptok', price: '66000', dp: '56000', image: 'assets/po/optimized/casingbambibag.webp', match: /cas(?:e|ing).*(?:hp|phone)|case\s*bambi\s*\+\s*griptok/i, phoneModel: true }
];

const LOKETTE_PRODUCTS = [
    {
        "label": "Fluffy Shoes",
        "price": "135000",
        "dp": "110000",
        "image": "assets/po/optimized/lokette-new/fluffy-shoes-coklat.webp",
        "variants": [
            {
                "name": "Brown",
                "image": "assets/po/optimized/lokette-new/fluffy-shoes-coklat.webp"
            },
            {
                "name": "Black",
                "image": "assets/po/optimized/lokette-new/fluffy-shoes-hitam.webp"
            },
            {
                "name": "Coffee Pink",
                "image": "assets/po/optimized/lokette-new/fluffy-shoes-coffee-pink.webp"
            }
        ],
        "sizes": [
            "37-38",
            "39-40",
            "41-42"
        ],
        "priceRequired": true
    },
    {
        "label": "Lace Vintage Bag",
        "price": "105000",
        "dp": "83000",
        "image": "assets/po/optimized/lokette-new/lace-vintage-bag.webp",
        "variants": [],
        "sizes": [],
        "priceRequired": true
    },
    {
        "label": "DiSiNiKe Bag",
        "price": "140000",
        "dp": "117000",
        "image": "assets/po/optimized/lokette-new/disinike-bag-coklat.webp",
        "variants": [
            {
                "name": "Brown",
                "image": "assets/po/optimized/lokette-new/disinike-bag-coklat.webp"
            },
            {
                "name": "Black",
                "image": "assets/po/optimized/lokette-new/disinike-bag-hitam.webp"
            }
        ],
        "sizes": [],
        "priceRequired": true
    },
    {
        "label": "Makeup Pouch Mirror",
        "price": "75000",
        "dp": "53000",
        "image": "assets/po/optimized/lokette-new/makeup-pouch-mirror-ungu.webp",
        "variants": [
            {
                "name": "Purple",
                "image": "assets/po/optimized/lokette-new/makeup-pouch-mirror-ungu.webp"
            },
            {
                "name": "Pink",
                "image": "assets/po/optimized/lokette-new/makeup-pouch-mirror-pink.webp"
            },
            {
                "name": "Navy",
                "image": "assets/po/optimized/lokette-new/makeup-pouch-mirror-navy.webp"
            },
            {
                "name": "Green",
                "image": "assets/po/optimized/lokette-new/makeup-pouch-mirror-hijau.webp"
            },
            {
                "name": "Bluish White",
                "image": "assets/po/optimized/lokette-new/makeup-pouch-mirror-putih-kebiruan.webp"
            },
            {
                "name": "Grey",
                "image": "assets/po/optimized/lokette-new/makeup-pouch-mirror-grey.webp"
            },
            {
                "name": "Cream",
                "image": "assets/po/optimized/lokette-new/makeup-pouch-mirror-cream.webp"
            },
            {
                "name": "Polka Dot",
                "image": "assets/po/optimized/lokette-new/makeup-pouch-mirror-polkadot.webp"
            }
        ],
        "sizes": [],
        "priceRequired": true
    },
    {
        "label": "Polka Pixel Long Sleeve",
        "price": "85000",
        "dp": "60000",
        "image": "assets/po/optimized/lokette-new/polka-pixel-long-sleeve.webp",
        "variants": [],
        "sizes": [],
        "priceRequired": true
    },
    {
        "label": "Plush House Bag",
        "price": "50000",
        "dp": "28000",
        "image": "assets/po/optimized/lokette-new/plush-house-bag.webp",
        "variants": [],
        "sizes": [],
        "priceRequired": true
    },
    {
        "label": "Lace Polka T-Shirt",
        "price": "70000",
        "dp": "46000",
        "image": "assets/po/optimized/lokette-new/lace-polka-t-shirt.webp",
        "variants": [],
        "sizes": [
            "S",
            "M",
            "L",
            "XL"
        ],
        "priceRequired": true
    },
    {
        "label": "Lily Shoulder Bag",
        "price": "65000",
        "dp": "45000",
        "image": "assets/po/optimized/lokette-new/lily-shoulder-bag-hijau-danau.webp",
        "variants": [
            {
                "name": "Lake Green",
                "image": "assets/po/optimized/lokette-new/lily-shoulder-bag-hijau-danau.webp"
            },
            {
                "name": "Putih",
                "image": "assets/po/optimized/lokette-new/lily-shoulder-bag-putih.webp"
            },
            {
                "name": "Blue",
                "image": "assets/po/optimized/lokette-new/lily-shoulder-bag-biru.webp"
            },
            {
                "name": "Pink",
                "image": "assets/po/optimized/lokette-new/lily-shoulder-bag-pink.webp"
            },
            {
                "name": "Purple",
                "image": "assets/po/optimized/lokette-new/lily-shoulder-bag-ungu.webp"
            }
        ],
        "sizes": [],
        "priceRequired": true
    },
    {
        "label": "Flare Jeans Vintage",
        "price": "137000",
        "dp": "112000",
        "image": "assets/po/optimized/lokette-new/flare-jeans-vintage.webp",
        "variants": [],
        "sizes": [
            "140 (panjang celana ±85 cm)",
            "150 (panjang celana ±90 cm)",
            "160 (panjang celana ±95 cm)",
            "170 (panjang celana ±98 cm)"
        ],
        "priceRequired": true
    }
];

function fallbackWithProducts() {
    const fields = DEFAULT_FORM_CONFIG.fields.flatMap(field => {
        if (field.label === 'Pilih Produk') return field.options.map(label => ({
            label, type: 'qty', options: [], dp: '', image: '', required: false, priceRequired: true
        }));
        if (field.label === 'Jumlah (Qty)') return [];
        return [field];
    });
    return withAdditionalProducts({ ...DEFAULT_FORM_CONFIG, fields });
}

function withAdditionalProducts(config) {
    const fields = [...(config.fields || [])];
    const additions = [];
    for (const product of [...ADDITIONAL_PRODUCTS, ...LOKETTE_PRODUCTS]) {
        const existing = fields.findIndex(field => field.type === 'qty' && (product.match
            ? product.match.test(field.label) : field.label.toLowerCase() === product.label.toLowerCase()));
        if (existing >= 0) {
            if (ADDITIONAL_PRODUCTS.includes(product)) fields[existing] = {
                ...fields[existing], label: product.label, image: fields[existing].image || product.image
            };
            if (product.phoneModel) fields[existing] = { ...fields[existing], phoneModel: true };
            if (product.priceRequired) fields[existing] = { ...fields[existing], image: product.image,
                options: [product.price], dp: product.dp, variants: product.variants, sizes: product.sizes, priceRequired: true };
            continue;
        }
        additions.push({
            label: product.label, type: 'qty', options: product.price ? [product.price] : [], dp: product.dp || '',
            image: product.image, required: false, note: '', phoneModel: Boolean(product.phoneModel),
            variants: product.variants || [], sizes: product.sizes || [], priceRequired: Boolean(product.priceRequired)
        });
    }
    const paymentIndex = fields.findIndex(field => /status pembayaran|pembayaran via|bukti transfer/i.test(field.label));
    fields.splice(paymentIndex < 0 ? fields.length : paymentIndex, 0, ...additions);
    return { ...config, fields };
}

const DEFAULT_FORM_CONFIG = {
    enabled: true,
    title: 'FORM PRE-ORDER LOKETTE',
    subtitle: 'GO Dom Batam • Shipping Sea Cargo • Rate Rp 2.800',
    closePo: 'Open Pre-Order',
    paymentInfo: 'BCA: 3802049291 • Seabank: 901426046328 • Spay: 083849387128 (a.n. Annissa)',
    waAdmin: '6289505626897',
    qrisUrl: '',
    fields: [
        { label: 'Nama', type: 'text', options: [], required: true, note: 'Masukkan nama lengkap kamu', image: '' },
        { label: '@ Username Twitter', type: 'text', options: [], required: true, note: 'Contoh: @lokette_go', image: '' },
        { label: 'No. HP', type: 'tel', options: [], required: true, note: 'Untuk info pelunasan & link CO, harap double check', image: '' },
        { label: 'Pilih Produk', type: 'select', options: ['Tas 2 in 1', 'Bambi Bag', 'Bambi Keychain', 'Case Phone'], required: true, note: 'Pilih produk yang ingin di-order', image: '' },
        { label: 'Jumlah (Qty)', type: 'text', options: [], required: true, note: 'Tuliskan jumlah pesanan (contoh: 1)', image: '' },
        { label: 'Status Pembayaran', type: 'radio', options: ['Lunas', 'DP', 'Cicil DP'], required: true, note: 'Pilih jenis pembayaran yang dilakukan', image: '' },
        { label: 'Pembayaran Via', type: 'radio', options: ['BCA', 'SEABANK', 'SHOPEEPAY', 'QRIS'], required: true, note: 'Harap bayar sesuai harga produk (DP / Fullpay)', image: '' },
        { label: 'Bukti Transfer', type: 'file', options: [], required: true, note: 'Mohon tidak dicrop (Maks. 10 MB)', image: '' }
    ]
};

function normalizeImageUrl(rawUrl) {
    const url = (rawUrl || '').trim();
    if (!url) return '';
    const driveMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
                       url.match(/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/) ||
                       url.match(/drive\.google\.com\/uc\?.*id=([a-zA-Z0-9_-]+)/);
    if (driveMatch && driveMatch[1]) {
        return `https://lh3.googleusercontent.com/d/${driveMatch[1]}`;
    }
    return url;
}

// CSV exports preserve mixed numeric and text values in the same column.
function parseCsvRows(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    const input = text.replace(/^\uFEFF/, '');
    for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === '"') {
            if (quoted && input[i + 1] === '"') {
                cell += '"';
                i++;
            } else {
                quoted = !quoted;
            }
        } else if (ch === ',' && !quoted) {
            row.push(cell.trim());
            cell = '';
        } else if ((ch === '\n' || ch === '\r') && !quoted) {
            row.push(cell.trim());
            if (row.some(Boolean)) rows.push(row);
            row = [];
            cell = '';
            if (ch === '\r' && input[i + 1] === '\n') i++;
        } else {
            cell += ch;
        }
    }
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    return rows;
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=30');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    try {
        const url = `https://docs.google.com/spreadsheets/d/${RESI_SHEET_ID}/export?format=csv&gid=${FORM_CONFIG_GID}&_t=${Date.now()}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: controller.signal });
        clearTimeout(timeout);

        if (!resp.ok) {
            return res.status(200).json({ status: 200, source: 'fallback', config: fallbackWithProducts() });
        }

        const text = await resp.text();
        if (!text || text.trim().startsWith('<')) {
            return res.status(200).json({ status: 200, source: 'fallback', config: fallbackWithProducts() });
        }

        const rows = parseCsvRows(text);
        const config = { ...DEFAULT_FORM_CONFIG, fields: [] };
        let fieldHeaderIdx = -1;

        for (let i = 0; i < rows.length; i++) {
            const cols = rows[i];
            const col0 = (cols[0] || '').trim().toLowerCase();
            const col1 = (cols[1] || '').trim();

            if (col0 === 'label pertanyaan' || (col0.includes('label') && (cols[1] || '').toLowerCase().includes('tipe'))) {
                fieldHeaderIdx = i;
                break;
            }

            if (col0.includes('aktifkan form')) {
                const v = col1.toUpperCase();
                config.enabled = !(v === 'OFF' || v === 'TIDAK' || v === 'NO' || v === 'FALSE' || v === '0');
            } else if (col0.includes('judul form')) {
                if (col1) config.title = col1;
            } else if (col0.includes('subjudul')) {
                if (col1) config.subtitle = col1;
            } else if (col0.includes('close po')) {
                if (col1) config.closePo = col1;
            } else if (col0.includes('info rekening')) {
                if (col1) config.paymentInfo = col1;
            } else if (col0.includes('no wa') || col0.includes('whatsapp')) {
                if (col1) config.waAdmin = col1.replace(/[^0-9]/g, '');
            } else if (col0.includes('qris')) {
                if (col1) config.qrisUrl = normalizeImageUrl(col1);
            }
        }

        if (fieldHeaderIdx !== -1) {
            for (let i = fieldHeaderIdx + 1; i < rows.length; i++) {
                const cols = rows[i];
                const label = (cols[0] || '').trim();
                if (!label) continue;
                const rawType = (cols[1] || 'text').trim().toLowerCase();
                const type = ['text', 'tel', 'number', 'textarea', 'select', 'radio', 'file', 'qty'].includes(rawType) ? rawType : 'text';
                const options = (cols[2] || '').split(',').map(o => {
                    const trimmed = o.trim();
                    return trimmed.toUpperCase() === 'FULL DP' ? 'DP' : trimmed;
                }).filter(Boolean);
                const reqVal = (cols[3] || 'YA').trim().toUpperCase();
                const required = !(reqVal === 'TIDAK' || reqVal === 'NO' || reqVal === 'OPSIONAL' || reqVal === 'FALSE');
                const note = (cols[4] || '').trim();
                const image = normalizeImageUrl(cols[5] || '');
                const dp = (cols[6] || '').trim();
                config.fields.push({ label, type, options, required, note, image, dp });
            }
        }

        if (config.fields.length === 0) {
            config.fields = DEFAULT_FORM_CONFIG.fields;
        }

        return res.status(200).json({ status: 200, source: 'sheet', config: withAdditionalProducts(config) });
    } catch (_) {
        return res.status(200).json({ status: 200, source: 'fallback', config: fallbackWithProducts() });
    }
}
