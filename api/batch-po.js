// Vercel Serverless Function: Database Batch PO (Google Spreadsheet via Apps Script)
const WEBHOOK_URL = process.env.GOOGLE_SHEET_WEBHOOK_URL || 'https://script.google.com/macros/s/AKfycbxiwQoP8KSzAho67OfFPhvRBDNTNIX7J5jhlj40a-YGM7rPPSMrYDvMnxUvRjRiyqrW/exec';
const VALID_PINS = ['admin123', 'lokette123', 'adminlokette', '123456'];

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    try {
        if (req.method === 'GET') {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 8000);
            const resp = await fetch(`${WEBHOOK_URL}?action=get_batch_po&_t=${Date.now()}`, {
                method: 'GET',
                signal: controller.signal
            });
            clearTimeout(timeout);

            if (!resp.ok) {
                return res.status(200).json({ status: 200, source: 'fallback', data: null });
            }
            const json = await resp.json().catch(() => null);
            if (json && json.status === 'success' && Array.isArray(json.data)) {
                return res.status(200).json({ status: 200, source: 'db', data: json.data });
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
            return res.status(200).json({ status: 200, savedToDb: false, message: 'Apps Script belum mendukung BatchPO, tersimpan lokal.' });
        }

        return res.status(405).json({ status: 405, message: 'Method not allowed' });
    } catch (err) {
        return res.status(200).json({ status: 200, source: 'fallback', savedToDb: false, data: null, message: err.message });
    }
}
