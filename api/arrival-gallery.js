// Vercel Serverless Function: Baca Galeri Arrival INA & Testimoni Customer dari Google Spreadsheet (Tab "ArrivalTestimoni")
const RESI_SHEET_ID = process.env.RESI_SHEET_ID || '1LA-ecDAWg2-jOnnK7w1rQqLzRHXhvuHEPyy8ZfwKjDM';

const DEFAULT_GALLERY_ITEMS = [
    { category: 'Arrival INA', title: 'Sendal Bear B1G1', sub: 'Sudah tiba di Indonesia', src: 'assets/arrival/arrival-1.jpg' },
    { category: 'Arrival INA', title: 'Piyama Qiao Yun Er', sub: 'Sudah tiba di Indonesia', src: 'assets/arrival/arrival-2.jpg' },
    { category: 'Arrival INA', title: 'Backpack Norvincy Star', sub: 'Sudah tiba di Indonesia', src: 'assets/arrival/arrival-3.jpg' },
    { category: 'Arrival INA', title: 'Doll Yoongi', sub: 'Sudah tiba di Indonesia', src: 'assets/arrival/arrival-4.jpg' },
    { category: 'Arrival INA', title: 'Languid Park Denim & Shirt', sub: 'Sudah tiba di Indonesia', src: 'assets/arrival/arrival-5.jpg' },
    { category: 'Arrival INA', title: 'Doll Jimin', sub: 'Sudah tiba di Indonesia', src: 'assets/arrival/arrival-6.jpg' }
];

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
        const url = `https://docs.google.com/spreadsheets/d/${RESI_SHEET_ID}/gviz/tq?tqx=out:csv&headers=0&sheet=ArrivalTestimoni&_t=${Date.now()}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const resp = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: controller.signal });
        clearTimeout(timeout);

        if (!resp.ok) {
            return res.status(200).json({ status: 200, source: 'fallback', items: DEFAULT_GALLERY_ITEMS });
        }

        const text = await resp.text();
        if (!text || text.trim().startsWith('<')) {
            return res.status(200).json({ status: 200, source: 'fallback', items: DEFAULT_GALLERY_ITEMS });
        }

        const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
        if (lines.length < 2) {
            return res.status(200).json({ status: 200, source: 'fallback', items: DEFAULT_GALLERY_ITEMS });
        }

        const headers = parseCsvLine(lines[0]).map(c => c.toLowerCase());
        const catCol = headers.findIndex(c => c.includes('kategori') || c.includes('category') || c.includes('bagian'));
        const titleCol = headers.findIndex(c => c.includes('judul') || c.includes('nama') || c.includes('title'));
        const subCol = headers.findIndex(c => c.includes('keterangan') || c.includes('catatan') || c.includes('sub'));
        const srcCol = headers.findIndex(c => c.includes('foto') || c.includes('gambar') || c.includes('link') || c.includes('url'));

        if (catCol === -1 && titleCol === -1) {
            return res.status(200).json({ status: 200, source: 'fallback', items: DEFAULT_GALLERY_ITEMS });
        }

        const items = [];
        for (let i = 1; i < lines.length; i++) {
            const cols = parseCsvLine(lines[i]);
            const rawCat = (catCol >= 0 ? cols[catCol] : '').trim();
            const title = (titleCol >= 0 ? cols[titleCol] : '').trim();
            const sub = (subCol >= 0 ? cols[subCol] : '').trim();
            const src = normalizeImageUrl(srcCol >= 0 ? cols[srcCol] : '');
            if (!title && !src) continue;

            const isTestimoni = rawCat.toLowerCase().includes('testimoni');
            items.push({
                category: isTestimoni ? 'Testimoni Customer' : 'Arrival INA',
                title: title || (isTestimoni ? 'Testimoni Customer' : 'Arrival INA'),
                sub: sub || (isTestimoni ? 'Review & foto paket diterima' : 'Sudah tiba di Indonesia'),
                src
            });
        }

        return res.status(200).json({
            status: 200,
            source: items.length > 0 ? 'sheet' : 'fallback',
            items: items.length > 0 ? items : DEFAULT_GALLERY_ITEMS
        });
    } catch (_) {
        return res.status(200).json({ status: 200, source: 'fallback', items: DEFAULT_GALLERY_ITEMS });
    }
}
