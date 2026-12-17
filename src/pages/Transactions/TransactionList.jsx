import { useState, useEffect, useMemo } from 'react'
import { format, startOfMonth, endOfMonth } from 'date-fns'
import { id } from 'date-fns/locale'
import { Eye, ChevronLeft, ChevronRight, Plus, Copy, ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { PageSkeleton } from '@/components/common/LoadingSpinner'
import { PageHeader } from '@/components/common/PageHeader'
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber'
import { cn } from '@/lib/utils'

export function TransactionList({
  refreshKey,
  onViewSalesDetail,
  onViewPurchaseDetail,
  onAddSales,
  onAddPurchase,
  onCustomInvoice,
}) {
  const [sales, setSales] = useState([])
  const [purchases, setPurchases] = useState([])
  const [categories, setCategories] = useState({})
  const [customers, setCustomers] = useState({})
  const [loading, setLoading] = useState(true)
  const [availableMonths, setAvailableMonths] = useState([])
  const [month, setMonth] = useState(null)

  useEffect(() => {
    supabase.from('purchase_categories').select('id, name').then(({ data }) => {
      const map = {}
      ;(data ?? []).forEach((c) => { map[c.id] = c.name })
      setCategories(map)
    })
    supabase.from('customers').select('id, name').then(({ data }) => {
      const map = {}
      ;(data ?? []).forEach((c) => { map[c.id] = c.name })
      setCustomers(map)
    })
  }, [])

  // Load available months on mount and refresh
  useEffect(() => {
    loadAvailableMonths()
  }, [refreshKey])

  async function loadAvailableMonths() {
    const [salesRes, purchasesRes] = await Promise.all([
      supabase.from('sales_transactions').select('transaction_date'),
      supabase.from('purchase_transactions').select('transaction_date'),
    ])
    const dates = [
      ...(salesRes.data ?? []).map((r) => r.transaction_date),
      ...(purchasesRes.data ?? []).map((r) => r.transaction_date),
    ]
    const monthSet = new Set(dates.map((d) => format(startOfMonth(new Date(d)), 'yyyy-MM-dd')))
    const sorted = [...monthSet].sort()
    const months = sorted.map((d) => startOfMonth(new Date(d)))
    setAvailableMonths(months)
    setMonth((prev) => {
      if (prev && months.some((m) => m.getTime() === prev.getTime())) return prev
      return months.length > 0 ? months[months.length - 1] : null
    })
  }

  // Load data for selected month
  useEffect(() => {
    if (month) loadMonthData()
  }, [month, refreshKey])

  async function loadMonthData() {
    setLoading(true)
    const from = format(startOfMonth(month), 'yyyy-MM-dd')
    const to = format(endOfMonth(month), 'yyyy-MM-dd')

    const [salesRes, purchasesRes] = await Promise.all([
      supabase
        .from('sales_transactions')
        .select('*')
        .gte('transaction_date', from)
        .lte('transaction_date', to)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('purchase_transactions')
        .select('*')
        .gte('transaction_date', from)
        .lte('transaction_date', to)
        .order('transaction_date', { ascending: false })
        .order('created_at', { ascending: false }),
    ])
    if (salesRes.error) toast.error(salesRes.error.message)
    if (purchasesRes.error) toast.error(purchasesRes.error.message)
    setSales(salesRes.data ?? [])
    setPurchases(purchasesRes.data ?? [])
    setLoading(false)
  }

  const monthIndex = month ? availableMonths.findIndex((m) => m.getTime() === month.getTime()) : -1
  const hasPrev = monthIndex > 0
  const hasNext = monthIndex >= 0 && monthIndex < availableMonths.length - 1

  function goPrev() {
    if (hasPrev) setMonth(availableMonths[monthIndex - 1])
  }
  function goNext() {
    if (hasNext) setMonth(availableMonths[monthIndex + 1])
  }

  const merged = useMemo(() => {
    const tagged = [
      ...sales.map((r) => ({ ...r, _type: 'sales', _amount: Number(r.total) })),
      ...purchases.map((r) => ({ ...r, _type: 'purchase', _amount: Number(r.amount) })),
    ]
    tagged.sort((a, b) => {
      const dateCmp = new Date(b.transaction_date) - new Date(a.transaction_date)
      if (dateCmp !== 0) return dateCmp
      return new Date(b.created_at) - new Date(a.created_at)
    })
    return tagged
  }, [sales, purchases])

  const totalSales = useMemo(() => sales.reduce((sum, r) => sum + Number(r.total), 0), [sales])
  const totalPurchases = useMemo(() => purchases.reduce((sum, r) => sum + Number(r.amount), 0), [purchases])

  const animatedSales = useAnimatedNumber(totalSales)
  const animatedPurchases = useAnimatedNumber(totalPurchases)

  function handleDetail(row) {
    if (row._type === 'sales') onViewSalesDetail?.(row)
    else onViewPurchaseDetail?.(row)
  }

  function description(row) {
    if (row._type === 'sales') {
      const customerName = String(customers[row.customer_id] ?? '').trim()
      return customerName ? `${row.transaction_no} • ${customerName}` : row.transaction_no
    }
    const vendorName = String(row.vendor_name ?? '').trim()
    return vendorName ? `${vendorName} • ${row.description}` : row.description
  }

  function category(row) {
    return row._type === 'purchase' ? (categories[row.category_id] ?? '-') : '—'
  }

  const isSales = (row) => row._type === 'sales'

  const monthLabel = month ? format(month, 'MMMM yyyy', { locale: id }) : '—'

  return (
    <>
      <PageHeader
        title="Transaksi"
        subtitle="Pemasukan dan pengeluaran per bulan."
        actions={
          <div className="hidden items-center gap-2 lg:flex">
            <Button onClick={onAddSales}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Pemasukan
            </Button>
            <Button variant="secondary" onClick={onAddPurchase}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Pengeluaran
            </Button>
            <Button variant="ghost" onClick={onCustomInvoice}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Custom invoice
            </Button>
          </div>
        }
      />

      {/* Ringkasan bulan */}
      <section aria-label="Ringkasan bulan" className="card mb-4 p-4">
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="icon" onClick={goPrev} disabled={!hasPrev} aria-label="Bulan sebelumnya">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <p className="text-base font-extrabold capitalize text-teal" aria-live="polite">{monthLabel}</p>
          <Button variant="ghost" size="icon" onClick={goNext} disabled={!hasNext} aria-label="Bulan berikutnya">
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-pemasukan-soft px-3 py-2.5">
            <p className="text-xs font-semibold text-pemasukan">Pemasukan</p>
            <p className="text-lg font-extrabold tabular-nums text-pemasukan">Rp {animatedSales.toLocaleString('id-ID')}</p>
          </div>
          <div className="rounded-xl bg-pengeluaran-soft px-3 py-2.5">
            <p className="text-xs font-semibold text-pengeluaran">Pengeluaran</p>
            <p className="text-lg font-extrabold tabular-nums text-pengeluaran">Rp {animatedPurchases.toLocaleString('id-ID')}</p>
          </div>
        </div>
      </section>

      {loading ? (
        <PageSkeleton rows={4} />
      ) : merged.length === 0 ? (
        <div className="card px-5 py-10 text-center">
          <p className="font-bold text-teal">Belum ada transaksi bulan ini</p>
          <p className="mt-1 text-sm text-muted-foreground">Tekan tombol Catat untuk menambah pemasukan atau pengeluaran.</p>
        </div>
      ) : (
      <>
      {/* Desktop table */}
      <div className="card hidden overflow-hidden lg:block" data-theme-table>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide">
              <th className="px-4 py-3">Tanggal</th>
              <th className="px-4 py-3">Keterangan</th>
              <th className="px-4 py-3">Kategori</th>
              <th className="px-4 py-3 text-right">Jumlah</th>
              <th className="w-14 px-2 py-3"><span className="sr-only">Aksi</span></th>
            </tr>
          </thead>
          <tbody>
            {merged.map((row) => (
              <tr key={`${row._type}-${row.id}`} className="border-b transition-colors last:border-0">
                <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-muted-foreground">
                  {format(new Date(row.transaction_date), 'dd MMM yyyy', { locale: id })}
                </td>
                <td className="max-w-[260px] truncate px-4 py-2.5 font-medium" title={description(row)}>
                  {description(row)}
                </td>
                <td className="px-4 py-2.5 text-muted-foreground">{category(row)}</td>
                <td className={cn('whitespace-nowrap px-4 py-2.5 text-right font-bold tabular-nums', isSales(row) ? 'text-pemasukan' : 'text-pengeluaran')}>
                  {isSales(row) ? '+ ' : '− '}Rp {row._amount.toLocaleString('id-ID')}
                </td>
                <td className="px-2 py-1 text-right">
                  <Button variant="ghost" size="icon" onClick={() => handleDetail(row)} aria-label={`Detail ${description(row)}`}>
                    <Eye className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile list */}
      <ul className="card divide-y divide-border overflow-hidden lg:hidden">
        {merged.map((row, i) => (
          <li key={`${row._type}-${row.id}`}>
            <button
              type="button"
              className="animate-card-in flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-mint-50"
              style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}
              onClick={() => handleDetail(row)}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'grid h-10 w-10 shrink-0 place-items-center rounded-full',
                  isSales(row) ? 'bg-pemasukan-soft text-pemasukan' : 'bg-pengeluaran-soft text-pengeluaran'
                )}
              >
                {isSales(row) ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{description(row)}</span>
                <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="tabular-nums">{format(new Date(row.transaction_date), 'dd MMM', { locale: id })}</span>
                  {row._type === 'purchase' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{categories[row.category_id] ?? '-'}</span>
                    </>
                  )}
                </span>
              </span>
              <span className={cn('shrink-0 text-sm font-bold tabular-nums', isSales(row) ? 'text-pemasukan' : 'text-pengeluaran')}>
                {isSales(row) ? '+' : '−'}Rp {row._amount.toLocaleString('id-ID')}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-center text-xs text-muted-foreground">{merged.length} transaksi</p>
      </>
      )}
    </>
  )
}
