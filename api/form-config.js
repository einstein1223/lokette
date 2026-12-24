// Vercel Serverless Function: Baca Pengaturan Form PO dari Google Spreadsheet (Tab "FormConfig")
const RESI_SHEET_ID = process.env.RESI_SHEET_ID || '1LA-ecDAWg2-jOnnK7w1rQqLzRHXhvuHEPyy8ZfwKjDM';

const DEFAULT_FORM_CONFIG = {
    enabled: true,
    title: 'FORM PRE-ORDER LOKETTE',
    subtitle: 'GO Dom Batam • Shipping Sea Cargo • Rate Rp 2.800',
    closePo: 'Open Pre-Order',
    paymentInfo: 'BCA: 3802049291 • Seabank: 901426046328 • Spay: 083849387128 (a.n. Annissa)',
    waAdmin: '6281374300817',
    fields: [
        { label: 'Nama', type: 'text', options: [], required: true, note: 'Masukkan nama lengkap kamu' },
        { label: '@ Username Twitter', type: 'text', options: [], required: true, note: 'Contoh: @lokette_go' },
        { label: 'No. HP', type: 'tel', options: [], required: true, note: 'Untuk info pelunasan & link CO, harap double check' },
        { label: 'Pilih Produk', type: 'select', options: ['Tas 2 in 1', 'Bambi Bag', 'Bambi Keychain', 'Case Phone'], required: true, note: 'Pilih produk yang ingin di-order' },
        { label: 'Jumlah (Qty)', type: 'text', options: [], required: true, note: 'Tuliskan jumlah pesanan (contoh: 1)' },
        { label: 'Pembayaran Via', type: 'radio', options: ['BCA', 'SEABANK', 'SHOPEEPAY', 'QRIS'], required: true, note: 'Harap bayar sesuai harga produk (DP / Fullpay)' },
        { label: 'Bukti Transfer', type: 'file', options: [], required: true, note: 'Mohon tidak dicrop (Maks. 10 MB)' }
    ]
};

function parseCsvLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += ch;
        }
    }
    result.push(current.trim());
    return result;
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    try {
        const url = `https://docs.google.com/spreadsheets/d/${RESI_SHEET_ID}/gviz/tq?tqx=out:csv&sheet=FormConfig&_t=${Date.now()}`;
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

        const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
        const config = { ...DEFAULT_FORM_CONFIG, fields: [] };
        let fieldHeaderIdx = -1;

        for (let i = 0; i < lines.length; i++) {
            const cols = parseCsvLine(lines[i]);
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
            }
        }

        if (fieldHeaderIdx !== -1) {
            for (let i = fieldHeaderIdx + 1; i < lines.length; i++) {
                const cols = parseCsvLine(lines[i]);
                const label = (cols[0] || '').trim();
                if (!label) continue;
                const rawType = (cols[1] || 'text').trim().toLowerCase();
                const type = ['text', 'tel', 'number', 'textarea', 'select', 'radio', 'file'].includes(rawType) ? rawType : 'text';
                const options = (cols[2] || '').split(',').map(o => o.trim()).filter(Boolean);
                const reqVal = (cols[3] || 'YA').trim().toUpperCase();
                const required = !(reqVal === 'TIDAK' || reqVal === 'NO' || reqVal === 'OPSIONAL' || reqVal === 'FALSE');
                const note = (cols[4] || '').trim();
                config.fields.push({ label, type, options, required, note });
            }
        }

        if (config.fields.length === 0) {
            config.fields = DEFAULT_FORM_CONFIG.fields;
        }

        return res.status(200).json({ status: 200, source: 'sheet', config });
    } catch (_) {
        return res.status(200).json({ status: 200, source: 'fallback', config: DEFAULT_FORM_CONFIG });
    }
}
