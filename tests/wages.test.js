// Jalankan: npm test
// Mencocokkan hitungan aplikasi dengan angka final pemilik untuk Jan–Mar 2026.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { summarize, jobFee, rateFor, weekRange, monthRange, shiftRange } from '../src/lib/wages.js'

const data = JSON.parse(readFileSync(new URL('../supabase/seed/upah-2026-q1.json', import.meta.url)))
const jobs = data.jobs.map((j) => ({ work_date: j.date, step: j.step, kg: j.kg, employee_ids: j.workers }))

for (const [month, expected] of Object.entries(data.expected)) {
  test(`total upah ${month} sama dengan hitungan pemilik`, () => {
    const s = summarize(jobs.filter((j) => j.work_date.startsWith(month)), data.rates)
    assert.equal(s.missingRate, false)
    for (const name of data.employees) {
      assert.equal(s.byEmployee[name]?.amount ?? 0, expected[name], `${month} ${name}`)
    }
    assert.equal(Math.round(s.exactTotal * 100) / 100, expected.total)
  })
}

test('volume kg per step sesuai handoff', () => {
  const kg = (m) => summarize(jobs.filter((j) => j.work_date.startsWith(m)), data.rates).kg
  assert.deepEqual(kg('2026-01'), { 1: 75, 2: 75, 3: 36.5 })
  assert.deepEqual(kg('2026-02'), { 1: 70.85, 2: 70.85, 3: 153.7 })
  assert.deepEqual(kg('2026-03'), { 1: 17.4, 2: 17.4, 3: 5.5 })
})

test('step 3 dibagi rata: 5 kg oleh 3 orang = Rp 41.667 per orang', () => {
  const job = { work_date: '2026-02-02', step: 3, kg: 5, employee_ids: ['A', 'B', 'F'] }
  assert.equal(jobFee(job, data.rates).total, 125000)
  assert.equal(summarize([job], data.rates).byEmployee.A.amount, 41667)
})

test('tarif mengikuti tanggal berlaku', () => {
  const rates = [...data.rates, { step: 3, rate_per_kg: 30000, effective_from: '2026-04-01' }]
  assert.equal(rateFor(rates, 3, '2026-03-31'), 25000)
  assert.equal(rateFor(rates, 3, '2026-04-01'), 30000)
  assert.equal(rateFor(rates, 1, '2025-12-31'), null)
  const s = summarize([{ work_date: '2025-12-31', step: 1, kg: 1, employee_ids: ['A'] }], rates)
  assert.equal(s.missingRate, true)
})

test('periode minggu (Senin–Minggu) dan bulan', () => {
  assert.deepEqual(weekRange('2026-02-01'), { start: '2026-01-26', end: '2026-02-01' })
  assert.deepEqual(weekRange('2026-02-02'), { start: '2026-02-02', end: '2026-02-08' })
  assert.deepEqual(monthRange('2026-02-14'), { start: '2026-02-01', end: '2026-02-28' })
  assert.deepEqual(shiftRange('month', monthRange('2026-01-10'), 1), { start: '2026-02-01', end: '2026-02-28' })
  assert.deepEqual(shiftRange('week', weekRange('2026-02-02'), -1), { start: '2026-01-26', end: '2026-02-01' })
})

test('slip WA berisi rincian dan total yang sama dengan rekap', async () => {
  const { buildSlip, waNumber } = await import('../src/lib/wages.js')
  const feb = jobs.filter((j) => j.work_date.startsWith('2026-02'))
  const slip = buildSlip({ name: 'F', employeeId: 'F', periodText: 'Februari 2026', jobs: feb, rates: data.rates, dateText: (d) => d })
  assert.match(slip, /Total: Rp 1\.471\.958/)
  assert.match(slip, /2026-02-02 Goreng \+ packing 5 kg ÷ 3 org: Rp 41\.667/)
  assert.equal(waNumber('0812-3456 789'), '628123456789')
  assert.equal(waNumber('+62 812'), '62812')
  assert.equal(waNumber(''), null)
})

test('input angka gaya Indonesia', async () => {
  const { parseDecimal, parseRupiah } = await import('../src/lib/wages.js')
  assert.equal(parseDecimal('1,05'), 1.05)
  assert.equal(parseDecimal('1.05'), 1.05)
  assert.equal(parseDecimal('4'), 4)
  assert.equal(parseDecimal('1.125,5'), 1125.5)
  assert.equal(parseDecimal(',5'), 0.5)
  assert.ok(Number.isNaN(parseDecimal('')))
  assert.ok(Number.isNaN(parseDecimal('1,2,3')))
  assert.equal(parseRupiah('15.000'), 15000)
  assert.equal(parseRupiah('Rp 22.500'), 22500)
  assert.equal(parseRupiah('15000'), 15000)
})

test('step tambahan (Frozen) dihitung dengan aturan yang sama', async () => {
  const { nextStepNumber, stepLabel } = await import('../src/lib/wages.js')
  const steps = [{ step: 1, label: 'Bikin bumbu' }, { step: 2, label: 'Bumbui + jemur' }, { step: 3, label: 'Goreng + packing' }]
  assert.equal(nextStepNumber(steps), 4)
  assert.equal(stepLabel(4, [...steps, { step: 4, label: 'Frozen' }]), 'Frozen')
  const rates = [...data.rates, { step: 4, rate_per_kg: 2000, effective_from: '2026-01-01' }]
  const s = summarize([{ work_date: '2026-12-18', step: 4, kg: 10, employee_ids: ['A', 'B'] }], rates)
  assert.equal(s.byEmployee.A.amount, 10000)
  assert.deepEqual(s.kg, { 4: 10 })
  // Tidak mengubah Jan–Mar.
  const jan = summarize(jobs.filter((j) => j.work_date.startsWith('2026-01')), rates)
  assert.equal(jan.byEmployee.A.amount, 1416667)
})

test('satuan per step dan data slip', async () => {
  const { stepUnit, formatQty, slipData, buildSlip } = await import('../src/lib/wages.js')
  const steps = [{ step: 3, label: 'Goreng + packing', unit: 'kg' }, { step: 4, label: 'Frozen', unit: 'kotak' }]
  assert.equal(stepUnit(4, steps), 'kotak')
  assert.equal(stepUnit(1), 'kg')
  assert.equal(formatQty(12, 'kotak'), '12 kotak')
  const rates = [...data.rates, { step: 4, rate_per_kg: 2000, effective_from: '2026-01-01' }]
  const js = [
    { work_date: '2026-03-02', step: 4, kg: 30, employee_ids: ['A', 'F'] },
    { work_date: '2026-03-01', step: 3, kg: 5, employee_ids: ['A', 'B', 'F'] },
  ]
  const d = slipData({ employeeId: 'A', jobs: js, rates, steps })
  assert.equal(d.lines[0].date, '2026-03-01')
  assert.deepEqual(d.lines[1], { date: '2026-03-02', step: 4, label: 'Frozen', qty: 30, unit: 'kotak', rate: 2000, workers: 2, fee: 30000 })
  assert.equal(d.total, 71667)
  assert.match(buildSlip({ name: 'A', employeeId: 'A', periodText: 'x', jobs: js, rates, steps, dateText: (s) => s }), /Frozen 30 kotak ÷ 2 org: Rp 30\.000/)
})
