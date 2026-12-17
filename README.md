# Prototipe SMMG - Sistem Manajemen Membership Gym (Kelompok GTB)

Prototipe web yang dapat dicoba untuk alur utama tiap aktor (Admin Gym, Member, Trainer, Owner/Manajer).
Mata kuliah Analisis dan Desain Perangkat Lunak (IFE303), Universitas Muria Kudus.

## Cara menjalankan
1. Ekstrak ZIP, lalu buka `index.html` di peramban modern (Chrome, Edge, Firefox). Tidak perlu instalasi, server, atau koneksi internet.
2. Masuk memakai salah satu akun demo di bawah.
3. Tombol **Reset data demo** di halaman login mengembalikan data awal.

## Akun demo
| Peran | Username | Password |
|---|---|---|
| Admin Gym | admin | admin123 |
| Member | member1 (sampai member8) | member123 |
| Trainer | trainer1, trainer2 | trainer123 |
| Owner/Manajer | owner | owner123 |

## Alur yang dapat dicoba
- **Admin Gym**: login, dashboard, registrasi dan ubah member, pencarian member, paket membership, pemilihan paket, pembayaran, perpanjangan membership (dari Detail membership), check-in, data trainer dan jadwal latihan, laporan.
- **Member**: lihat paket, status membership dan sisa hari, riwayat pembayaran, riwayat kunjungan.
- **Trainer**: lihat jadwal latihan sendiri.
- **Owner/Manajer**: laporan membership, transaksi, dan kunjungan.

## Aturan yang disimulasikan
- Status membership dihitung dari sisa hari: lebih dari 7 hari = AKTIF, 0 sampai 7 hari = AKAN_BERAKHIR, lewat tanggal berakhir = TIDAK_AKTIF (ambang 7 hari = asumsi desain, konstanta `THRESHOLD` di `app.js`).
- Perpanjangan: tanggal berakhir baru harus setelah tanggal berakhir lama dan setelah hari ini; riwayat perpanjangan dicatat.
- Pembayaran: jumlah harus lebih dari 0; metode CASH/TRANSFER/QRIS; status LUNAS/TERTUNDA/DIBATALKAN.
- Nomor member dan username unik; password minimal 8 karakter dan disimpan sebagai hash SHA-256.
- Jadwal trainer tidak boleh berbenturan; jam selesai harus setelah jam mulai.
- Hak akses per peran; halaman di luar peran menampilkan "403 - Anda tidak berwenang".

## Batasan prototipe
- Data disimpan di `localStorage` peramban (bukan basis data server); perubahan hanya berlaku di peramban yang sama.
- Autentikasi hanya simulasi sisi klien dan tidak aman untuk produksi (produksi memakai server dengan bcrypt/Argon2, HTTPS, dan sesi server).
- Akun semua peran disimpan di satu tabel `users` dengan kolom `role`; skema basis data sebenarnya (DDL) memakai tabel subclass terpisah.
- Tanggal "hari ini" dapat dipaksa untuk pengujian dengan parameter `?today=AAAA-BB-HH` pada URL.
- Belum ada: notifikasi nyata, ekspor laporan, cetak kartu member, integrasi pembayaran.

## Struktur berkas
`index.html` (halaman), `app.js` (logika dan data), `styles.css` (gaya), `logo.svg`, `README.md`.
