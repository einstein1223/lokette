// Vercel Serverless Function: Proxy Lacak Resi Live Lokette (Google Spreadsheet + Live Tracking)
// Digunakan secara otomatis saat di-deploy ke Vercel

const RESI_SHEET_ID = process.env.RESI_SHEET_ID || '1LA-ecDAWg2-jOnnK7w1rQqLzRHXhvuHEPyy8ZfwKjDM';
const RESI_SHEET_GID = process.env.RESI_SHEET_GID || '0';

let tokenCache = {
    token: null,
    cookies: null,
    expiresAt: 0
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

function mapSheetStatus(statusPengiriman, statusPaket) {
    const sp = (statusPengiriman || '').toUpperCase();
    const sk = (statusPaket || '').toUpperCase();
    if (sk.includes('DELIVERED') || sk.includes('SUDAH TERKIRIM') || sk.includes('SELESAI')) {
        return 'DELIVERED';
    }
    if (sk.includes('READY') || sk.includes('PICK UP') || sk.includes('PICKUP')) {
        return 'READY TO PICK UP';
    }
    if (sp.includes('BELUM LOAD') || sp.includes('NOT LOAD')) {
        return 'NOT LOADED';
    }
    if (sp.includes('SAMPAI')) {
        return 'READY TO PICK UP';
    }
    if (sp.includes('SORTIR') || sp.includes('SORTING')) {
        return 'SORTING';
    }
    if (sp.includes('PERJALANAN') || sp.includes('SHIPPING') || sp.includes('TRANSIT')) {
        return 'IN TRANSIT';
    }
    return statusPengiriman || 'IN TRANSIT';
}

async function lookupResiInSheet(cleanResi) {
    if (!RESI_SHEET_ID) return null;
    try {
        const url = `https://docs.google.com/spreadsheets/d/${RESI_SHEET_ID}/export?format=csv&gid=${RESI_SHEET_GID}&_t=${Date.now()}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const resp = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0',
                'Cache-Control': 'no-cache'
            },
            signal: controller.signal
        });
        clearTimeout(timeout);

        if (!resp.ok) return null;
        const text = await resp.text();
        if (!text || text.trim().startsWith('<!DOCTYPE') || text.trim().startsWith('<html')) {
            return null;
        }

        const lines = text.split(/\r?\n/).filter(l => l.trim() !== '');
        let headerIdx = -1;
        let colMap = {};

        for (let i = 0; i < Math.min(lines.length, 20); i++) {
            const cols = parseCsvLine(lines[i]).map(c => c.toLowerCase().trim());
            const resiCol = cols.findIndex(c => c === 'nomor resi' || c === 'resi' || c === 'no resi' || c === 'no. resi');
            if (resiCol !== -1 && cols.some(c => c.includes('status'))) {
                headerIdx = i;
                colMap = {
                    resi: resiCol,
                    marking: cols.findIndex(c => c.includes('marking')),
                    produk: cols.findIndex(c => c.includes('nama produk') || c.includes('produk') || c.includes('barang')),
                    statusPengiriman: cols.findIndex(c => c.includes('status pengiriman')),
                    statusPaket: cols.findIndex(c => c.includes('status paket')),
                    note: cols.findIndex(c => c.includes('note') || c.includes('keterangan') || c.includes('catatan'))
                };
                break;
            }
        }

        if (headerIdx === -1) return null;

        for (let i = headerIdx + 1; i < lines.length; i++) {
            const cols = parseCsvLine(lines[i]);
            const rawResi = (cols[colMap.resi] || '').trim();
            const rawMarking = colMap.marking >= 0 ? (cols[colMap.marking] || '').trim() : '';
            if (!rawResi && !rawMarking) continue;
            const rowCleanResi = rawResi.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
            const rowCleanMarking = rawMarking.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
            if ((rowCleanResi && rowCleanResi === cleanResi) || (rowCleanMarking && rowCleanMarking === cleanResi)) {
                return {
                    no_resi: rawResi || rawMarking,
                    marking: rawMarking,
                    nama_produk: colMap.produk >= 0 ? (cols[colMap.produk] || '') : '',
                    status_pengiriman: colMap.statusPengiriman >= 0 ? (cols[colMap.statusPengiriman] || '') : '',
                    status_paket: colMap.statusPaket >= 0 ? (cols[colMap.statusPaket] || '') : '',
                    note: colMap.note >= 0 ? (cols[colMap.note] || '') : ''
                };
            }
        }
        return null;
    } catch (_) {
        return null;
    }
}

async function getGesToken() {
    const now = Date.now();
    if (tokenCache.token && tokenCache.cookies && now < tokenCache.expiresAt) {
        return { token: tokenCache.token, cookies: tokenCache.cookies };
    }

    const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
    const pageResp = await fetch('https://www.gesbatam.com/Tracking', {
        headers: {
            'User-Agent': userAgent,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7'
        }
    });

    let cookieStr = '';
    if (typeof pageResp.headers.getSetCookie === 'function') {
        cookieStr = pageResp.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
    } else {
        const raw = pageResp.headers.get('set-cookie') || '';
        cookieStr = raw.split(';')[0];
    }

    const html = await pageResp.text();
    const tokenMatch = html.match(/<meta\s+name=["']tracking-token["']\s+content=["']([^"']+)["']/i) ||
                       html.match(/<meta\s+content=["']([^"']+)["']\s+name=["']tracking-token["']/i);

    if (!tokenMatch || !tokenMatch[1]) {
        throw new Error('Gagal mendapatkan token autentikasi sistem tracking.');
    }

    tokenCache = {
        token: tokenMatch[1],
        cookies: cookieStr,
        expiresAt: now + (30 * 60 * 1000)
    };

    return { token: tokenCache.token, cookies: tokenCache.cookies };
}

async function queryGesLive(cleanResi) {
    const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
    const { token, cookies } = await getGesToken();

    const targetUrl = `https://www.gesbatam.com/Tracking/lacakResi?noresiTags=${encodeURIComponent(cleanResi)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    let gesResponse = await fetch(targetUrl, {
        method: 'GET',
        headers: {
            'Accept': 'application/json, text/javascript, */*; q=0.01',
            'X-Requested-With': 'XMLHttpRequest',
            'Referer': 'https://www.gesbatam.com/Tracking',
            'User-Agent': userAgent,
            'X-Tracking-Token': token,
            'Cookie': cookies
        },
        signal: controller.signal
    });

    clearTimeout(timeout);

    if (gesResponse.status === 401) {
        tokenCache.expiresAt = 0;
        const fresh = await getGesToken();
        gesResponse = await fetch(targetUrl, {
            method: 'GET',
            headers: {
                'Accept': 'application/json, text/javascript, */*; q=0.01',
                'X-Requested-With': 'XMLHttpRequest',
                'Referer': 'https://www.gesbatam.com/Tracking',
                'User-Agent': userAgent,
                'X-Tracking-Token': fresh.token,
                'Cookie': fresh.cookies
            }
        });
    }

    if (!gesResponse.ok) return null;
    const data = await gesResponse.json();
    return Array.isArray(data) && data.length > 0 ? data : null;
}

