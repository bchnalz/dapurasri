import { useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import { id as localeId } from 'date-fns/locale'
import { toast } from 'sonner'
import { Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { DEFAULT_STEPS, stepUnit, formatRp, nextStepNumber, parseRupiah, rateFor, stepLabel } from '@/lib/wages'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageSkeleton } from '@/components/common/LoadingSpinner'
import { PageHeader } from '@/components/common/PageHeader'

const today = () => format(new Date(), 'yyyy-MM-dd')
const fmtDate = (d) => format(new Date(`${d}T00:00:00`), 'd MMM yyyy', { locale: localeId })

// Tarif upah per kg per step. Tarif baru tidak menimpa yang lama: ia berlaku mulai
// tanggalnya, jadi upah bulan-bulan sebelumnya tetap dihitung dengan tarif lama.
export default function WageRates() {
  const [rates, setRates] = useState([])
  const [steps, setSteps] = useState(DEFAULT_STEPS)
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [form, setForm] = useState({ isNew: false, step: 1, label: '', rate: '', currentRate: null, from: today() })
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      supabase.from('wage_rates').select('*').order('effective_from', { ascending: false }).order('step'),
      supabase.from('wage_steps').select('*').order('step'),
    ]).then(([rt, st]) => {
      if (cancelled) return
      if (rt.error) toast.error(rt.error.message)
      setRates(rt.data ?? [])
      // Sebelum migrasi wage_steps dijalankan, pakai 3 step bawaan.
      if (!st.error && st.data?.length) setSteps(st.data)
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const load = () => setReloadKey((k) => k + 1)

  const now = today()
  const current = useMemo(
    () => steps.filter((s) => s.active !== false).map((s) => ({ ...s, rate: rateFor(rates, s.step, now) })),
    [steps, rates, now]
  )
  const perKgTotal = current.filter((c) => stepUnit(c.step, steps) === 'kg').reduce((s, c) => s + (c.rate ?? 0), 0)

  function openForm(step) {
    setForm({
      isNew: false,
      step: step.step,
      label: step.label,
      unit: stepUnit(step.step, steps),
      currentRate: step.rate,
      rate: step.rate == null ? '' : Number(step.rate).toLocaleString('id-ID'),
      from: today(),
    })
    setDialogOpen(true)
  }

  function openNewStep() {
    setForm({ isNew: true, step: nextStepNumber(steps), label: '', unit: 'kg', currentRate: null, rate: '', from: today() })
    setDialogOpen(true)
  }

  async function save(e) {
    e.preventDefault()
    const rate = parseRupiah(form.rate)
    if (!(rate >= 0)) {
      toast.error('Isi tarif')
      return
    }
    const label = form.label.trim()
    const unit = form.unit.trim().toLowerCase() || 'kg'
    if (!label) {
      toast.error('Isi nama step')
      return
    }
    setSaving(true)
    let error = null
    if (form.isNew) {
      // Kolom unit baru ada setelah wage_steps_unit_migration.sql; kirim hanya bila bukan kg.
      ;({ error } = await supabase.from('wage_steps').insert(unit === 'kg' ? { step: form.step, label } : { step: form.step, label, unit }))
    } else {
      const patch = {}
      if (label !== stepLabel(form.step, steps)) patch.label = label
      if (unit !== stepUnit(form.step, steps)) patch.unit = unit
      if (Object.keys(patch).length) ({ error } = await supabase.from('wage_steps').update(patch).eq('step', form.step))
    }
    // Simpan tarif bila nilainya berubah, atau tanggal berlakunya diganti (mis. dimundurkan).
    if (!error && (rate !== Number(form.currentRate) || form.from !== today())) {
      ;({ error } = await supabase
        .from('wage_rates')
        .upsert({ step: form.step, rate_per_kg: rate, effective_from: form.from }, { onConflict: 'step,effective_from' }))
    }
    setSaving(false)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success(form.isNew ? `Step ${form.step} ditambahkan` : 'Disimpan')
    setDialogOpen(false)
    load()
  }

  async function remove() {
    const { error } = await supabase.from('wage_rates').delete().eq('id', deleteTarget.id)
    if (error) toast.error(error.message)
    else load()
    setDeleteTarget(null)
  }

  return (
    <div>
      <PageHeader
        back="/master"
        title="Tarif upah"
        subtitle="Upah per satuan (kg, kotak, ...) untuk tiap step produksi."
        actions={
          <Button onClick={openNewStep}>
            <Plus className="h-4 w-4" />
            Tambah step
          </Button>
        }
      />

      {loading ? (
        <PageSkeleton rows={3} />
      ) : (
        <div className="space-y-5 lg:max-w-2xl">
          <section className="card animate-card-in p-4">
            <h2 className="label-caps">Berlaku hari ini</h2>
            <ul className="mt-3 divide-y divide-border">
              {current.map((c) => (
                <li key={c.step} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    <span className="block font-semibold">Step {c.step}</span>
                    <span className="block text-xs text-muted-foreground">{c.label}</span>
                  </span>
                  <span className="ml-auto font-bold tabular-nums text-teal">
                    {c.rate == null ? 'Belum ada' : `${formatRp(c.rate)}/${stepUnit(c.step, steps)}`}
                  </span>
                  <Button variant="outline" size="sm" onClick={() => openForm(c)} aria-label={`Ubah tarif step ${c.step}`}>
                    Ubah
                  </Button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted-foreground">
              Satu kg yang selesai semua step ber-satuan kg: <span className="font-semibold text-foreground">{formatRp(perKgTotal)}</span>
              {' '}({formatRp(perKgTotal * 15)} per 15 kg). Fee tiap step dibagi rata ke semua yang mengerjakannya.
            </p>
          </section>

          <section className="card animate-card-in overflow-hidden" style={{ animationDelay: '60ms' }}>
            <h2 className="label-caps px-4 pt-4">Riwayat tarif</h2>
            <ul className="mt-2 divide-y divide-border">
              {rates.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-1.5 pl-4 pr-1.5">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">Step {r.step} · {formatRp(r.rate_per_kg)}/{stepUnit(r.step, steps)}</span>
                    <span className="block text-xs text-muted-foreground">Mulai {fmtDate(r.effective_from)}</span>
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive"
                    aria-label={`Hapus tarif step ${r.step} mulai ${fmtDate(r.effective_from)}`}
                    onClick={() => setDeleteTarget(r)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form.isNew ? `Tambah step ${form.step}` : `Ubah step ${form.step}`}</DialogTitle>
            <DialogDescription>
              {form.isNew
                ? 'Step baru muncul di pilihan saat mencatat pekerjaan.'
                : 'Tarif baru berlaku mulai tanggal yang dipilih. Pekerjaan sebelumnya tetap memakai tarif lama.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={save} className="space-y-4">
            <div>
              <Label className="mb-2" htmlFor="step-label">Nama step</Label>
              <Input
                id="step-label"
                autoComplete="off"
                placeholder="mis. Frozen"
                value={form.label}
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
              />
            </div>
            <div>
              <Label className="mb-2">Satuan</Label>
              <div className="flex flex-wrap items-center gap-2">
                {['kg', 'kotak'].map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={form.unit === u}
                    onClick={() => setForm((f) => ({ ...f, unit: u }))}
                    className={`h-11 rounded-full border px-4 text-sm font-semibold transition-colors ${
                      form.unit === u ? 'border-transparent bg-mint text-teal' : 'border-input bg-card text-muted-foreground hover:bg-secondary'
                    }`}
                  >
                    {u}
                  </button>
                ))}
                <Input
                  aria-label="Satuan lain"
                  placeholder="lainnya, mis. pcs"
                  className="w-40"
                  value={['kg', 'kotak'].includes(form.unit) ? '' : form.unit}
                  onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label className="mb-2" htmlFor="rate-value">Tarif per {form.unit || 'satuan'} (Rp)</Label>
              <Input
                id="rate-value"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="mis. 15.000"
                value={form.rate}
                onChange={(e) => {
                  const n = parseRupiah(e.target.value)
                  setForm((f) => ({ ...f, rate: Number.isNaN(n) ? '' : n.toLocaleString('id-ID') }))
                }}
              />
            </div>
            <div>
              <Label className="mb-2">Berlaku mulai</Label>
              <DatePicker value={form.from} onChange={(v) => setForm((f) => ({ ...f, from: v }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Hapus tarif ini?"
        description="Upah pekerjaan di tanggal tersebut akan dihitung ulang dengan tarif sebelumnya."
        confirmLabel="Hapus"
        variant="destructive"
        onConfirm={remove}
      />
    </div>
  )
}
