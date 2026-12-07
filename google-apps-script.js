/**
 * GOOGLE APPS SCRIPT — AUTO SAVE FORM LOKETTE KE GOOGLE SPREADSHEET & GOOGLE DRIVE
 *
 * Cara Pasang (1 kali saja, 2 menit):
 * 1. Buka Google Spreadsheet tujuan Anda.
 * 2. Klik menu: Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus semua kode bawaan, lalu copy-paste seluruh kode di file ini.
 * 4. Klik "Deploy" -> "New deployment" -> Pilih tipe "Web app".
 *    - Execute as: Me (email Anda)
 *    - Who has access: Anyone (Siapa saja)
 * 5. Klik Deploy, izinkan akses (Authorize), lalu salin "Web app URL" (berakhiran /exec).
 * 6. Masuk ke Vercel Dashboard project Lokette -> Settings -> Environment Variables:
 *    - Name : GOOGLE_SHEET_WEBHOOK_URL
 *    - Value: (paste Web app URL tadi)
 *    Lalu Redeploy Vercel.
 */

const DRIVE_FOLDER_NAME = 'Bukti Transfer PO Lokette';

function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheets()[0];

    // Buat header otomatis jika baris pertama masih kosong
    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        'Timestamp',
        'Nama',
        '@ Username Twitter',
        'No. HP',
        'PINK BAMBI BAG',
        'Pembayaran Via',
        'Link Bukti Transfer',
        'Status'
      ]);
      sheet.getRange(1, 1, 1, 8).setFontWeight('bold');
    }

    // Simpan file bukti transfer ke Google Drive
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

    // Format waktu WIB
    const nowWib = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');

    // Tambahkan baris baru ke Spreadsheet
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
