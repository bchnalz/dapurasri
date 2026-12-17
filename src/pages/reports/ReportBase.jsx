import { useEffect, useMemo, useState } from 'react'
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns'
import { id as idLocale } from 'date-fns/locale'
import { toast } from 'sonner'
import { FileSpreadsheet, Filter, TrendingUp, TrendingDown } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { PageSkeleton } from '@/components/common/LoadingSpinner'
import { PageHeader } from '@/components/common/PageHeader'
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber'

/**
 * @param {{ mode: 'sales' | 'purchases' }} props
 */
export function ReportBase({ mode }) {
  const isSales = mode === 'sales'

  const [products, setProducts] = useState([])
  const [productId, setProductId] = useState('all')
  const [paymentMethods, setPaymentMethods] = useState([])
  const [paymentMethodId, setPaymentMethodId] = useState('all')

  const [dateFrom, setDateFrom] = useState(() =>
    format(startOfMonth(subMonths(new Date(), 1)), 'yyyy-MM-dd')
  )
  const [dateTo, setDateTo] = useState(() => format(endOfMonth(new Date()), 'yyyy-MM-dd'))

  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [hasSearched, setHasSearched] = useState(false)

  const animatedTotal = useAnimatedNumber(total)

  useEffect(() => {
    const loaders = [
      supabase.from('payment_methods').select('id, name').order('name'),
    ]
    if (isSales) loaders.unshift(supabase.from('products').select('id, name').order('name'))

    Promise.all(loaders).then((res) => {
      if (isSales) {
        const [productsRes, paymentMethodsRes] = res
        setProducts(productsRes.data ?? [])
        setPaymentMethods(paymentMethodsRes.data ?? [])
      } else {
        const [paymentMethodsRes] = res
        setPaymentMethods(paymentMethodsRes.data ?? [])
      }
    })
  }, [isSales])

  const title = useMemo(() => {
    if (isSales) return 'Laporan Penjualan'
    return 'Laporan Pengeluaran'
  }, [isSales])

  const TitleIcon = isSales ? TrendingUp : TrendingDown

  async function applyFilter() {
    setLoading(true)
    setRows([])
    setTotal(0)
    setHasSearched(true)

    try {
      if (isSales) {
        let salesQuery = supabase
          .from('sales_transactions')
          .select('id, transaction_no, transaction_date, total, customer_id')
          .gte('transaction_date', dateFrom)
          .lte('transaction_date', dateTo)
          .order('transaction_date', { ascending: true })

        if (paymentMethodId && paymentMethodId !== 'all') {
          salesQuery = salesQuery.eq('payment_method_id', paymentMethodId)
        }
        if (productId && productId !== 'all') {
          const { data: detailIds, error: detailErr } = await supabase
            .from('sales_details')
            .select('sales_transaction_id')
            .eq('product_id', productId)
          if (detailErr) {
            toast.error(detailErr.message)
            return
          }
          const ids = [...new Set((detailIds ?? []).map((d) => d.sales_transaction_id))]
          if (ids.length === 0) {
            setRows([])
            return
          }
          salesQuery = salesQuery.in('id', ids)
        }

        const salesRes = await salesQuery
        if (salesRes.error) {
          toast.error(salesRes.error.message)
          return
        }

        const sales = salesRes.data ?? []
        const customerIds = [...new Set(sales.map((r) => r.customer_id).filter(Boolean))]
        let customerById = {}
        if (customerIds.length) {
          const { data: customersRes } = await supabase
            .from('customers')
            .select('id, name')
            .in('id', customerIds)
          customerById = Object.fromEntries((customersRes ?? []).map((c) => [c.id, c.name]))
        }
        setTotal(sales.reduce((sum, r) => sum + Number(r.total), 0))
        setRows(
          sales
            .map((r) => ({
              date: r.transaction_date,
              description: customerById[r.customer_id]
                ? `${r.transaction_no} - ${customerById[r.customer_id]}`
                : r.transaction_no,
              amount: Number(r.total),
            }))
            .sort((a, b) => new Date(a.date) - new Date(b.date))
        )
        return
      }

      let purchasesQuery = supabase
        .from('purchase_transactions')
        .select('id, description, amount, transaction_date, vendor_name')
        .gte('transaction_date', dateFrom)
        .lte('transaction_date', dateTo)
        .order('transaction_date', { ascending: true })

      if (paymentMethodId && paymentMethodId !== 'all') {
        purchasesQuery = purchasesQuery.eq('payment_method_id', paymentMethodId)
      }

      const purchasesRes = await purchasesQuery
      if (purchasesRes.error) {
        toast.error(purchasesRes.error.message)
        return
      }

      const purchases = purchasesRes.data ?? []
      setTotal(purchases.reduce((sum, r) => sum + Number(r.amount), 0))
      setRows(
        purchases
          .map((r) => ({
            date: r.transaction_date,
            description: r.vendor_name
              ? `${r.vendor_name} - ${r.description}`
              : r.description,
            amount: Number(r.amount),
          }))
          .sort((a, b) => new Date(a.date) - new Date(b.date))
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleExportExcel() {
    if (!rows.length) {
      toast.error('Tidak ada data untuk diexport')
      return
    }

    const { default: ExcelJS } = await import('exceljs')
    const wb = new ExcelJS.Workbook()
    const ws = wb.addWorksheet('Laporan')

    ws.columns = [
      { header: 'Tanggal', key: 'tanggal', width: 14 },
      { header: 'Keterangan', key: 'keterangan', width: 32 },
      { header: 'Nominal', key: 'nominal', width: 16 },
    ]

    rows.forEach((r) => {
      ws.addRow({
        tanggal: format(new Date(r.date), 'yyyy-MM-dd'),
        keterangan: r.description,
        nominal: r.amount,
      })
    })

    ws.getRow(1).font = { bold: true }
    ws.getColumn('nominal').numFmt = '#,##0'

    const typeLabel = isSales ? 'penjualan' : 'pengeluaran'
    const filename = `laporan-${typeLabel}-${dateFrom}-${dateTo}.xlsx`

    const buffer = await wb.xlsx.writeBuffer()
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const accent = isSales
    ? { text: 'text-pemasukan', soft: 'bg-pemasukan-soft text-pemasukan' }
    : { text: 'text-pengeluaran', soft: 'bg-pengeluaran-soft text-pengeluaran' }

  const periodLabel = (() => {
    try {
      const from = format(new Date(dateFrom), 'dd MMM yyyy', { locale: idLocale })
      const to = format(new Date(dateTo), 'dd MMM yyyy', { locale: idLocale })
      return `${from} — ${to}`
    } catch {
      return ''
    }
  })()

  return (
    <div>
      <PageHeader back="/reports" title={title} subtitle={hasSearched && periodLabel ? periodLabel : 'Atur filter lalu tekan Terapkan.'} />

      {/* Filter panel */}
      <section aria-label="Filter laporan" className="card mb-5 p-4">
        <div className="mb-3 flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <span className="text-sm font-bold text-teal">Filter</span>
        </div>

        <div className="grid grid-cols-2 gap-3 lg:flex lg:flex-wrap lg:items-end lg:gap-4">
          {isSales && (
            <div className="col-span-2 lg:min-w-[200px]">
              <Label className="mb-2">
                Produk
              </Label>
              <Select value={productId} onValueChange={setProductId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Semua produk" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua produk</SelectItem>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="col-span-2 lg:min-w-[200px]">
            <Label className="mb-2">
              Metode Pembayaran
            </Label>
            <Select value={paymentMethodId} onValueChange={setPaymentMethodId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Semua metode" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua metode</SelectItem>
                {paymentMethods.map((pm) => (
                  <SelectItem key={pm.id} value={String(pm.id)}>{pm.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="min-w-0 lg:min-w-[160px]">
            <Label htmlFor="report-from" className="mb-2">
              Dari tanggal
            </Label>
            <Input
              id="report-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full"
            />
          </div>

          <div className="min-w-0 lg:min-w-[160px]">
            <Label htmlFor="report-to" className="mb-2">
              Sampai tanggal
            </Label>
            <Input
              id="report-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full"
            />
          </div>

          <div className="col-span-2 flex gap-2 lg:pt-1">
            <Button onClick={applyFilter} disabled={loading} className="flex-1 lg:flex-none">
              {loading ? 'Memuat...' : 'Terapkan'}
            </Button>
            <Button
              variant="outline"
              onClick={handleExportExcel}
              disabled={loading || rows.length === 0}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export
            </Button>
          </div>
        </div>
      </section>

      {/* Content */}
      {loading ? (
        <PageSkeleton rows={3} />
      ) : hasSearched ? (
        <>
          {/* Summary card */}
          <div className="animate-card-in mb-4 lg:max-w-xs">
            <div className="card p-4">
              <p className="label-caps">
                Total {isSales ? 'Penjualan' : 'Pengeluaran'}
              </p>
              <p className={`mt-1 text-3xl font-extrabold tracking-tight tabular-nums ${accent.text}`}>
                Rp {animatedTotal.toLocaleString('id-ID')}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {rows.length} transaksi
              </p>
            </div>
          </div>

          {/* Desktop table */}
          <div
            className="card hidden overflow-hidden lg:block"
            data-theme-table
          >
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left p-3 text-xs font-semibold uppercase tracking-wide">Tanggal</th>
                  <th className="text-left p-3 text-xs font-semibold uppercase tracking-wide">Keterangan</th>
                  <th className="text-right p-3 text-xs font-semibold uppercase tracking-wide">Nominal</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={3} className="text-center text-muted-foreground py-10 text-sm">
                      Tidak ada data untuk periode ini
                    </td>
                  </tr>
                )}
                {rows.map((r, i) => (
                  <tr
                    key={i}
                    className="animate-row-in border-b last:border-0 transition-colors hover:bg-muted/30"
                    style={{ animationDelay: `${i * 40}ms` }}
                  >
                    <td className="p-3 whitespace-nowrap text-sm">
                      {format(new Date(r.date), 'dd MMM yyyy', { locale: idLocale })}
                    </td>
                    <td className="p-3 text-sm max-w-[300px] truncate" title={r.description}>
                      {r.description}
                    </td>
                    <td className={`p-3 text-right whitespace-nowrap font-semibold tabular-nums ${accent.text}`}>
                      Rp {r.amount.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="card divide-y divide-border overflow-hidden lg:hidden">
            {rows.length === 0 && (
              <p className="text-center text-sm text-muted-foreground py-10">
                Tidak ada data untuk periode ini
              </p>
            )}
            {rows.map((r, i) => (
              <div
                key={i}
                className="animate-card-in px-4 py-3"
                style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {format(new Date(r.date), 'dd MMM yyyy', { locale: idLocale })}
                  </span>
                  <span className={`text-sm font-bold tabular-nums ${accent.text}`}>
                    Rp {r.amount.toLocaleString('id-ID')}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-sm font-medium">{r.description}</p>
              </div>
            ))}
          </div>

          {rows.length > 0 && (
            <p className="text-xs text-muted-foreground mt-3 text-center animate-chip-in">
              {rows.length} transaksi ditampilkan
            </p>
          )}
        </>
      ) : (
        <div className="card flex flex-col items-center px-5 py-10 text-center">
          <div className={`mb-3 grid h-14 w-14 place-items-center rounded-full ${accent.soft}`}>
            <TitleIcon className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="text-sm text-muted-foreground">
            Atur filter lalu tekan <span className="font-medium text-foreground">Terapkan</span> untuk melihat laporan.
          </p>
        </div>
      )}
    </div>
  )
}
