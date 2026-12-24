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
    assert.deepEqual(result.config.fields[0].options, ['180000']);
    assert.equal(result.config.fields[0].dp, '140000');
    assert.deepEqual(result.config.fields[1].options, ['Lunas', 'DP', 'Cicil DP']);
    assert.equal(result.config.fields[1].note, 'Baris satu\nBaris dua');
    assert.deepEqual(result.config.fields[2].options, ['BCA', 'SEABANK', 'SHOPEEPAY', 'QRIS']);
});
