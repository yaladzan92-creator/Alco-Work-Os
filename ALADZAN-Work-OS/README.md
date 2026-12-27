# ALADZAN Work OS · Fase 1

React + TypeScript + Tailwind + Vite. Acuan Master Blueprint 1.0, 27 Desember 2026. Aplikasi online, bahasa Indonesia.

## Mulai di laptop

Ekstrak ZIP, buka terminal di folder yang memuat package.json. Gunakan Node 24 dan npm.

```
npm ci
npm run dev
```

Buka alamat localhost yang dicetak Vite. Tanpa kedua variabel Supabase, label DEMO muncul. Data simulasi hanya di localStorage origin tersebut. Pakai satu tab untuk demo. Menghapus data situs akan menghapus demo. Jangan masukkan rahasia. Tidak ada jadwal pribadi bawaan.

Di Hari ini, buka Detail atau Mulai fokus. Di Pekerjaan, buat Area lalu Proyek sebelum Tugas atau Milestone. Edit Proyek untuk menata Workspace. Perintah hanya disalin. Hapus induk juga menghapus anak dan sesi terkait secara permanen. Menyelesaikan sesi tidak menyelesaikan tugas. Gunakan Tandai selesai secara terpisah.

## Supabase opsional

1. Pada proyek uji kosong yang diizinkan, jalankan supabase/001.sql sekali di SQL Editor. Tabel work menyimpan atribut per jenis dalam JSONB. Induk wajib sesuai jenis dan pemilik. Sesi merujuk tugas, area dalam hasil sesi hanya label agregasi historis.
2. Salin .env.example ke .env.local. Isi URL proyek dan publishable key atau anon key browser. Jangan gunakan service role. Aktifkan login email/password dengan pengguna uji yang sudah ada. Restart Vite atau build ulang.
3. Login. Cloud dimulai kosong. Demo tidak diunggah. Data diambil saat masuk, kembali ke tab, setiap 30 detik, dan setelah perubahan. Bila revisi bertabrakan, muat ulang sebelum mengedit lagi.
4. Untuk HP gunakan origin HTTPS privat tepercaya yang menyajikan dist di root. Buka di browser dan pilih Tambah ke layar utama bila tersedia. Localhost laptop tidak dapat diakses langsung dari HP. Clipboard, service worker dan UUID memerlukan konteks aman. Tidak ada cache data offline atau antrean sinkronisasi.

## Uji ulang

```
npm test
npm run build
npm run preview
```

Dengan variabel Supabase kosong, di terminal kedua jalankan berikut. Browser uji menggunakan profil sementara.

```
python -m pip install playwright
python -m playwright install chromium
python acceptance.py
```

Port preview 4173. CHROMIUM dapat menunjuk executable lain. Lihat TEST-REPORT.md untuk batas verifikasi.
