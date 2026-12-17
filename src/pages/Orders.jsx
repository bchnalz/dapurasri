import { useState, useEffect, useMemo } from 'react'
import { toast } from 'sonner'
import {
  Plus,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Package,
  ShoppingBag,
  Search,
} from 'lucide-react'
import { format } from 'date-fns'
import { id as localeId } from 'date-fns/locale'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PageSkeleton } from '@/components/common/LoadingSpinner'
import { PageHeader } from '@/components/common/PageHeader'
import { FabButton, FabDock, FabSpacer } from '@/components/common/Fab'
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { OrderEntryDialog } from './Orders/OrderEntryDialog'

const PAGE_SIZE = 10

const STATUS_CONFIG = {
  pending: { label: 'Menunggu', className: 'bg-madu text-madu-700' },
  proses: { label: 'Diproses', className: 'bg-mint text-teal' },
  selesai: { label: 'Selesai', className: 'bg-pemasukan-soft text-pemasukan' },
  batal: { label: 'Dibatalkan', className: 'bg-blush text-salmon-700' },
}

export default function Orders() {
  const navigate = useNavigate()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingOrder, setEditingOrder] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [detailOrder, setDetailOrder] = useState(null)

  useEffect(() => {
    loadOrders()
  }, [])

  async function loadOrders() {
    setLoading(true)
    const { data, error } = await supabase
      .from('orders')
      .select(
        '*, customers(name), order_items(product_id, product_name, quantity, unit_price, unit)'
      )
      .order('created_at', { ascending: false })

    if (error) {
      toast.error(error.message)
      setOrders([])
    } else {
      setOrders(data ?? [])
    }
    setLoading(false)
  }

  const filtered = useMemo(() => {
    if (!search.trim()) return orders
    const q = search.trim().toLowerCase()
    return orders.filter(
      (o) =>
        o.customers?.name?.toLowerCase().includes(q) ||
        o.order_number?.toLowerCase().includes(q)
    )
  }, [orders, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = useMemo(
    () => filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE),
    [filtered, page]
  )

  const productCounts = useMemo(() => {
    const map = {}
    for (const order of orders) {
      if (!order.order_items?.length) continue
      for (const item of order.order_items) {
        const name = item.product_name
        if (!name) continue
        map[name] = (map[name] || 0) + Number(item.quantity)
      }
    }
    return Object.entries(map)
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
  }, [orders])

  const productCustomers = useMemo(() => {
    if (!selectedProduct) return []
    const map = {}
    for (const order of orders) {
      if (!order.order_items?.length) continue
      const customerName = order.customers?.name ?? '-'
      for (const item of order.order_items) {
        if (item.product_name !== selectedProduct) continue
        const key = customerName
        if (!map[key]) {
          map[key] = { customer: customerName, qty: 0, orders: [] }
        }
        map[key].qty += Number(item.quantity)
        if (
          order.order_number &&
          !map[key].orders.includes(order.order_number)
        ) {
          map[key].orders.push(order.order_number)
        }
      }
    }
    return Object.values(map).sort((a, b) => b.qty - a.qty)
  }, [orders, selectedProduct])

  function orderNominal(order) {
    if (!order.order_items?.length) return 0
    return order.order_items.reduce(
      (sum, item) =>
        sum + Number(item.quantity) * Number(item.unit_price || 0),
      0
    )
  }

  const grandTotal = useMemo(
    () => orders.reduce((sum, order) => sum + orderNominal(order), 0),
    [orders]
  )

  const animatedTotal = useAnimatedNumber(grandTotal)

  function formatItems(order) {
    if (!order.order_items?.length) return '-'
    return order.order_items
      .map((item) => `${item.product_name} ×${Number(item.quantity)}`)
      .join(', ')
  }

  function totalQuantity(order) {
    if (!order.order_items?.length) return 0
    return order.order_items.reduce(
      (sum, item) => sum + Number(item.quantity),
      0
    )
  }

  function buildSalesPayloadFromOrder(order) {
    const orderItems = order?.order_items ?? []
    if (!orderItems.length) return null

    const mergedByProduct = new Map()
    for (const item of orderItems) {
      if (!item.product_id) continue
      const key = item.product_id
      const prev = mergedByProduct.get(key)
      const qty = Number(item.quantity) || 0
      const price = Number(item.unit_price) || 0
      if (prev) {
        mergedByProduct.set(key, {
          ...prev,
          quantity: prev.quantity + qty,
        })
      } else {
        mergedByProduct.set(key, {
          product_id: key,
          product_name: item.product_name ?? '',
          quantity: qty,
          unit_price: price,
          unit: item.unit ?? '',
        })
      }
    }

    const lines = [...mergedByProduct.values()].filter((line) => line.quantity > 0)
    if (!lines.length) return null

    const total = lines.reduce(
      (sum, line) => sum + Number(line.quantity) * Number(line.unit_price),
      0
    )

    return {
      transactionDate: new Date().toISOString().split('T')[0],
      paymentMethodId: '',
      customerId: order.customer_id ?? null,
      customerName: order.customers?.name ?? '',
      lines,
      total,
      sourceOrderId: order.id,
      sourceOrderNumber: order.order_number ?? '',
    }
  }

  function addOrderToTransaction(order) {
    const payload = buildSalesPayloadFromOrder(order)
    if (!payload) {
      toast.error('Pesanan tidak memiliki item valid untuk transaksi')
      return
    }

    navigate('/transactions', {
      state: {
        salesPrefillFromOrder: payload,
        salesPrefillNonce: Date.now(),
      },
    })
  }

  function openCreate() {
    setEditingOrder(null)
    setDialogOpen(true)
  }

  function openEdit(order) {
    setEditingOrder(order)
    setDialogOpen(true)
  }

  function onDialogSuccess() {
    setDialogOpen(false)
    setEditingOrder(null)
    loadOrders()
  }

  async function handleDelete() {
    if (!deleteTarget) return
    const { error } = await supabase
      .from('orders')
      .delete()
      .eq('id', deleteTarget.id)

    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Pesanan dihapus')
      loadOrders()
    }
    setDeleteTarget(null)
  }

  return (
    <div>
      <PageHeader
        title="Pesanan"
        subtitle="Pesanan masuk sebelum jadi transaksi."
        actions={
          <Button onClick={openCreate} className="hidden lg:inline-flex">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah pesanan
          </Button>
        }
      />

      {!loading && orders.length > 0 && (
        <section aria-label="Ringkasan pesanan" className="card mb-4 p-4">
          <p className="label-caps">Total nominal</p>
          <p className="text-3xl font-extrabold tabular-nums tracking-tight text-teal">
            Rp {animatedTotal.toLocaleString('id-ID')}
          </p>
          {productCounts.length > 0 && (
            <>
              <p className="label-caps mt-3 mb-2">Per produk · ketuk untuk lihat pemesan</p>
              <div className="flex flex-wrap gap-2">
                {productCounts.map(({ name, qty }, i) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setSelectedProduct(name)}
                    className="animate-chip-in inline-flex h-10 items-center gap-2 rounded-full bg-teal-50 pl-4 pr-1.5 text-sm font-semibold text-teal transition-colors hover:bg-mint active:scale-95"
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    {name}
                    <span className="grid h-7 min-w-7 place-items-center rounded-full bg-card px-2 text-xs font-bold tabular-nums">
                      {qty}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          aria-label="Cari pesanan"
          placeholder="Cari no. pesanan atau nama pemesan"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(0)
          }}
          className="pl-11 lg:max-w-md"
        />
      </div>

      <FabDock>
        <FabButton onClick={openCreate}>
          <Plus className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
          Pesanan
        </FabButton>
      </FabDock>

      {loading ? (
        <PageSkeleton rows={4} />
      ) : paginated.length === 0 ? (
        <div className="card px-5 py-10 text-center">
          <p className="font-bold text-teal">{search ? 'Pesanan tidak ditemukan' : 'Belum ada pesanan'}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {search ? 'Coba kata kunci lain.' : 'Tekan tombol Pesanan untuk mencatat pesanan pertama.'}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="card hidden overflow-hidden lg:block" data-theme-table>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide">
                  <th className="px-4 py-3">No. pesanan</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Pemesan</th>
                  <th className="px-4 py-3">Pesanan</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-2 py-3"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((order) => {
                  const status = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.pending
                  return (
                    <tr key={order.id} className="border-b transition-colors last:border-0">
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <button
                          type="button"
                          className="font-semibold text-teal underline decoration-teal/30 underline-offset-4 hover:decoration-teal"
                          onClick={() => setDetailOrder(order)}
                        >
                          {order.order_number ?? '-'}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted-foreground">
                        {format(new Date(order.order_date), 'dd MMM yyyy', { locale: localeId })}
                      </td>
                      <td className="px-4 py-2.5 font-medium">{order.customers?.name ?? '-'}</td>
                      <td className="max-w-[220px] truncate px-4 py-2.5 text-muted-foreground">{formatItems(order)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{totalQuantity(order)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold tabular-nums">
                        Rp {orderNominal(order).toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={cn('chip', status.className)}>{status.label}</span>
                      </td>
                      <td className="px-2 py-1">
                        <div className="flex justify-end">
                          <Button variant="ghost" size="icon" onClick={() => openEdit(order)} aria-label={`Edit ${order.order_number ?? 'pesanan'}`}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => addOrderToTransaction(order)}
                            aria-label={`Masukkan ${order.order_number ?? 'pesanan'} ke transaksi`}
                            title="Masuk transaksi"
                            className="text-pemasukan"
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeleteTarget(order)}
                            aria-label={`Hapus ${order.order_number ?? 'pesanan'}`}
                            className="text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <ul className="space-y-3 lg:hidden">
            {paginated.map((order, i) => {
              const status = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.pending
              return (
                <li key={order.id}>
                  <button
                    type="button"
                    className="card animate-card-in block w-full p-4 text-left transition-transform active:scale-[0.99]"
                    style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}
                    onClick={() => setDetailOrder(order)}
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-teal">{order.customers?.name ?? '-'}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {order.order_number ?? '-'} · {format(new Date(order.order_date), 'dd MMM', { locale: localeId })}
                        </span>
                      </span>
                      <span className={cn('chip shrink-0', status.className)}>{status.label}</span>
                    </span>
                    <span className="mt-2 block truncate text-sm text-muted-foreground">{formatItems(order)}</span>
                    <span className="mt-2 block text-lg font-extrabold tabular-nums">
                      Rp {orderNominal(order).toLocaleString('id-ID')}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>

          {/* Pagination */}
          {filtered.length > PAGE_SIZE && (
            <div className="flex items-center justify-between mt-4 animate-section-in">
              <span className="text-sm text-muted-foreground tabular-nums">
                {page * PAGE_SIZE + 1}–
                {Math.min((page + 1) * PAGE_SIZE, filtered.length)} dari{' '}
                {filtered.length}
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
                  onClick={() =>
                    setPage((p) => Math.min(totalPages - 1, p + 1))
                  }
                  disabled={page >= totalPages - 1}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Item count */}
          {filtered.length > 0 && (
            <p className="mt-3 text-center text-xs text-muted-foreground tabular-nums">
              {filtered.length} pesanan
            </p>
          )}
        </>
      )}

      <FabSpacer />

      {/* Order entry dialog */}
      <OrderEntryDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) setEditingOrder(null)
        }}
        editingOrder={editingOrder}
        onSuccess={onDialogSuccess}
      />

      {/* Product customer breakdown dialog */}
      <Dialog
        open={!!selectedProduct}
        onOpenChange={(open) => !open && setSelectedProduct(null)}
      >
        <DialogContent compact>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" />
              Pemesan – {selectedProduct}
            </DialogTitle>
          </DialogHeader>
          {productCustomers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              Tidak ada data.
            </p>
          ) : (
            <div className="rounded-xl border overflow-hidden flex flex-col max-h-[60vh]">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b bg-muted/50">
                    <th className="text-left p-2.5 font-semibold text-xs">
                      Nama Pemesan
                    </th>
                    <th className="text-right p-2.5 font-semibold text-xs">
                      Jumlah
                    </th>
                    <th className="text-left p-2.5 font-semibold text-xs">
                      No. Pesanan
                    </th>
                  </tr>
                </thead>
              </table>
              <div className="overflow-y-auto flex-1">
                <table className="w-full text-xs">
                  <tbody>
                    {productCustomers.map((row, i) => (
                      <tr
                        key={row.customer}
                        className="animate-row-in border-b last:border-0 transition-colors duration-150 hover:bg-muted/30"
                        style={{ animationDelay: `${i * 30}ms` }}
                      >
                        <td className="p-2.5 font-medium">{row.customer}</td>
                        <td className="p-2.5 text-right font-bold tabular-nums text-primary">
                          {row.qty}
                        </td>
                        <td className="p-2.5 text-xs text-muted-foreground">
                          {row.orders.join(', ') || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <table className="w-full text-xs">
                <tfoot className="sticky bottom-0">
                  <tr className="border-t bg-primary/5">
                    <td className="p-2.5 font-semibold">Total</td>
                    <td className="p-2.5 text-right font-bold tabular-nums text-primary">
                      {productCustomers.reduce((s, r) => s + r.qty, 0)}
                    </td>
                    <td className="p-2.5" />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Order detail dialog */}
      <Dialog
        open={!!detailOrder}
        onOpenChange={(open) => !open && setDetailOrder(null)}
      >
        <DialogContent compact>
          {detailOrder &&
            (() => {
              const status =
                STATUS_CONFIG[detailOrder.status] ?? STATUS_CONFIG.pending
              const items = detailOrder.order_items ?? []
              const nominal = orderNominal(detailOrder)
              return (
                <>
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <ShoppingBag className="h-4 w-4 text-primary" />
                      Detail Pesanan {detailOrder.order_number ?? ''}
                    </DialogTitle>
                  </DialogHeader>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div className="space-y-0.5">
                      <p className="label-caps">
                        Pemesan
                      </p>
                      <p className="font-semibold">
                        {detailOrder.customers?.name ?? '-'}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="label-caps">
                        Status
                      </p>
                      <span
                        className={cn(
                          'chip',
                          status.className
                        )}
                      >
                        {status.label}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <p className="label-caps">
                        Tanggal Pesanan
                      </p>
                      <p className="font-medium tabular-nums">
                        {format(
                          new Date(detailOrder.order_date),
                          'dd MMM yyyy',
                          { locale: localeId }
                        )}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="label-caps">
                        Target Selesai
                      </p>
                      <p className="font-medium tabular-nums">
                        {detailOrder.target_date
                          ? format(
                              new Date(detailOrder.target_date),
                              'dd MMM yyyy',
                              { locale: localeId }
                            )
                          : '-'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="label-caps mb-2">
                      Daftar Barang
                    </p>
                    <div
                      className="rounded-xl border overflow-hidden"
                      data-theme-table
                    >
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left p-2.5 font-semibold">
                              Produk
                            </th>
                            <th className="text-right p-2.5 font-semibold">
                              Qty
                            </th>
                            <th className="text-right p-2.5 font-semibold">
                              Harga
                            </th>
                            <th className="text-right p-2.5 font-semibold">
                              Subtotal
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {items.map((item, idx) => {
                            const qty = Number(item.quantity)
                            const price = Number(item.unit_price || 0)
                            return (
                              <tr
                                key={idx}
                                className="animate-row-in border-b last:border-0 transition-colors duration-150 hover:bg-muted/30"
                                style={{ animationDelay: `${idx * 30}ms` }}
                              >
                                <td className="p-2.5 font-medium">
                                  {item.product_name}
                                </td>
                                <td className="p-2.5 text-right tabular-nums">
                                  {qty}
                                </td>
                                <td className="p-2.5 text-right whitespace-nowrap tabular-nums">
                                  Rp {price.toLocaleString('id-ID')}
                                </td>
                                <td className="p-2.5 text-right whitespace-nowrap tabular-nums font-medium">
                                  Rp{' '}
                                  {(qty * price).toLocaleString('id-ID')}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Total bar matching transaksi style */}
                  <div className="flex items-center justify-between rounded-xl bg-primary/5 ring-1 ring-primary/10 px-4 py-3">
                    <span className="text-sm font-medium text-primary/80">
                      Total
                    </span>
                    <span className="text-lg font-bold tabular-nums text-primary tracking-tight">
                      Rp {nominal.toLocaleString('id-ID')}
                    </span>
                  </div>

                  {/* Action buttons in detail */}
                  <div className="flex gap-2 pt-1">
                    <Button
                      variant="default"
                      size="sm"
                      className="flex-1 transition-colors duration-150"
                      onClick={() => {
                        const target = detailOrder
                        setDetailOrder(null)
                        addOrderToTransaction(target)
                      }}
                    >
                      <Plus className="h-3.5 w-3.5 mr-1.5" />
                      Masuk Transaksi
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1 transition-colors duration-150"
                      onClick={() => {
                        setDetailOrder(null)
                        openEdit(detailOrder)
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1.5" />
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      className="flex-1 transition-colors duration-150"
                      onClick={() => {
                        setDetailOrder(null)
                        setDeleteTarget(detailOrder)
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                      Hapus
                    </Button>
                  </div>
                </>
              )
            })()}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Hapus pesanan?"
        description={
          deleteTarget
            ? `Yakin hapus pesanan ${deleteTarget.order_number ?? ''} dari "${deleteTarget.customers?.name ?? '-'}"?`
            : ''
        }
        confirmLabel="Hapus"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  )
}
