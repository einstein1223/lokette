/**
 * GOOGLE APPS SCRIPT — DATABASE FORM PO & BATCH PO LOKETTE
 *
 * Mendukung:
 * 1. Auto-save Form PO (Sheet1) + Upload Bukti Transfer ke Google Drive
 * 2. Database Batch PO (Tab "BatchPO") untuk Mode Admin (klik logo 3x)
 */

const TARGET_SPREADSHEET_ID = '1LA-ecDAWg2-jOnnK7w1rQqLzRHXhvuHEPyy8ZfwKjDM';
const DRIVE_FOLDER_NAME = 'Bukti Transfer PO Lokette';
const BATCH_SHEET_NAME = 'BatchPO';

function getTargetSpreadsheet() {
  return SpreadsheetApp.openById(TARGET_SPREADSHEET_ID);
}

const DEFAULT_BATCH_PO = [
  { id: 5, title: 'Backpack Norvincy', category: 'Bags & Essentials', status: 'Out of Delivery', desc: 'Tas ransel fungsional dan stylish dari brand Norvincy. Paket sedang dalam pengantaran ke customer.' },
  { id: 6, title: 'Tas 2 in 1', category: 'Bags & Essentials', status: 'On Going', desc: 'Tas 2 in 1 multifungsi dan stylish. Batch pre-order sedang berjalan (Display Only).' },
  { id: 7, title: 'Bambi Bag', category: 'Bags & Essentials', status: 'On Going', desc: 'Tas Bambi Bag edisi spesial pre-order. Batch pre-order sedang berjalan (Display Only).' },
  { id: 8, title: 'Bambi Keychain', category: 'Accessories', status: 'On Going', desc: 'Gantungan kunci Bambi Keychain lucu. Batch pre-order sedang berjalan (Display Only).' },
  { id: 9, title: 'Case Phone', category: 'Accessories', status: 'On Going', desc: 'Koleksi casing handphone estetik. Batch pre-order sedang berjalan (Display Only).' }
];

function getOrCreateBatchSheet() {
  const ss = getTargetSpreadsheet();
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

    // 3. Simpan Form PO Customer (Setiap Produk di Kolom/Kotak Tersendiri)
    const ss = getTargetSpreadsheet();
    let sheet = ss.getSheetByName('OrderPO');
    if (!sheet) {
      sheet = ss.insertSheet('OrderPO');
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
    const answers = (data.answers && typeof data.answers === 'object') ? data.answers : {};

    // Susun map semua kolom untuk baris ini
    const rowMap = {
      'Timestamp': nowWib,
      'Nama': data.nama || '',
      '@ Username Twitter': data.twitter || '',
      'No. HP': "'" + (data.hp || ''),
      'Pembayaran Via': data.payment || '',
      'Link Bukti Transfer': fileUrl,
      'Status': 'Menunggu Verifikasi'
    };

    Object.keys(answers).forEach(key => {
      if (!key || key === 'Bukti Transfer' || key === 'Rincian Produk') return;
      const val = answers[key];
      if (key === 'No. HP' && val) {
        rowMap[key] = "'" + val;
      } else {
        rowMap[key] = val;
      }
    });

    // Pastikan semua header ada di Baris 1 (otomatis tambah kolom jika ada produk baru)
    let headers = [];
    if (sheet.getLastRow() === 0) {
      headers = Object.keys(rowMap);
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    } else {
      const lastCol = Math.max(1, sheet.getLastColumn());
      headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
      Object.keys(rowMap).forEach(k => {
        if (headers.indexOf(k) === -1) {
          headers.push(k);
          sheet.getRange(1, headers.length).setValue(k).setFontWeight('bold');
        }
      });
    }

    const rowValues = headers.map(h => (rowMap[h] !== undefined ? rowMap[h] : ''));
    sheet.appendRow(rowValues);

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'success', fileUrl: fileUrl }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
