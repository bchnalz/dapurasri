import { useState, useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Plus, Pencil, Trash2, ChevronLeft, ChevronRight } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { PageSkeleton } from '@/components/common/LoadingSpinner'
import { PageHeader } from '@/components/common/PageHeader'

const PAGE_SIZE = 10

export default function Products() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [sortBy, setSortBy] = useState('name')
  const [sortDir, setSortDir] = useState('asc')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const { register, handleSubmit, reset, setValue, formState: { errors } } = useForm({
    defaultValues: { name: '', price: '' },
  })

  useEffect(() => {
    loadProducts()
  }, [])

  async function loadProducts() {
    setLoading(true)
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .order('name')
    if (error) {
      toast.error(error.message)
      setProducts([])
    } else {
      setProducts(data ?? [])
    }
    setLoading(false)
  }

  const filtered = useMemo(() => {
    let list = [...products]
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter(
        (p) =>
          p.name?.toLowerCase().includes(q) ||
          p.unit?.toLowerCase().includes(q)
      )
    }
    if (sortBy) {
      list.sort((a, b) => {
        const aVal = a[sortBy] ?? ''
        const bVal = b[sortBy] ?? ''
        const cmp = typeof aVal === 'string' ? aVal.localeCompare(bVal) : (aVal - bVal)
        return sortDir === 'asc' ? cmp : -cmp
      })
    }
    return list
  }, [products, search, sortBy, sortDir])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = useMemo(
    () => filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE),
    [filtered, page]
  )

  function openCreate() {
    setEditingId(null)
    reset({ name: '', price: '' })
    setDialogOpen(true)
  }

  function openEdit(row) {
    setEditingId(row.id)
    setValue('name', row.name)
    setValue('price', String(row.price))
    setDialogOpen(true)
  }

  async function onSubmit(values) {
    setSaving(true)
    const unit = editingId
      ? (products.find((p) => p.id === editingId)?.unit ?? 'kg')
      : 'kg'
    const payload = {
      name: values.name.trim(),
      price: parseFloat(values.price) || 0,
      unit,
      updated_at: new Date().toISOString(),
    }
    if (editingId) {
      const { error } = await supabase.from('products').update(payload).eq('id', editingId)
      if (error) {
        toast.error(error.message)
        setSaving(false)
        return
      }
      toast.success('Produk diperbarui')
    } else {
      const { error } = await supabase.from('products').insert(payload)
      if (error) {
        toast.error(error.message)
        setSaving(false)
        return
      }
      toast.success('Produk ditambahkan')
    }
    setDialogOpen(false)
    setSaving(false)
    loadProducts()
  }

  async function handleDelete() {
    if (!deleteTarget) return
    const { error } = await supabase.from('products').delete().eq('id', deleteTarget.id)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Produk dihapus')
      loadProducts()
    }
    setDeleteTarget(null)
  }

  function toggleSort(field) {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(field)
      setSortDir('asc')
    }
  }

  return (
    <div>
      <PageHeader back="/master" title="Produk" subtitle={`${filtered.length} produk terdaftar`} />

      {/* Toolbar */}
      <div className="animate-card-in flex flex-col sm:flex-row sm:items-center gap-3 mb-5" style={{ animationDelay: '60ms' }}>
        <Input
          placeholder="Cari nama atau satuan..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(0) }}
          className="max-w-sm"
        />
        <Button onClick={openCreate} className="sm:ml-auto">
          <Plus className="h-4 w-4" />
          Tambah Produk
        </Button>
      </div>

      {loading ? (
        <PageSkeleton rows={4} />
      ) : (
        <>
          {/* Desktop table */}
          <div
            className="hidden sm:block animate-card-in card overflow-hidden"
            style={{ animationDelay: '100ms' }}
            data-theme-table
          >
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-3 text-xs font-semibold tracking-wide uppercase text-muted-foreground">
                    <button type="button" className="hover:text-foreground transition-colors" onClick={() => toggleSort('name')}>
                      Nama {sortBy === 'name' && (sortDir === 'asc' ? '↑' : '↓')}
                    </button>
                  </th>
                  <th className="text-left p-3 text-xs font-semibold tracking-wide uppercase text-muted-foreground">
                    <button type="button" className="hover:text-foreground transition-colors" onClick={() => toggleSort('price')}>
                      Harga {sortBy === 'price' && (sortDir === 'asc' ? '↑' : '↓')}
                    </button>
                  </th>
                  <th className="text-left p-3 text-xs font-semibold tracking-wide uppercase text-muted-foreground">Satuan</th>
                  <th className="w-24 p-3" />
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 && (
                  <tr>
                    <td colSpan={4} className="text-center text-muted-foreground py-10 text-sm">
                      Tidak ada produk ditemukan
                    </td>
                  </tr>
                )}
                {paginated.map((row, i) => (
                  <tr
                    key={row.id}
                    className="animate-row-in border-b last:border-0 transition-colors hover:bg-muted/30"
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    <td className="p-3 font-medium">{row.name}</td>
                    <td className="p-3 tabular-nums">Rp {Number(row.price).toLocaleString('id-ID')}</td>
                    <td className="p-3 text-muted-foreground">{row.unit}</td>
                    <td className="p-3">
                      <div className="flex gap-1 justify-end">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(row)}
                          aria-label={`Edit ${row.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(row)}
                          aria-label={`Hapus ${row.name}`}
                          className="text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="card sm:hidden divide-y divide-border overflow-hidden">
            {paginated.length === 0 && (
              <p className="text-center text-sm text-muted-foreground py-10">
                Tidak ada produk ditemukan
              </p>
            )}
            {paginated.map((row, i) => (
              <div
                key={row.id}
                className="animate-card-in py-2 pl-4 pr-1.5"
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">{row.name}</span>
                  <span className="text-sm font-semibold tabular-nums text-teal">
                    Rp {Number(row.price).toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-xs text-muted-foreground">{row.unit}</span>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(row)}
                      aria-label={`Edit ${row.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget(row)}
                      aria-label={`Hapus ${row.name}`}
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {filtered.length > PAGE_SIZE && (
            <div className="flex items-center justify-between mt-4 animate-chip-in">
              <span className="text-xs text-muted-foreground">
                {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} dari {filtered.length}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Halaman sebelumnya"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                 
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="Halaman berikutnya"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                 
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Produk' : 'Tambah Produk'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label className="mb-2" htmlFor="name">Nama</Label>
              <Input id="name" {...register('name', { required: 'Nama wajib diisi' })} className="mt-1" />
              {errors.name && (
                <p className="text-sm text-destructive mt-1">{errors.name.message}</p>
              )}
            </div>
            <div>
              <Label className="mb-2" htmlFor="price">Harga</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                min="0"
                {...register('price', { required: 'Harga wajib diisi', min: { value: 0, message: 'Harga tidak boleh negatif' } })}
                
              />
              {errors.price && (
                <p className="text-sm text-destructive mt-1">{errors.price.message}</p>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Menyimpan...' : editingId ? 'Simpan' : 'Tambah'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus produk?"
        description={deleteTarget ? `Yakin hapus "${deleteTarget.name}"?` : ''}
        confirmLabel="Hapus"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  )
}
