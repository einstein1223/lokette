// Vercel Serverless Function: Database Batch PO (Google Spreadsheet Tab "BatchPO" + Apps Script)
const RESI_SHEET_ID = process.env.RESI_SHEET_ID || '1LA-ecDAWg2-jOnnK7w1rQqLzRHXhvuHEPyy8ZfwKjDM';
const WEBHOOK_URL = process.env.GOOGLE_SHEET_WEBHOOK_URL || 'https://script.google.com/macros/s/AKfycbxiwQoP8KSzAho67OfFPhvRBDNTNIX7J5jhlj40a-YGM7rPPSMrYDvMnxUvRjRiyqrW/exec';
const VALID_PINS = ['admin123', 'lokette123', 'adminlokette', '123456'];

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

async function readBatchPoFromSheet() {
    try {
        const url = `https://docs.google.com/spreadsheets/d/${RESI_SHEET_ID}/gviz/tq?tqx=out:csv&headers=0&sheet=BatchPO&_t=${Date.now()}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: controller.signal });
        clearTimeout(timeout);
        if (!resp.ok) return null;

        const text = await resp.text();
        if (!text || text.trim().startsWith('<')) return null;

        const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
        if (lines.length < 2) return null;

        const headers = parseCsvLine(lines[0]).map(c => c.toLowerCase());
        const titleCol = headers.findIndex(c => c.includes('nama') || c.includes('title') || c.includes('produk') || c.includes('barang'));
        const catCol = headers.findIndex(c => c.includes('kategori') || c.includes('category'));
        const statusCol = headers.findIndex(c => c.includes('status'));
        const descCol = headers.findIndex(c => c.includes('keterangan') || c.includes('desc') || c.includes('catatan') || c.includes('note'));

        if (titleCol === -1) return null;

        const items = [];
        for (let i = 1; i < lines.length; i++) {
            const cols = parseCsvLine(lines[i]);
            const title = (cols[titleCol] || '').trim();
            if (!title) continue;
            items.push({
                id: i,
                title,
                category: catCol >= 0 && cols[catCol] ? cols[catCol] : 'Pre-Order',
                status: statusCol >= 0 && cols[statusCol] ? cols[statusCol] : 'On Going',
                desc: descCol >= 0 && cols[descCol] ? cols[descCol] : 'Batch pre-order sedang berjalan (Display Only).'
            });
        }
        return items.length > 0 ? items : null;
    } catch (_) {
        return null;
    }
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    try {
        if (req.method === 'GET') {
            const sheetItems = await readBatchPoFromSheet();
            if (sheetItems) {
                return res.status(200).json({ status: 200, source: 'db', data: sheetItems });
            }

            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 6000);
            const resp = await fetch(`${WEBHOOK_URL}?action=get_batch_po&_t=${Date.now()}`, {
                method: 'GET',
                signal: controller.signal
            });
            clearTimeout(timeout);

            if (resp.ok) {
                const json = await resp.json().catch(() => null);
                if (json && json.status === 'success' && Array.isArray(json.data)) {
                    return res.status(200).json({ status: 200, source: 'db', data: json.data });
                }
            }
            return res.status(200).json({ status: 200, source: 'fallback', data: null });
        }

        if (req.method === 'POST') {
            const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
            const pin = (body.pin || '').toString().trim();
            if (!VALID_PINS.includes(pin)) {
                return res.status(401).json({ status: 401, savedToDb: false, message: 'PIN Admin tidak valid.' });
            }

            const action = body.action === 'delete' ? 'delete_batch_po' : 'add_batch_po';
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 10000);
            const resp = await fetch(WEBHOOK_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action,
                    id: body.id,
                    title: body.title,
                    category: body.category,
                    status: body.status || 'On Going',
                    desc: body.desc
                }),
                signal: controller.signal
            });
            clearTimeout(timeout);

            const json = await resp.json().catch(() => null);
            if (resp.ok && json && json.status === 'success') {
                return res.status(200).json({ status: 200, savedToDb: true, message: 'Berhasil disimpan ke database!' });
            }
            return res.status(200).json({ status: 200, savedToDb: false, message: 'Tersimpan lokal.' });
        }

        return res.status(405).json({ status: 405, message: 'Method not allowed' });
    } catch (err) {
        return res.status(200).json({ status: 200, source: 'fallback', savedToDb: false, data: null, message: err.message });
    }
}
