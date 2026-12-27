# Acceptance Fase 1

**Lulus lokal. Gerbang cloud masih terbuka.** Build produksi tsc dan Vite berhasil. npm test lulus 3/3. acceptance.py lulus melalui halaman produksi di loopback pada Chromium headless Playwright 1366×844 dan emulasi sentuh 390×844. Port 4173 dan pada pengulangan terakhir 4174. Chromium bawaan tidak lengkap sehingga tes menggunakan executable @sparticuz/chromium.

| Butir | Hasil dan bukti |
|---|---|
| PWA online | Manifest standalone dan service worker siap pada kedua viewport. Belum menguji instalasi OS atau HP fisik. |
| Auth dan data sama di laptop/HP | Login email/password dan adapter Supabase tersedia. Tidak ada kredensial yang dipakai. Login, API Supabase, perpindahan perangkat dan sinkronisasi belum diuji. |
| Isolasi | Migrasi dijalankan di PostgreSQL PGlite dengan auth.uid() simulasi dan role authenticated. B membaca, mengubah dan menghapus 0 baris A. Pemalsuan owner ditolak 42501, induk lintas pemilik 23503, sesi aktif kedua 23505. B berhasil membuat area sendiri. RLS hosted belum diuji. |
| CRUD | Kedua viewport membuat, membaca, mengubah, memuat ulang dan menghapus Area, Proyek, Tugas, Milestone. |
| Workspace | Clipboard terbaca persis npm run dev. Tautan eksternal tidak dibuka. Satu tautan dan satu command terstruktur per proyek, catatan dan runbook berupa teks. |
| Prioritas | Browser menampilkan Uji iklan 92.5 sebelum Pengembangan Forge 18.0. Unit menguji skor, parkir, kesesuaian durasi, keterlambatan dan mulai mendatang. Fixture menggunakan waktu relatif dan sesi Forge minggu berjalan. |
| Fokus | Mulai 25 menit, refresh menampilkan 24:57, jeda tetap setelah refresh, lanjut, selesai dan pengingat istirahat tampil. Unit memeriksa batas durasi dan pause. |
| Review | Hasil sesi muncul di Review. Total mingguan dan rincian area belum dibandingkan dengan data independen. |

## Risiko dan verifikasi berikut

- Sebelum pilot, gunakan dua akun uji yang diizinkan di lingkungan staging. A membuat hierarki di laptop, lalu cek di HP dengan A dan edit balik. B harus tidak bisa membaca, menyisipkan relasi, mengubah atau menghapus baris A melalui API, termasuk jika ID diketahui. Uji dua sesi bersamaan, pengalihan, putus jaringan dan keluar akun. Jangan gunakan data pribadi sampai lolos.
- Heartbeat sekitar 15 detik, jeda sinyal di atas 45 detik meminta keputusan. Selang pendek bisa terhitung saat tidur. Mode offline tidak menjamin penyimpanan perubahan. Uji tidur perangkat dan browser latar belakang belum dilakukan.
- Dashboard memakai masukan waktu sementara. Tenggat mengikuti zona lokal perangkat. N memakai batas dan tanggal yang diisi manual. W memakai proporsi sesi tercatat untuk minggu berjalan, tanpa data bernilai 50. Review menghitung sesi menurut waktu selesai. Pencarian dan agregasi di klien ditujukan untuk volume pilot. Belum ada override khusus dengan alasan atau editor bobot formula.
- Setelah acceptance cloud, Fase 2 dapat menguji agenda berulang dan pembatalan, konflik blok, konfirmasi tulis, deduplikasi, aturan H-1, snooze dan alert pengabaian. Tracker Windows menunggu Fase 3. Tidak ada integrasi aktif kalender, AI atau tracker.
