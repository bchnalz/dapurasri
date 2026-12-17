// Daftar semua tabel yang ikut di tombol "Backup data" (menu Akun).
// Tambahkan tabel baru di sini. tests/backup.test.js gagal kalau ada tabel yang dipakai
// aplikasi atau dibuat di supabase/*.sql tapi lupa dimasukkan.
// order: kolom untuk mengurutkan saat mengambil per halaman (default: id).
export const BACKUP_TABLES = [
  { name: 'products' },
  { name: 'purchase_categories' },
  { name: 'payment_methods' },
  { name: 'customers' },
  { name: 'employees' },
  { name: 'sales_transactions' },
  { name: 'sales_details' },
  { name: 'purchase_transactions' },
  { name: 'orders' },
  { name: 'order_items' },
  { name: 'wage_steps' },
  { name: 'wage_rates' },
  { name: 'work_jobs' },
  { name: 'work_job_workers', order: ['job_id', 'employee_id'] },
  { name: 'wage_payouts' },
  { name: 'wage_payout_lines', order: ['payout_id', 'employee_id'] },
]

// Ubah nilai Supabase jadi isi sel Excel: objek/array jadi teks JSON supaya tidak hilang.
export function toCell(value) {
  if (value === null || value === undefined) return null
  if (typeof value === 'object') return JSON.stringify(value)
  return value
}

// Gabungan semua nama kolom, urut sesuai kemunculan pertama.
export function columnsOf(rows) {
  const cols = []
  const seen = new Set()
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key)
        cols.push(key)
      }
    }
  }
  return cols
}