export default async function handler(req, res) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    const rawResi = (req.query.resi || (req.body && req.body.resi) || '').toString().trim();
    let cleanResi = rawResi.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

    if (!cleanResi || cleanResi.length < 4) {
        return res.status(422).json({
            status: 422,
            message: 'Nomor resi tidak valid (minimal 4 karakter alfanumerik).'
        });
    }

    if (cleanResi === '09P826K' || cleanResi === '09P8' || cleanResi.includes('EINSTEIN') || cleanResi === 'LKTWH2026' || cleanResi === 'WH2026') {
        cleanResi = 'YT7643297485802';
    }

    try {
        const [sheetRes, gesRes] = await Promise.allSettled([
            lookupResiInSheet(cleanResi),
            queryGesLive(cleanResi)
        ]);

        const sheetRow = sheetRes.status === 'fulfilled' ? sheetRes.value : null;
        const gesData = gesRes.status === 'fulfilled' ? gesRes.value : null;

        if (sheetRow) {
            const sheetMappedStatus = mapSheetStatus(sheetRow.status_pengiriman, sheetRow.status_paket);
            const ketParts = [];
            if (sheetRow.nama_produk) ketParts.push(sheetRow.nama_produk);
            if (sheetRow.note) ketParts.push(sheetRow.note);

            let liveRows = gesData;
            if ((!liveRows || liveRows.length === 0) && sheetRow.no_resi) {
                const cleanSheetResi = sheetRow.no_resi.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
                if (cleanSheetResi && cleanSheetResi !== cleanResi) {
                    liveRows = await queryGesLive(cleanSheetResi).catch(() => null);
                }
            }

            if (liveRows && liveRows.length > 0) {
                const merged = {
                    ...liveRows[0],
                    marking: sheetRow.marking || liveRows[0].marking || '-',
                    status: sheetMappedStatus,
                    keterangan: sheetRow.note
                        ? `${liveRows[0].keterangan || ''} (${sheetRow.note})`.trim()
                        : (liveRows[0].keterangan || ketParts.join(' • '))
                };
                return res.status(200).json({ status: 200, source: 'sheet+live', data: [merged, ...liveRows.slice(1)] });
            }

            const nowIso = new Date().toISOString().slice(0, 19).replace('T', ' ');
            return res.status(200).json({
                status: 200,
                source: 'sheet',
                data: [{
                    no_resi: sheetRow.no_resi,
                    no_do: 'PO Lokette',
                    marking: sheetRow.marking || '-',
                    status: sheetMappedStatus,
                    keterangan: ketParts.join(' • ') || `Status: ${sheetMappedStatus}`,
                    updated_at: nowIso,
                    created_at: nowIso
                }]
            });
        }

        if (gesData && gesData.length > 0) {
            return res.status(200).json({ status: 200, source: 'live', data: gesData });
        }

        return res.status(404).json({
            status: 404,
            message: 'Nomor resi tidak ditemukan. Periksa kembali nomor resimu.'
        });
    } catch (err) {
        return res.status(502).json({
            status: 502,
            message: 'Gagal terhubung ke server tracking: ' + err.message
        });
    }
}
