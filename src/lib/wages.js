// Perhitungan upah produksi (fee per kg).
//
// Aturan pemilik (handoff Jan–Mar 2026):
//   fee per orang = kg pekerjaan × tarif step ÷ jumlah pegawai di pekerjaan itu
// kg yang dipakai adalah kg pekerjaannya, bukan dijumlahkan per pegawai. Tarif yang dipakai
// adalah tarif step dengan tanggal berlaku terbaru yang tidak melewati tanggal pekerjaan.
//
// Supaya total cocok sampai rupiah, bagian tiap orang disimpan sebagai pecahan
// (pembilang per jumlah pegawai) dan baru dibulatkan sekali, per orang per periode.
// Modul ini tanpa dependensi supaya bisa dites dengan `node --test`.

// Daftar step bawaan; daftar sebenarnya diambil dari tabel wage_steps.
export const DEFAULT_STEPS = [
  { step: 1, label: 'Bikin bumbu' },
  { step: 2, label: 'Bumbui + jemur' },
  { step: 3, label: 'Goreng + packing' },
]

export function stepLabel(step, steps = DEFAULT_STEPS) {
  return steps.find((s) => Number(s.step) === Number(step))?.label ?? `Step ${step}`
}

// Satuan tarif step ('kg', 'kotak', ...). Kolom work_jobs.kg menyimpan jumlah dalam satuan ini.
export function stepUnit(step, steps = DEFAULT_STEPS) {
  return steps.find((s) => Number(s.step) === Number(step))?.unit || 'kg'
}

// Nomor step berikutnya untuk step baru.
export const nextStepNumber = (steps) => steps.reduce((m, s) => Math.max(m, Number(s.step)), 0) + 1

const gramsToKg = (obj) => Object.fromEntries(Object.entries(obj).map(([k, g]) => [k, g / 1000]))

const toGrams = (kg) => Math.round(Number(kg) * 1000)
const toCents = (rp) => Math.round(Number(rp) * 100)

// Tarif per kg (Rupiah) untuk satu step pada tanggal 'yyyy-MM-dd', atau null bila belum ada.
export function rateFor(rates, step, date) {
  let best = null
  for (const r of rates) {
    if (Number(r.step) !== Number(step) || r.effective_from > date) continue
    if (!best || r.effective_from > best.effective_from) best = r
  }
  return best ? Number(best.rate_per_kg) : null
}

// Pecahan rupiah: { [jumlahPegawai]: pembilang } dengan nilai = pembilang / (100000 × jumlahPegawai).
// (gram × sen = rupiah × 100000.)
function addShare(frac, grams, cents, n) {
  frac[n] = (frac[n] ?? 0) + grams * cents
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a)

function fracValue(frac) {
  return Object.entries(frac).reduce((s, [n, num]) => s + num / (100000 * Number(n)), 0)
}

// Dibulatkan ke rupiah terdekat (setengah ke atas) tanpa galat pembulatan desimal.
function fracRound(frac) {
  const ns = Object.keys(frac).map(Number)
  if (ns.length === 0) return 0
  const lcm = ns.reduce((a, b) => (a * b) / gcd(a, b), 1)
  const den = 100000 * lcm
  const num = ns.reduce((s, n) => s + frac[n] * (lcm / n), 0)
  return Math.floor((2 * num + den) / (2 * den))
}

// Fee satu pekerjaan. job: { work_date, step, kg, employee_ids: [] }
export function jobFee(job, rates) {
  const rate = rateFor(rates, job.step, job.work_date)
  const n = job.employee_ids?.length ?? 0
  if (rate == null || n === 0) return { rate, total: 0, perWorker: 0, missingRate: rate == null }
  const total = Number(job.kg) * rate
  return { rate, total, perWorker: total / n, missingRate: false }
}

// Rekap sekumpulan pekerjaan per pegawai.
// Hasil: { byEmployee: { [id]: { amount, exact, kg: {[step]: kg}, jobs } }, total, exactTotal, kg: {[step]: kg}, missingRate }
// amount = dibulatkan per orang; total = jumlah amount (yang benar-benar dibayar);
// exactTotal = kg × tarif tanpa pembulatan.
export function summarize(jobs, rates) {
  const byEmployee = {}
  const totalFrac = {}
  const kg = {}
  let missingRate = false

  for (const job of jobs) {
    const rate = rateFor(rates, job.step, job.work_date)
    const ids = job.employee_ids ?? []
    const grams = toGrams(job.kg)
    kg[job.step] = (kg[job.step] ?? 0) + grams
    if (rate == null) {
      missingRate = true
      continue
    }
    if (ids.length === 0) continue
    const cents = toCents(rate)
    addShare(totalFrac, grams, cents, 1)
    for (const id of ids) {
      const e = (byEmployee[id] ??= { frac: {}, kg: {}, jobs: 0 })
      addShare(e.frac, grams, cents, ids.length)
      e.kg[job.step] = (e.kg[job.step] ?? 0) + grams
      e.jobs += 1
    }
  }

  const out = {}
  let total = 0
  for (const [id, e] of Object.entries(byEmployee)) {
    const amount = fracRound(e.frac)
    total += amount
    out[id] = {
      amount,
      exact: fracValue(e.frac),
      jobs: e.jobs,
      kg: gramsToKg(e.kg),
    }
  }
  return {
    byEmployee: out,
    total,
    exactTotal: fracValue(totalFrac),
    kg: gramsToKg(kg),
    missingRate,
  }
}

