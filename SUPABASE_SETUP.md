# Supabase setup for Dapurasri

## Create tables and RLS

1. Open your [Supabase project](https://supabase.com/dashboard) → **SQL Editor**.
2. Click **New query**.
3. Copy the contents of `supabase/schema.sql` and paste into the editor.
4. Click **Run** (or Ctrl+Enter).

This creates:

- `products` – product master (name, price, unit)
- `purchase_categories` – purchase category master
- `sales_transactions` – sales header (transaction_no, transaction_date, total)
- `sales_details` – sales line items (product, quantity, unit_price, subtotal)
- `purchase_transactions` – purchase lines (category, description, amount, transaction_date)

Plus indexes and RLS policies so authenticated users have full access.

## Unique sales transaction numbers (required for sales)

To avoid duplicate or failed sales entries when multiple users save at once, run the transaction-number generator:

1. In SQL Editor, open a **New query**.
2. Copy the contents of `supabase/generate_sales_transaction_no.sql` and run it.

This creates the `generate_sales_transaction_no(date)` function. The app calls it via RPC to get a unique `INV-YYYYMMDD-NNN` number per day (advisory lock ensures no collisions).

## Payment methods (optional but recommended)

To use payment method selection in sales and purchase dialogs:

1. In SQL Editor, open a **New query**.
2. Copy the contents of `supabase/payment_methods_migration.sql` and run it.

This creates the `payment_methods` table and adds `payment_method_id` to `sales_transactions` and `purchase_transactions`. Then add payment methods via **Master → Metode Pembayaran** in the app.

## Auth users

- Go to **Authentication** → **Users** → **Add user** (email + password) to create an admin.
- Use that email/password to log in to the app.

## Upah produksi (fee pegawai per kg)

1. Jalankan `supabase/wages_migration.sql` di SQL Editor. Ini membuat tabel pegawai, tarif (step 1 Rp 15.000, step 2 Rp 20.000, step 3 Rp 25.000 per kg mulai 1 Jan 2026), catatan kerja, pembayaran upah, dan kategori pengeluaran "Upah produksi".
2. (Opsional) Impor data Jan–Mar 2026: jalankan `supabase/seed/upah-2026-q1.sql`. Pegawai dibuat dengan nama A, B, F; ganti namanya dan isi nomor HP di Master → Pegawai. Impor dilewati kalau sudah ada catatan kerja di Jan–Mar 2026.
3. Aturan: fee per orang = kg pekerjaan × tarif step ÷ jumlah pegawai di pekerjaan itu. `npm test` mencocokkan hitungan aplikasi dengan total pemilik (Jan Rp 3.537.500, Feb Rp 6.322.250, Mar Rp 746.500).
4. Penting: data upah memakai aturan akses yang sama dengan tabel lain (semua user yang login). Matikan pendaftaran akun baru di Supabase (Authentication → Sign In / Providers → Email → "Allow new users to sign up") supaya orang luar tidak bisa mendaftar lalu melihat data.

Kalau data di `supabase/seed/upah-2026-q1.json` diubah, buat ulang SQL-nya dengan `node scripts/gen-wages-seed.mjs`.

### Step tambahan (Frozen, dll.)

Jalankan `supabase/wage_steps_migration.sql` setelah `wages_migration.sql`. Daftar step pindah ke tabel `wage_steps`, ditambah step 4 **Frozen** Rp 2.000/kg mulai 1 Jan 2026. (Kalau versi lama file ini sudah pernah dijalankan, jalankan lagi: tanggalnya ikut diperbaiki.) Step lain bisa ditambah atau diganti namanya dari Master → Tarif upah → Tambah step / Ubah.

### Satuan per step (Frozen per kotak)

Jalankan `supabase/wage_steps_unit_migration.sql` setelah `wage_steps_migration.sql`. Tiap step punya satuan sendiri (bawaan kg); Frozen menjadi **per kotak**. Satuan bisa diganti di Master → Tarif upah → Ubah.
