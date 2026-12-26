import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/form-config.js';

test('FormConfig retains prices and radio options from mixed CSV columns', async t => {
    const csv = [
        'Setting,Nilai',
        'Aktifkan Form,ON',
        'Label Pertanyaan,Tipe,Pilihan,Wajib,Catatan,Foto,DP',
        'Produk,qty,180000,TIDAK,"Catatan, produk",,140000',
        'Status Pembayaran,radio,"Lunas, Full DP, Cicil DP",YA,"Baris satu\nBaris dua",,',
        'Pembayaran Via,radio,"BCA, SEABANK, SHOPEEPAY, QRIS",YA,,,'
    ].join('\n');
    t.mock.method(globalThis, 'fetch', async url => {
        assert.match(url, /\/export\?format=csv&gid=/);
        return { ok: true, text: async () => csv };
    });
    let result;
    const res = { setHeader() {}, status() { return this; }, json(value) { result = value; } };
    await handler({ method: 'GET' }, res);
    assert.equal(result.source, 'sheet');
    const field = label => result.config.fields.find(item => item.label === label);
    assert.deepEqual(field('Produk').options, ['180000']);
    assert.equal(field('Produk').dp, '140000');
    assert.deepEqual(field('Status Pembayaran').options, ['Lunas', 'DP', 'Cicil DP']);
    assert.equal(field('Status Pembayaran').note, 'Baris satu\nBaris dua');
    assert.deepEqual(field('Pembayaran Via').options, ['BCA', 'SEABANK', 'SHOPEEPAY', 'QRIS']);
    assert.deepEqual(field('Casing HP Bambi').options, ['66000']);
    assert.equal(field('Casing HP Bambi').dp, '56000');
    assert.equal(field('Casing HP Bambi').phoneModel, true);
    assert.equal(field('Syall').image, 'assets/po/optimized/syall.webp');
});
