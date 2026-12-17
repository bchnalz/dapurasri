import { useState } from 'react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { DEFAULT_STEPS, stepUnit, cleanDecimalInput, formatRp, jobFee, parseDecimal } from '@/lib/wages'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const blank = (date) => ({ work_date: date, step: '3', kg: '', employee_ids: [], notes: '' })

// Satu pekerjaan = tanggal, step, kg, dan siapa saja yang mengerjakan.
// Dirender ulang (key baru) setiap dibuka, jadi isian awal cukup dari useState.
// Kalau dua orang mengerjakan kg masing-masing secara terpisah, catat sebagai dua pekerjaan.
export function JobDialog({ open, onOpenChange, job, defaultDate, employees, rates, steps = DEFAULT_STEPS, onSaved }) {
  const [form, setForm] = useState(() =>
    job
      ? { work_date: job.work_date, step: String(job.step), kg: Number(job.kg).toLocaleString('id-ID', { maximumFractionDigits: 3, useGrouping: false }), employee_ids: job.employee_ids, notes: job.notes ?? '' }
      : blank(defaultDate)
  )
  const [saving, setSaving] = useState(false)

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))
  const choices = employees.filter((e) => e.active || form.employee_ids.includes(e.id))
  const kg = parseDecimal(form.kg)
  const unit = stepUnit(form.step, steps)
  const fee = jobFee({ work_date: form.work_date, step: Number(form.step), kg: kg || 0, employee_ids: form.employee_ids }, rates)

  async function save(addAnother) {
    if (!(kg > 0)) return toast.error(`Isi jumlah dalam ${unit}`)
    if (form.employee_ids.length === 0) return toast.error('Pilih siapa yang mengerjakan')
    if (fee.missingRate) return toast.error(`Belum ada tarif step ${form.step} untuk tanggal ini`)
    setSaving(true)
    const { error } = await supabase.rpc('save_work_job', {
      p_id: job?.id ?? null,
      p_work_date: form.work_date,
      p_step: Number(form.step),
      p_kg: kg,
      p_notes: form.notes,
      p_employee_ids: form.employee_ids,
    })
    setSaving(false)
    if (error) return toast.error(error.message)
    toast.success(job ? 'Pekerjaan diperbarui' : 'Pekerjaan dicatat')
    onSaved()
    if (addAnother) set({ kg: '', employee_ids: [], notes: '' })
    else onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{job ? 'Edit pekerjaan' : 'Catat pekerjaan'}</DialogTitle>
          <DialogDescription>Upah dibagi rata ke semua yang mengerjakan pekerjaan ini.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            save(false)
          }}
        >
          <div>
            <Label className="mb-2">Tanggal</Label>
            <DatePicker value={form.work_date} onChange={(v) => set({ work_date: v })} />
          </div>
          <div>
            <Label className="mb-2">Step</Label>
            <ToggleGroup
              type="single"
              variant="outline"
              className={steps.length > 3 ? 'grid grid-cols-2' : 'grid grid-cols-3'}
              value={form.step}
              onValueChange={(v) => v && set({ step: v })}
            >
              {steps.filter((s) => s.active !== false || String(s.step) === form.step).map((s) => (
                <ToggleGroupItem key={s.step} value={String(s.step)} className="h-auto min-h-14 flex-col rounded-2xl px-2 py-2 leading-tight">
                  <span>Step {s.step}</span>
                  <span className="text-xs font-medium opacity-80">{s.label}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div>
            <Label className="mb-2" htmlFor="job-kg">{unit === 'kg' ? 'Berat (kg)' : `Jumlah (${unit})`}</Label>
            <Input
              id="job-kg"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder="mis. 1,05"
              value={form.kg}
              onChange={(e) => set({ kg: cleanDecimalInput(e.target.value) })}
            />
          </div>
          <div>
            <Label className="mb-2">Dikerjakan oleh</Label>
            {choices.length === 0 ? (
              <p className="text-sm text-muted-foreground">Tambahkan pegawai dulu di Master → Pegawai.</p>
            ) : (
              <ToggleGroup
                type="multiple"
                variant="outline"
                className="flex-wrap justify-start"
                value={form.employee_ids}
                onValueChange={(v) => set({ employee_ids: v })}
              >
                {choices.map((e) => (
                  <ToggleGroupItem key={e.id} value={e.id} aria-label={e.name}>
                    {e.name}
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            )}
          </div>
          <div>
            <Label className="mb-2" htmlFor="job-notes">Catatan (opsional)</Label>
            <Input id="job-notes" value={form.notes} onChange={(e) => set({ notes: e.target.value })} />
          </div>

          <div className="rounded-2xl bg-mint-50 p-3 text-sm dark:bg-secondary" aria-live="polite">
            {fee.missingRate ? (
              <span className="text-pengeluaran">Belum ada tarif step {form.step} untuk tanggal ini. Atur di Master → Tarif upah.</span>
            ) : (
              <>
                <span className="block text-muted-foreground">
                  {kg > 0 ? `${kg.toLocaleString('id-ID')} ${unit} × ${formatRp(fee.rate)} = ${formatRp(fee.total)}` : `Tarif ${formatRp(fee.rate)}/${unit}`}
                </span>
                {form.employee_ids.length > 0 && kg > 0 && (
                  <span className="mt-0.5 block font-bold text-teal">
                    {form.employee_ids.length > 1
                      ? `÷ ${form.employee_ids.length} orang = ${formatRp(fee.perWorker)} per orang`
                      : `${formatRp(fee.perWorker)} untuk 1 orang`}
                  </span>
                )}
              </>
            )}
          </div>

          <DialogFooter className="gap-2">
            {!job && (
              <Button type="button" variant="outline" disabled={saving} onClick={() => save(true)}>
                Simpan & tambah lagi
              </Button>
            )}
            <Button type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
