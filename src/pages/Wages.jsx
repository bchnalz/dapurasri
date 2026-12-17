import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { id as localeId } from 'date-fns/locale'
import { toast } from 'sonner'
import { ChevronLeft, ChevronRight, FileText, Lock, Plus, Settings, Trash2, Wallet } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { DEFAULT_STEPS, formatQty, waNumber, formatRp, jobFee, monthRange, shiftRange, stepLabel, stepUnit, summarize, weekRange } from '@/lib/wages'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { FabButton, FabDock, FabSpacer } from '@/components/common/Fab'
import { PageSkeleton } from '@/components/common/LoadingSpinner'
import { PageHeader } from '@/components/common/PageHeader'
import { JobDialog } from './Wages/JobDialog'
import { PayoutDialog } from './Wages/PayoutDialog'

const today = () => format(new Date(), 'yyyy-MM-dd')
const d = (s) => new Date(`${s}T00:00:00`)
const fmt = (s, f) => format(d(s), f, { locale: localeId })

function rangeLabel(mode, { start, end }) {
  if (mode === 'month') return fmt(start, 'MMMM yyyy')
  if (start === end) return fmt(start, 'd MMM yyyy')
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)
  return `${fmt(start, sameMonth ? 'd' : 'd MMM')}–${fmt(end, 'd MMM yyyy')}`
}

const STEP_TONES = ['bg-madu text-madu-700', 'bg-blush text-salmon-700', 'bg-mint text-teal', 'bg-teal-50 text-teal']
const stepTone = (step) => STEP_TONES[(Number(step) - 1) % STEP_TONES.length]

