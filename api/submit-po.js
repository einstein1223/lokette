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
        const nama = (body.nama || '').toString().trim();
        const twitter = (body.twitter || '').toString().trim();
        const hp = (body.hp || '').toString().trim();
        const qty = (body.qty || '-').toString().trim();
        const payment = (body.payment || '').toString().trim();
        const buktiBase64 = (body.buktiBase64 || '').toString();
        const buktiName = (body.buktiName || 'bukti-transfer.jpg').toString();
        const buktiType = (body.buktiType || 'image/jpeg').toString();

        if (!nama || !twitter || !hp || !payment || !buktiBase64) {
            return res.status(400).json({
                status: 400,
                message: 'Semua field wajib (Nama, Twitter, No. HP, Pembayaran, Bukti Transfer) harus diisi.'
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
