# Backup database dapurasri

## Cara termudah: tombol di aplikasi

Buka aplikasi (versi Vercel), ketuk avatar/akun di kanan atas (di laptop: kotak akun di kiri bawah), lalu **Backup data (Excel)**. Tunggu sebentar, file `backup-dapurasri-<tanggal>_<jam>.xlsx` akan terunduh ke HP atau laptop.

- Sheet **Ringkasan** berisi jumlah baris tiap tabel dan status OK/GAGAL. Sheet lainnya satu per tabel, berisi semua baris.
- Daftar tabel ada di `src/lib/backupTables.js`. Kalau ada tabel baru, tambahkan di sana (`npm test` akan gagal kalau lupa).
- Simpan file ini di Google Drive pribadi atau flashdisk. Isinya data usaha, jangan dibagikan.
- Akun login (Authentication → Users) tidak ikut, karena aplikasi tidak boleh memegang kunci admin. Untuk itu pakai skrip di bawah.

## Cara lengkap dari komputer (untuk developer)

Skrip `scripts/backup-db.mjs` menyalin **semua tabel** di Supabase (penjualan, pembelian, master, upah, dan tabel baru apa pun) ke komputer Anda, plus daftar akun login. Daftar tabel dibaca langsung dari Supabase, jadi tabel baru otomatis ikut.

> **Penting:** repo ini **publik**. Hasil backup berisi data usaha dan email akun. Folder `backups/` sudah diabaikan git, jadi jangan pernah memindahkannya ke tempat lain di dalam repo atau meng-upload-nya ke GitHub. Simpan di Google Drive pribadi atau flashdisk.

## Pengaturan (sekali saja)

1. Buka [Supabase Dashboard](https://supabase.com/dashboard) → project dapurasri → **Project Settings → API Keys**.
2. Salin **secret key** (`sb_secret_...`). Kalau yang ada hanya kunci lama, salin **service_role** dari tab *Legacy API keys*. Jangan pakai *anon / publishable key*.
3. Buka file `.env.local` di folder aplikasi (file yang sudah berisi `VITE_SUPABASE_URL`) lalu tambahkan satu baris:

   ```
   SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxxxxxxx
   ```

   Kunci ini bisa membaca dan mengubah semua data. Jangan dikirim lewat WA, jangan ditaruh di Vercel, dan jangan di-commit (`.env.local` sudah diabaikan git).

## Menjalankan backup

Di folder aplikasi, jalankan:

```
npm run backup
```

Hasilnya ada di `backups/<tanggal>_<jam WIB>/`:

| File | Isi |
|---|---|
| `<nama_tabel>.json` | Semua baris dari tabel itu |
| `auth-users.json` | Akun login (email, tanggal dibuat; tanpa password) |
| `manifest.json` | Jumlah baris per tabel, untuk dicek cepat |
| `public-schema-dan-data.sql` | Hanya kalau opsi di bawah diaktifkan |

Kalau ada tabel yang gagal, skrip menandainya dengan ✗ dan berhenti dengan pesan kesalahan. Saran: jalankan seminggu sekali setelah tutup buku mingguan, dan simpan beberapa backup terakhir.

## Opsional: dump SQL lengkap (struktur + data)

File JSON cukup untuk menyimpan data. Untuk memulihkan seluruh database dengan mudah (termasuk struktur tabel, fungsi, dan RLS), tambahkan dump SQL:

1. Pasang PostgreSQL client versi yang sama atau lebih baru dari database Supabase (lihat **Project Settings → Infrastructure**; biasanya 15 atau 17). Di Windows/Mac cukup pasang "Command Line Tools" dari installer PostgreSQL.
2. Di Supabase, klik **Connect** di atas dashboard → pilih **Session pooler** → salin connection string, ganti `[YOUR-PASSWORD]` dengan password database.
3. Tambahkan ke `.env.local`:

   ```
   SUPABASE_DB_URL=postgresql://postgres.xxxx:PASSWORD@aws-0-xxx.pooler.supabase.com:5432/postgres
   ```

Setelah itu `npm run backup` juga membuat `public-schema-dan-data.sql`. Kalau muncul *server version mismatch*, versi `pg_dump` lebih lama dari database; pasang versi yang lebih baru.

## Memulihkan

- **Dari `public-schema-dan-data.sql`**: ke project Supabase baru/kosong, jalankan `psql "<SUPABASE_DB_URL>" -f public-schema-dan-data.sql`. Akun login dibuat ulang di **Authentication → Users**.
- **Dari file JSON**: data bisa dibuka dan dibaca di editor teks. Untuk mengembalikannya ke database perlu skrip impor; minta dibuatkan bila suatu saat dibutuhkan.