export default function Wages() {
  const [mode, setMode] = useState('week')
  const [range, setRange] = useState(() => weekRange(today()))
  const [employees, setEmployees] = useState([])
  const [rates, setRates] = useState([])
  const [steps, setSteps] = useState(DEFAULT_STEPS)
  const [jobs, setJobs] = useState([])
  const [payouts, setPayouts] = useState([])
  const [loadedKey, setLoadedKey] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [jobDialog, setJobDialog] = useState({ open: false, job: null, key: 0 })
  const [payout, setPayout] = useState({ open: false, key: 0 })
  const [deleteJob, setDeleteJob] = useState(null)
  const [cancelPayout, setCancelPayout] = useState(null)

  const rangeKey = `${range.start}|${range.end}`
  const loading = loadedKey !== rangeKey
  const load = () => setReloadKey((k) => k + 1)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase.from('employees').select('*').order('name'),
      supabase.from('wage_rates').select('*'),
      supabase.from('wage_steps').select('*').order('step'),
      supabase
        .from('work_jobs')
        .select('*, work_job_workers(employee_id)')
        .gte('work_date', range.start)
        .lte('work_date', range.end)
        .order('work_date', { ascending: false })
        .order('step'),
      supabase
        .from('wage_payouts')
        .select('*, wage_payout_lines(employee_id, amount)')
        .lte('period_start', range.end)
        .gte('period_end', range.start)
        .order('period_start'),
    ]).then(([emp, rt, st, jb, po]) => {
      if (cancelled) return
      const err = emp.error || rt.error || jb.error || po.error
      if (err) toast.error(err.message)
      setEmployees(emp.data ?? [])
      setRates(rt.data ?? [])
      // Sebelum migrasi wage_steps dijalankan, pakai 3 step bawaan.
      if (!st.error && st.data?.length) setSteps(st.data)
      setJobs((jb.data ?? []).map((j) => ({ ...j, employee_ids: j.work_job_workers.map((w) => w.employee_id) })))
      setPayouts(po.data ?? [])
      setLoadedKey(`${range.start}|${range.end}`)
    })
    return () => {
      cancelled = true
    }
  }, [range, reloadKey])

  const nameOf = useMemo(() => Object.fromEntries(employees.map((e) => [e.id, e.name])), [employees])
  const summary = useMemo(() => summarize(jobs, rates), [jobs, rates])
  const people = useMemo(
    () =>
      Object.entries(summary.byEmployee)
        .map(([id, s]) => ({ id, name: nameOf[id] ?? '?', ...s }))
        .sort((a, b) => b.amount - a.amount),
    [summary, nameOf]
  )
  const byDate = useMemo(() => {
    const groups = []
    for (const j of jobs) {
      const last = groups[groups.length - 1]
      if (last?.date === j.work_date) last.jobs.push(j)
      else groups.push({ date: j.work_date, jobs: [j] })
    }
    return groups
  }, [jobs])

  const isPaid = (date) => payouts.some((p) => date >= p.period_start && date <= p.period_end)
  const canPay = payouts.length === 0 && summary.total > 0 && !summary.missingRate

  function changeMode(next) {
    if (!next || next === mode) return
    setMode(next)
    if (next === 'week') setRange(weekRange(range.start))
    else if (next === 'month') setRange(monthRange(range.start))
  }

  function setCustom(patch) {
    setRange((r) => {
      const n = { ...r, ...patch }
      return n.start > n.end ? (patch.start ? { start: n.start, end: n.start } : { start: n.end, end: n.end }) : n
    })
  }

  const [slipBusy, setSlipBusy] = useState(null)

  // Slip PDF: di HP dibagikan lewat menu share (pilih WhatsApp); di komputer diunduh
  // lalu WhatsApp dibuka ke nomor pegawai supaya PDF tinggal dilampirkan.
  async function sendSlip(person) {
    setSlipBusy(person.id)
    try {
      const { makeSlipPdf } = await import('@/lib/slipPdf')
      const periodText = rangeLabel(mode, range)
      const { blob, fileName, total } = await makeSlipPdf({
        name: person.name,
        employeeId: person.id,
        periodText,
        jobs,
        rates,
        steps,
        dateText: (s) => fmt(s, 'EEE, d MMM'),
        printedText: format(new Date(), 'd MMMM yyyy', { locale: localeId }),
      })
      const text = `Slip upah ${person.name}, periode ${periodText}. Total ${formatRp(total)}.`
      const file = new File([blob], fileName, { type: 'application/pdf' })
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: fileName, text })
        } catch (err) {
          if (err?.name !== 'AbortError') throw err
        }
        return
      }
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      const emp = employees.find((e) => e.id === person.id)
      window.open(`https://wa.me/${waNumber(emp?.phone) ?? ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
      toast.success('PDF terunduh. Lampirkan di chat WhatsApp yang terbuka.')
    } catch (err) {
      toast.error(`Gagal membuat slip: ${err?.message ?? err}`)
    } finally {
      setSlipBusy(null)
    }
  }


  async function confirmDeleteJob() {
    const { error } = await supabase.from('work_jobs').delete().eq('id', deleteJob.id)
    if (error) toast.error(error.message)
    else {
      toast.success('Pekerjaan dihapus')
      load()
    }
    setDeleteJob(null)
  }

  async function confirmCancelPayout() {
    const { error } = await supabase.rpc('cancel_wage_payout', { p_payout_id: cancelPayout.id })
    if (error) toast.error(error.message)
    else {
      toast.success('Pembayaran dibatalkan, pengeluarannya ikut dihapus')
      load()
    }
    setCancelPayout(null)
  }

  const openNew = () => setJobDialog((s) => ({ open: true, job: null, key: s.key + 1 }))
  const defaultDate = today() >= range.start && today() <= range.end ? today() : range.start

  return (
    <div>
      <PageHeader
        title="Upah produksi"
        subtitle="Fee per kg atau per kotak tiap step, dibagi rata ke yang mengerjakan."
        actions={
          <>
            <Link
              to="/master/wage-rates"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-input bg-card px-4 text-sm font-semibold transition-colors hover:bg-mint-50"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              Atur tarif
            </Link>
            <Button className="hidden lg:inline-flex" onClick={openNew}>
              <Plus className="h-4 w-4" />
              Catat pekerjaan
            </Button>
          </>
        }
      />

      <div className="animate-card-in mb-5 flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup type="single" variant="outline" value={mode} onValueChange={changeMode} aria-label="Periode">
          <ToggleGroupItem value="week">Minggu</ToggleGroupItem>
          <ToggleGroupItem value="month">Bulan</ToggleGroupItem>
          <ToggleGroupItem value="custom">Pilih tanggal</ToggleGroupItem>
        </ToggleGroup>
        {mode === 'custom' ? (
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 sm:w-auto">
            <DatePicker value={range.start} onChange={(v) => setCustom({ start: v })} />
            <span className="text-sm text-muted-foreground">s/d</span>
            <DatePicker value={range.end} onChange={(v) => setCustom({ end: v })} />
          </div>
        ) : (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" aria-label="Periode sebelumnya" onClick={() => setRange((r) => shiftRange(mode, r, -1))}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <span className="min-w-36 text-center text-sm font-bold text-teal">{rangeLabel(mode, range)}</span>
            <Button variant="ghost" size="icon" aria-label="Periode berikutnya" onClick={() => setRange((r) => shiftRange(mode, r, 1))}>
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
        )}
      </div>

      {loading ? (
        <PageSkeleton rows={4} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
          <div className="space-y-5">
            <section className="card animate-card-in p-5">
              <h2 className="label-caps">Total upah</h2>
              <p className="mt-1 text-3xl font-extrabold tabular-nums text-teal">{formatRp(summary.total)}</p>
              {Math.abs(summary.exactTotal - summary.total) >= 0.5 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Jumlah × tarif = {formatRp(summary.exactTotal)}. Selisih karena fee tiap orang dibulatkan ke rupiah terdekat.
                </p>
              )}
              <p className="mt-1 text-sm text-muted-foreground">
                {Object.keys(summary.kg).length === 0
                  ? 'Belum ada pekerjaan.'
                  : Object.entries(summary.kg)
                      .map(([st, kg]) => `${stepLabel(st, steps)} ${formatQty(kg, stepUnit(st, steps))}`)
                      .join(' · ')}
              </p>
              {summary.missingRate && (
                <p className="mt-3 rounded-xl bg-pengeluaran-soft p-3 text-sm text-pengeluaran">
                  Ada pekerjaan tanpa tarif di tanggalnya. Atur di <Link className="font-semibold underline" to="/master/wage-rates">Tarif upah</Link>.
                </p>
              )}

              {payouts.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {payouts.map((p) => (
                    <li key={p.id} className="flex items-center gap-2 rounded-xl bg-pemasukan-soft py-1 pl-3 pr-1 text-sm text-pemasukan">
                      <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        Dibayar {formatRp(p.total)} untuk {fmt(p.period_start, 'd MMM')}–{fmt(p.period_end, 'd MMM')}
                      </span>
                      <Button variant="ghost" size="sm" onClick={() => setCancelPayout(p)}>Batalkan</Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <Button className="mt-4 w-full" variant="accent" disabled={!canPay} onClick={() => setPayout((s) => ({ open: true, key: s.key + 1 }))}>
                  <Wallet className="h-4 w-4" />
                  Catat pembayaran
                </Button>
              )}
            </section>

            <section className="card animate-card-in overflow-hidden" style={{ animationDelay: '60ms' }}>
              <h2 className="label-caps px-5 pt-4">Per pegawai</h2>
              {people.length === 0 ? (
                <p className="px-5 py-6 text-sm text-muted-foreground">Belum ada pekerjaan di periode ini.</p>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {people.map((p) => (
                    <li key={p.id} className="px-5 py-3">
                      {/* Baris atas: inisial, nama (boleh 2 baris), total, tombol slip. */}
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mint font-bold text-teal">
                          {p.name[0]?.toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 font-semibold leading-snug">{p.name}</span>
                          <span className="block font-bold tabular-nums text-teal">{formatRp(p.amount)}</span>
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          className="shrink-0 px-3 text-pemasukan"
                          aria-label={`Kirim slip PDF ke ${p.name}`}
                          disabled={slipBusy === p.id}
                          onClick={() => sendSlip(p)}
                        >
                          <FileText className="h-4 w-4" />
                          Slip
                        </Button>
                      </div>
                      {/* Rincian per step sebagai chip selebar kartu. */}
                      <div className="mt-2 flex flex-wrap gap-1.5 pl-[3.25rem]">
                        {Object.keys(p.kg)
                          .filter((s) => p.kg[s] > 0)
                          .map((s) => (
                            <span key={s} className={`chip whitespace-nowrap ${stepTone(s)}`}>
                              {stepLabel(s, steps)} · {formatQty(p.kg[s], stepUnit(s, steps))}
                            </span>
                          ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="animate-card-in space-y-4" style={{ animationDelay: '100ms' }}>
            <h2 className="label-caps">Catatan kerja</h2>
            {byDate.length === 0 && (
              <div className="card p-6 text-center text-sm text-muted-foreground">
                Belum ada catatan. Tekan <span className="font-semibold">Catat</span> untuk menambah pekerjaan.
              </div>
            )}
            {byDate.map((g) => {
              const locked = isPaid(g.date)
              return (
                <div key={g.date} className="card overflow-hidden">
                  <h3 className="flex items-center justify-between bg-table-header px-4 py-2 text-sm font-bold text-teal">
                    {fmt(g.date, 'EEEE, d MMM')}
                    {locked && <Lock className="h-4 w-4" aria-label="Sudah dibayar" />}
                  </h3>
                  <ul className="divide-y divide-border">
                    {g.jobs.map((j) => {
                      const fee = jobFee(j, rates)
                      return (
                        <li key={j.id} className="flex items-center gap-2 py-2 pl-4 pr-1.5">
                          <button
                            type="button"
                            disabled={locked}
                            className="min-w-0 flex-1 text-left disabled:cursor-default"
                            onClick={() => setJobDialog((s) => ({ open: true, job: j, key: s.key + 1 }))}
                            aria-label={`Edit ${stepLabel(j.step, steps)} ${formatQty(j.kg, stepUnit(j.step, steps))}`}
                          >
                            <span className="flex flex-wrap items-center gap-2">
                              <span className={`chip ${stepTone(j.step)}`}>{stepLabel(j.step, steps)}</span>
                              <span className="font-semibold tabular-nums">{formatQty(j.kg, stepUnit(j.step, steps))}</span>
                              <span className="text-sm text-muted-foreground">{j.employee_ids.map((id) => nameOf[id] ?? '?').join(', ')}</span>
                            </span>
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                              {fee.missingRate
                                ? 'Tarif belum ada'
                                : j.employee_ids.length > 1
                                  ? `${formatRp(fee.total)} ÷ ${j.employee_ids.length} = ${formatRp(fee.perWorker)}/orang`
                                  : formatRp(fee.total)}
                              {j.notes ? ` · ${j.notes}` : ''}
                            </span>
                          </button>
                          {!locked && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              aria-label="Hapus pekerjaan"
                              onClick={() => setDeleteJob(j)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </section>
        </div>
      )}

      <JobDialog
        key={`job-${jobDialog.key}`}
        open={jobDialog.open}
        onOpenChange={(open) => setJobDialog((s) => ({ ...s, open }))}
        job={jobDialog.job}
        defaultDate={defaultDate}
        employees={employees}
        rates={rates}
        steps={steps}
        onSaved={load}
      />
      <PayoutDialog
        key={`payout-${payout.key}`}
        open={payout.open}
        onOpenChange={(open) => setPayout((s) => ({ ...s, open }))}
        range={range}
        rangeText={rangeLabel(mode, range)}
        people={people}
        total={summary.total}
        onSaved={() => {
          setPayout((s) => ({ ...s, open: false }))
          load()
        }}
      />
      <ConfirmDialog
        open={!!deleteJob}
        onOpenChange={(o) => !o && setDeleteJob(null)}
        title="Hapus pekerjaan ini?"
        description={deleteJob ? `${stepLabel(deleteJob.step, steps)}, ${formatQty(deleteJob.kg, stepUnit(deleteJob.step, steps))} pada ${fmt(deleteJob.work_date, 'd MMM yyyy')}.` : ''}
        confirmLabel="Hapus"
        variant="destructive"
        onConfirm={confirmDeleteJob}
      />
      <ConfirmDialog
        open={!!cancelPayout}
        onOpenChange={(o) => !o && setCancelPayout(null)}
        title="Batalkan pembayaran?"
        description="Catatan pengeluaran Upah produksi untuk periode ini ikut dihapus, dan pekerjaannya bisa diedit lagi."
        confirmLabel="Batalkan pembayaran"
        variant="destructive"
        onConfirm={confirmCancelPayout}
      />

      <FabSpacer />
      <FabDock>
        <FabButton onClick={openNew} aria-label="Catat pekerjaan">
          <Plus className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
          Catat
        </FabButton>
      </FabDock>
    </div>
  )
}
