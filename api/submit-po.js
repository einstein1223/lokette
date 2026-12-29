// Vercel Serverless Function: Simpan Data Form PO ke Google Spreadsheet & Google Drive
// User tidak perlu login Google saat mengisi form.

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ status: 405, message: 'Method not allowed' });
    }

    try {
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
        const answers = body.answers && typeof body.answers === 'object' ? body.answers : null;

        const findAnswer = (keywords) => {
            if (!answers) return '';
            for (const [k, v] of Object.entries(answers)) {
                const kl = k.toLowerCase();
                if (keywords.some(kw => kl.includes(kw))) return (v || '').toString().trim();
            }
            return '';
        };

        const nama = (body.nama || findAnswer(['nama', 'name'])).toString().trim();
        const twitter = (body.twitter || findAnswer(['twitter', 'sosmed', 'ig', 'username']) || '-').toString().trim();
        const hp = (body.hp || findAnswer(['hp', 'wa', 'whatsapp', 'telp', 'telepon']) || '-').toString().trim();
        const qtyParts = [];
        if (answers) {
            for (const [k, v] of Object.entries(answers)) {
                const kl = k.toLowerCase();
                const val = (v || '').toString().trim();
                if (!val) continue;
                const isMetaField = ['nama', 'name', 'twitter', 'sosmed', 'ig', 'username', 'hp', 'wa', 'whatsapp', 'telp', 'telepon', 'pembayaran', 'bayar', 'metode', 'bukti'].some(kw => kl.includes(kw));
                if (!isMetaField) {
                    qtyParts.push(`${k}: ${val}`);
                }
            }
        }
        const qty = qtyParts.length > 0 ? qtyParts.join(' | ') : ((body.qty || '-').toString().trim() || '-');
        const payment = (body.payment || findAnswer(['pembayaran', 'bayar', 'metode']) || '-').toString().trim();
        const buktiBase64 = (body.buktiBase64 || '').toString();
        const buktiName = (body.buktiName || 'bukti-transfer.jpg').toString();
        const buktiType = (body.buktiType || 'image/jpeg').toString();

        if (!nama && !answers) {
            return res.status(400).json({
                status: 400,
                message: 'Data form tidak boleh kosong.'
            });
        }

        const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL || 'https://script.google.com/macros/s/AKfycbxiwQoP8KSzAho67OfFPhvRBDNTNIX7J5jhlj40a-YGM7rPPSMrYDvMnxUvRjRiyqrW/exec';
        const submittedAt = new Date().toISOString();

        if (!webhookUrl) {
            return res.status(200).json({
                status: 200,
                savedToSheet: false,
                submittedAt,
                message: 'Data tervalidasi, namun GOOGLE_SHEET_WEBHOOK_URL belum dikonfigurasi di Vercel.'
            });
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);

        const gsResponse = await fetch(webhookUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                submittedAt,
                nama,
                twitter,
                hp,
                qty,
                payment,
                answers: answers || {},
                buktiBase64,
                buktiName,
                buktiType
            }),
            signal: controller.signal
        });

        clearTimeout(timeout);

        const gsText = await gsResponse.text();
        let gsJson = {};
        try {
            gsJson = JSON.parse(gsText);
        } catch (_) {}

        if (!gsResponse.ok || gsJson.status === 'error') {
            return res.status(502).json({
                status: 502,
                savedToSheet: false,
                message: gsJson.message || 'Gagal menyimpan data ke Google Spreadsheet.'
            });
        }

        return res.status(200).json({
            status: 200,
            savedToSheet: true,
            submittedAt,
            fileUrl: gsJson.fileUrl || '',
            message: 'Pesanan berhasil disimpan ke Spreadsheet!'
        });
    } catch (err) {
        return res.status(500).json({
            status: 500,
            savedToSheet: false,
            message: 'Terjadi kesalahan server: ' + err.message
        });
    }
}