// --- Periode (tanggal sebagai string 'yyyy-MM-dd', tanpa zona waktu) ---

const pad = (n) => String(n).padStart(2, '0')
const toISO = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const fromISO = (s) => new Date(`${s}T00:00:00Z`)

export function addDays(date, days) {
  const d = fromISO(date)
  d.setUTCDate(d.getUTCDate() + days)
  return toISO(d)
}

// Minggu dimulai Senin.
export function weekRange(date) {
  const d = fromISO(date)
  const offset = (d.getUTCDay() + 6) % 7
  const start = addDays(date, -offset)
  return { start, end: addDays(start, 6) }
}

export function monthRange(date) {
  const [y, m] = date.split('-').map(Number)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(last)}` }
}

export function shiftRange(mode, range, dir) {
  if (mode === 'week') return weekRange(addDays(range.start, 7 * dir))
  const [y, m] = range.start.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + dir, 1))
  return monthRange(toISO(d))
}

export function formatRp(v) {
  return `Rp ${Math.round(Number(v) || 0).toLocaleString('id-ID')}`
}

export function formatKg(v) {
  return formatQty(v, 'kg')
}

export function formatQty(v, unit = 'kg') {
  return `${(Number(v) || 0).toLocaleString('id-ID', { maximumFractionDigits: 3 })} ${unit}`
}

// --- Slip WhatsApp ---

// 08xx / +62xx / 62xx → 62xx (format wa.me). null bila kosong.
export function waNumber(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  return digits
}

// Rincian slip satu pegawai: baris per pekerjaan (urut tanggal) dan total yang dibayar.
export function slipData({ employeeId, jobs, rates, steps = DEFAULT_STEPS }) {
  const mine = jobs
    .filter((j) => j.employee_ids?.includes(employeeId))
    .sort((a, b) => (a.work_date === b.work_date ? a.step - b.step : a.work_date < b.work_date ? -1 : 1))
  const lines = mine.map((j) => {
    const fee = jobFee(j, rates)
    return {
      date: j.work_date,
      step: Number(j.step),
      label: stepLabel(j.step, steps),
      qty: Number(j.kg),
      unit: stepUnit(j.step, steps),
      rate: fee.rate,
      workers: j.employee_ids.length,
      fee: fee.perWorker,
    }
  })
  const total = summarize(mine, rates).byEmployee[employeeId]?.amount ?? 0
  return { lines, total }
}

// Teks slip untuk WhatsApp. dateText: (yyyy-MM-dd) => teks tanggal pendek.
export function buildSlip({ name, employeeId, periodText, jobs, rates, steps = DEFAULT_STEPS, dateText }) {
  const { lines, total } = slipData({ employeeId, jobs, rates, steps })
  return [
    `*Slip upah produksi*`,
    `${name} · ${periodText}`,
    '',
    ...lines.map(
      (l) => `• ${dateText(l.date)} ${l.label} ${formatQty(l.qty, l.unit)}${l.workers > 1 ? ` ÷ ${l.workers} org` : ''}: ${formatRp(l.fee)}`
    ),
    '',
    `*Total: ${formatRp(total)}*`,
  ].join('\n')
}

// --- Input angka gaya Indonesia ---

// Berat: "1,05" atau "1.05" → 1.05. Kalau ada koma, titik dianggap pemisah ribuan.
// Hasil NaN bila bukan angka.
export function parseDecimal(text) {
  let s = String(text ?? '').trim().replace(/\s/g, '')
  if (s === '') return NaN
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? Number(s) : NaN
}

// Rupiah: "15.000", "15000", "Rp 15.000" → 15000. Koma dianggap desimal sen.
export function parseRupiah(text) {
  const s = String(text ?? '').replace(/[^\d,]/g, '').replace(',', '.')
  return s === '' ? NaN : Number(s)
}

// Hanya izinkan karakter angka, koma, dan titik saat mengetik.
export const cleanDecimalInput = (text) => String(text ?? '').replace(/[^\d.,]/g, '')
