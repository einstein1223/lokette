// Vercel Serverless Function: Baca Pengaturan Form PO dari Google Spreadsheet (Tab "FormConfig")
const RESI_SHEET_ID = process.env.RESI_SHEET_ID || '1LA-ecDAWg2-jOnnK7w1rQqLzRHXhvuHEPyy8ZfwKjDM';

// Set FORM_CONFIG_GID if FormConfig is in a different spreadsheet tab.
const FORM_CONFIG_GID = process.env.FORM_CONFIG_GID || '1905786830';

// Local product photos are served with the PO page.
const ADDITIONAL_PRODUCTS = [
    { label: 'Syall', price: '50000', dp: '28000', image: 'assets/po/syall.jpg', match: /syall/i },
    { label: 'Kupluk Bambi', price: '95000', dp: '72000', image: 'assets/po/kuplukbambi.jpg', match: /kupluk/i },
    { label: 'Mini Bambi Bag', price: '140000', dp: '110000', image: 'assets/po/minibambibag.jpg', match: /mini.*bambi.*bag/i },
    { label: 'Casing HP Bambi', price: '66000', dp: '56000', image: 'assets/po/casingbambibag.jpg', match: /cas(?:e|ing).*(?:hp|phone)/i, phoneModel: true }
];

function withAdditionalProducts(config) {
    const fields = [...(config.fields || [])];
    const additions = [];
    for (const product of ADDITIONAL_PRODUCTS) {
        const existing = fields.findIndex(field => field.type === 'qty' && product.match.test(field.label));
        if (existing >= 0) {
            if (product.phoneModel) fields[existing] = { ...fields[existing], phoneModel: true };
            continue;
        }
        additions.push({
            label: product.label, type: 'qty', options: [product.price], dp: product.dp,
            image: product.image, required: false, note: '', phoneModel: Boolean(product.phoneModel)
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
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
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
            return res.status(200).json({ status: 200, source: 'fallback', config: DEFAULT_FORM_CONFIG });
        }

        const text = await resp.text();
        if (!text || text.trim().startsWith('<')) {
            return res.status(200).json({ status: 200, source: 'fallback', config: DEFAULT_FORM_CONFIG });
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
        return res.status(200).json({ status: 200, source: 'fallback', config: DEFAULT_FORM_CONFIG });
    }
}
