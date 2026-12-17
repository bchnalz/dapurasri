import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { formatRp } from '@/lib/wages'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { DatePicker } from '@/components/ui/date-picker'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

// Mencatat pembayaran upah satu periode: masuk ke pengeluaran kategori "Upah produksi",
// dan pekerjaan di periode itu dikunci supaya angkanya tidak berubah setelah dibayar.
export function PayoutDialog({ open, onOpenChange, range, rangeText, people, total, onSaved }) {
  const [paidOn, setPaidOn] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [methods, setMethods] = useState([])
  const [methodId, setMethodId] = useState('')
  const [saving, setSaving] = useState(false)

  // Dirender ulang (key baru) setiap dibuka, jadi tanggal bayar default selalu hari ini.
  useEffect(() => {
    if (!open) return
    supabase
      .from('payment_methods')
      .select('id, name')
      .order('name')
      .then(({ data }) => setMethods(data ?? []))
  }, [open])

  async function save() {
    setSaving(true)
    const { error } = await supabase.rpc('record_wage_payout', {
      p_period_start: range.start,
      p_period_end: range.end,
      p_paid_on: paidOn,
      p_payment_method_id: methodId || null,
      p_lines: people.filter((p) => p.amount > 0).map((p) => ({ employee_id: p.id, amount: p.amount })),
    })
    setSaving(false)
    if (error) return toast.error(error.message)
    toast.success(`Pembayaran ${formatRp(total)} dicatat sebagai pengeluaran`)
    onSaved()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Catat pembayaran upah</DialogTitle>
          <DialogDescription>
            Periode {rangeText}. Dicatat sebagai pengeluaran "Upah produksi", dan pekerjaan di periode ini dikunci.
          </DialogDescription>
        </DialogHeader>

        <ul className="divide-y divide-border rounded-2xl bg-mint-50 px-4 dark:bg-secondary">
          {people.map((p) => (
            <li key={p.id} className="flex justify-between py-2 text-sm">
              <span className="font-semibold">{p.name}</span>
              <span className="tabular-nums">{formatRp(p.amount)}</span>
            </li>
          ))}
          <li className="flex justify-between py-2 font-bold text-teal">
            <span>Total</span>
            <span className="tabular-nums">{formatRp(total)}</span>
          </li>
        </ul>

        <div className="space-y-4">
          <div>
            <Label className="mb-2">Tanggal bayar</Label>
            <DatePicker value={paidOn} onChange={setPaidOn} />
          </div>
          {methods.length > 0 && (
            <div>
              <Label className="mb-2">Dibayar lewat</Label>
              <ToggleGroup
                type="single"
                variant="outline"
                className="flex-wrap justify-start"
                value={methodId}
                onValueChange={(v) => setMethodId(v)}
              >
                {methods.map((m) => (
                  <ToggleGroupItem key={m.id} value={m.id}>{m.name}</ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
          <Button type="button" disabled={saving || total <= 0} onClick={save}>
            {saving ? 'Menyimpan…' : `Catat ${formatRp(total)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
