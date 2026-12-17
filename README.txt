PWA ABSENSI PENGAJIAN

Upload seluruh file dalam paket ini ke ROOT repository GitHub Pages:
https://bapussasak-prog.github.io/absensi-pengajian/

File:
- index.html
- manifest.json
- sw.js
- icon-192.png
- icon-512.png

LANGKAH PEMASANGAN
1. Buka repository GitHub yang menerbitkan URL Pages di atas.
2. Upload kelima file ini ke folder root repository (sejajar dengan index.html lama).
3. Ganti/Replace index.html lama jika diminta.
4. Pastikan Settings > Pages masih menerbitkan branch dan folder yang benar.
5. Tunggu beberapa menit, lalu buka URL Pages melalui Chrome.

PENTING: APPS SCRIPT HARUS MENGIZINKAN IFRAME
Di Code.gs, pastikan doGet() berakhir dengan:
.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

Contoh:
function doGet() {
  return HtmlService.createTemplateFromFile("Index")
    .evaluate()
    .setTitle("Absensi Pengajian")
    .addMetaTag("viewport", "width=device-width, initial-scale=1, viewport-fit=cover")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

Setelah mengubah:
- Save
- Deploy > Manage deployments
- Klik ikon pensil pada deployment
- Pilih New version
- Deploy

URL Apps Script yang dipasang di iframe:
https://script.google.com/macros/s/AKfycbzCY1ApjYkUUF4K8Db-GHbjE_JNHQ4OIQIQycoXVSKUmy0eLZqmDSzYfFRikyQvx-dN/exec

CATATAN PENTING
PWA ini adalah shell installable. Data tetap online dan diproses oleh Apps Script
serta Google Spreadsheet. Service worker hanya cache file shell GitHub Pages,
bukan halaman Google atau data absensi.
Jika iframe blank/ditolak, coba tombol "Buka aplikasi langsung". ALLOWALL
mengizinkan framing dari sisi Apps Script, tetapi cookie/sesi Google atau kebijakan
browser tertentu masih dapat membatasi iframe. Uji login pada Chrome desktop dan Android.
