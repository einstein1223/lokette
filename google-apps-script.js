/**
 * GOOGLE APPS SCRIPT — DATABASE FORM PO & BATCH PO LOKETTE
 *
 * Mendukung:
 * 1. Auto-save Form PO (Sheet1) + Upload Bukti Transfer ke Google Drive
 * 2. Database Batch PO (Tab "BatchPO") untuk Mode Admin (klik logo 3x)
 */

const DRIVE_FOLDER_NAME = 'Bukti Transfer PO Lokette';
const BATCH_SHEET_NAME = 'BatchPO';

const DEFAULT_BATCH_PO = [
  { id: 1, title: 'Doll BTS', category: 'K-Pop Collectibles', status: 'On Going', desc: 'Koleksi boneka merchandise official BTS. Batch pre-order sedang berjalan (Display Only).' },
  { id: 2, title: 'Doll Clothes', category: 'Doll Outfit', status: 'On Going', desc: 'Set pakaian dan aksesoris boneka lucu berbagai ukuran. Batch pre-order sedang berjalan (Display Only).' },
  { id: 3, title: 'Jeans Languid Park', category: 'Streetwear Denim', status: 'On Going', desc: 'Koleksi denim jeans original Languid Park. Batch pre-order sedang berjalan (Display Only).' },
  { id: 4, title: 'Shirt Languid Park', category: 'Fashion Apparel', status: 'On Going', desc: 'Koleksi kemeja trendi Languid Park. Batch pre-order sedang berjalan (Display Only).' },
  { id: 5, title: 'Backpack Norvincy', category: 'Bags & Essentials', status: 'On Going', desc: 'Tas ransel fungsional dan stylish dari brand Norvincy. Batch pre-order sedang berjalan (Display Only).' }
];

function getOrCreateBatchSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(BATCH_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(BATCH_SHEET_NAME);
    sheet.appendRow(['id', 'title', 'category', 'status', 'desc']);
    sheet.getRange(1, 1, 1, 5).setFontWeight('bold');
    DEFAULT_BATCH_PO.forEach(item => {
      sheet.appendRow([item.id, item.title, item.category, item.status, item.desc]);
    });
  }
  return sheet;
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : '';
    if (action === 'get_batch_po') {
      const sheet = getOrCreateBatchSheet();
      const rows = sheet.getDataRange().getValues();
      const data = [];
      for (let i = 1; i < rows.length; i++) {
        if (!rows[i][1]) continue;
        data.push({
          id: Number(rows[i][0]) || i,
          title: String(rows[i][1] || ''),
          category: String(rows[i][2] || 'Pre-Order'),
          status: String(rows[i][3] || 'On Going'),
          desc: String(rows[i][4] || '')
        });
      }
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'success', data: data }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok', message: 'Lokette API Active' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);

    // 1. Tambah Batch PO dari Mode Admin
    if (data.action === 'add_batch_po') {
      const sheet = getOrCreateBatchSheet();
      const newId = data.id || Date.now();
      sheet.insertRowAfter(1);
      sheet.getRange(2, 1, 1, 5).setValues([[
        newId,
        data.title || '',
        data.category || 'Pre-Order',
        data.status || 'On Going',
        data.desc || 'Batch pre-order sedang berjalan (Display Only).'
      ]]);
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'success', id: newId }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 2. Hapus Batch PO dari Mode Admin
    if (data.action === 'delete_batch_po') {
      const sheet = getOrCreateBatchSheet();
      const rows = sheet.getDataRange().getValues();
      for (let i = rows.length - 1; i >= 1; i--) {
        if (String(rows[i][0]) === String(data.id)) {
          sheet.deleteRow(i + 1);
          break;
        }
      }
      return ContentService
        .createTextOutput(JSON.stringify({ status: 'success' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 3. Simpan Form PO Customer
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheets()[0];

    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        'Timestamp', 'Nama', '@ Username Twitter', 'No. HP',
        'PINK BAMBI BAG', 'Pembayaran Via', 'Link Bukti Transfer', 'Status'
      ]);
      sheet.getRange(1, 1, 1, 8).setFontWeight('bold');
    }

    let fileUrl = '-';
    if (data.buktiBase64) {
      const folderIter = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
      const folder = folderIter.hasNext()
        ? folderIter.next()
        : DriveApp.createFolder(DRIVE_FOLDER_NAME);

      const cleanBase64 = data.buktiBase64.replace(/^data:.*;base64,/, '');
      const decoded = Utilities.base64Decode(cleanBase64);
      const safeName = (data.nama || 'Customer').replace(/[^a-zA-Z0-9_-]/g, '_');
      const fileName = `${safeName}_${Date.now()}_${data.buktiName || 'bukti.jpg'}`;
      const blob = Utilities.newBlob(decoded, data.buktiType || 'image/jpeg', fileName);

      const file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      fileUrl = file.getUrl();
    }

    const nowWib = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');

    sheet.appendRow([
      nowWib,
      data.nama || '',
      data.twitter || '',
      "'" + (data.hp || ''),
      data.qty || '-',
      data.payment || '',
      fileUrl,
      'Menunggu Verifikasi'
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'success', fileUrl: fileUrl }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
