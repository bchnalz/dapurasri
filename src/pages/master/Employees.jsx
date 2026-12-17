import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Pencil, Plus } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { PageSkeleton } from '@/components/common/LoadingSpinner'
import { PageHeader } from '@/components/common/PageHeader'

// Pegawai produksi. Tidak ada tombol hapus: pegawai yang berhenti cukup dinonaktifkan
// supaya riwayat upahnya tetap utuh.
export default function Employees() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)

  const [reloadKey, setReloadKey] = useState(0)

  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    defaultValues: { name: '', phone: '', active: true },
  })

  useEffect(() => {
    let cancelled = false
    supabase
      .from('employees')
      .select('*')
      .order('active', { ascending: false })
      .order('name')
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) toast.error(error.message)
        setRows(data ?? [])
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  const load = () => setReloadKey((k) => k + 1)

  function openForm(row) {
    setEditing(row ?? null)
    reset({ name: row?.name ?? '', phone: row?.phone ?? '', active: row?.active ?? true })
    setDialogOpen(true)
  }

  async function onSubmit(values) {
    setSaving(true)
    const payload = {
      name: values.name.trim(),
      phone: values.phone.trim() || null,
      active: values.active,
      updated_at: new Date().toISOString(),
    }
    const { error } = editing
      ? await supabase.from('employees').update(payload).eq('id', editing.id)
      : await supabase.from('employees').insert(payload)
    setSaving(false)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success(editing ? 'Pegawai diperbarui' : 'Pegawai ditambahkan')
    setDialogOpen(false)
    load()
  }

  return (
    <div>
      <PageHeader
        back="/master"
        title="Pegawai"
        subtitle="Yang mengerjakan produksi dan menerima upah per kg."
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus className="h-4 w-4" />
            Tambah
          </Button>
        }
      />

      {loading ? (
        <PageSkeleton rows={3} />
      ) : (
        <div className="card animate-card-in divide-y divide-border overflow-hidden lg:max-w-2xl">
          {rows.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">Belum ada pegawai.</p>
          )}
          {rows.map((row) => (
            <div key={row.id} className="flex items-center gap-3 py-2 pl-4 pr-1.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mint font-bold text-teal">
                {row.name?.[0]?.toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{row.name}</span>
                <span className="block text-xs text-muted-foreground">{row.phone || 'Tanpa nomor HP'}</span>
              </span>
              {!row.active && <span className="chip bg-madu text-madu-700">Nonaktif</span>}
              <Button variant="ghost" size="icon" onClick={() => openForm(row)} aria-label={`Edit ${row.name}`}>
                <Pencil className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit pegawai' : 'Tambah pegawai'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label className="mb-2" htmlFor="emp-name">Nama</Label>
              <Input id="emp-name" autoComplete="off" {...register('name', { required: 'Nama wajib diisi', validate: (v) => v.trim() !== '' || 'Nama wajib diisi' })} />
              {errors.name && <p className="mt-1 text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div>
              <Label className="mb-2" htmlFor="emp-phone">Nomor HP (opsional)</Label>
              <Input id="emp-phone" type="tel" inputMode="tel" placeholder="08…" {...register('phone')} />
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
              <input type="checkbox" className="h-5 w-5 accent-teal" {...register('active')} />
              Masih aktif bekerja
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Batal</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
