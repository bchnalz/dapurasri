import { supabase } from '@/lib/supabase'
import { BACKUP_TABLES, columnsOf, toCell } from '@/lib/backupTables'

const PAGE_SIZE = 1000 // batas baris per permintaan di Supabase

async function fetchAllRows({ name, order = ['id'] }) {
  const { count, error: countError } = await supabase.from(name).select('*', { count: 'exact', head: true })
  if (countError) throw countError

  let ordered = true
  const rows = []
  while (rows.length < count) {
    let query = supabase.from(name).select('*')
    if (ordered) for (const col of order) query = query.order(col)
    const { data, error } = await query.range(rows.length, rows.length + PAGE_SIZE - 1)
    if (error) {
      // Tabel tanpa kolom id: ambil tanpa urutan, jumlahnya tetap dicek di bawah.
      if (ordered && error.code === '42703' && rows.length === 0) {
        ordered = false
        continue
      }
      throw error
    }
    if (!data.length) break
    rows.push(...data)
  }
  if (rows.length !== count) {
    throw new Error(`jumlah baris tidak cocok (dapat ${rows.length}, seharusnya ${count}); coba lagi`)
  }
  return rows
}

function describeError(error) {
  if (error?.code === '42P01' || error?.code === 'PGRST205') return 'tabel belum ada di database'
  return error?.message || String(error)
}

// Ambil semua tabel lalu unduh sebagai satu file Excel (satu sheet per tabel).
// onProgress(n, total) dipanggil setiap satu tabel selesai.
export async function downloadBackup({ email, onProgress } = {}) {
  const results = []
  for (const [i, table] of BACKUP_TABLES.entries()) {
    try {
      results.push({ name: table.name, rows: await fetchAllRows(table) })
    } catch (error) {
      results.push({ name: table.name, error: describeError(error) })
    }
    onProgress?.(i + 1, BACKUP_TABLES.length)
  }

  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  const now = new Date()
  const summary = wb.addWorksheet('Ringkasan')
  summary.columns = [
    { header: 'Tabel', key: 'name', width: 26 },
    { header: 'Jumlah baris', key: 'count', width: 14 },
    { header: 'Status', key: 'status', width: 48 },
  ]
  for (const r of results) {
    summary.addRow({ name: r.name, count: r.rows?.length ?? null, status: r.error ? `GAGAL: ${r.error}` : 'OK' })
  }
  summary.addRow({})
  summary.addRow({ name: 'Dibuat', status: now.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB' })
  if (email) summary.addRow({ name: 'Oleh', status: email })
  summary.getRow(1).font = { bold: true }

  for (const r of results) {
    if (!r.rows) continue
    const ws = wb.addWorksheet(r.name.slice(0, 31))
    const cols = columnsOf(r.rows)
    ws.columns = cols.map((c) => ({ header: c, key: c, width: Math.min(40, Math.max(12, c.length + 2)) }))
    for (const row of r.rows) ws.addRow(Object.fromEntries(cols.map((c) => [c, toCell(row[c])])))
    ws.getRow(1).font = { bold: true }
    ws.views = [{ state: 'frozen', ySplit: 1 }]
  }

  const stamp = now.toLocaleString('sv-SE', { timeZone: 'Asia/Jakarta' }).replace(' ', '_').replace(/:/g, '').slice(0, 15)
  const filename = `backup-dapurasri-${stamp}.xlsx`
  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)

  const failed = results.filter((r) => r.error)
  const total = results.reduce((s, r) => s + (r.rows?.length ?? 0), 0)
  return { filename, total, failed }
}
