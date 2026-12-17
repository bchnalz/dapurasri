import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { id } from 'date-fns/locale'
import { ChevronDown, TrendingUp, TrendingDown } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { PageSkeleton } from '@/components/common/LoadingSpinner'
import { PageHeader } from '@/components/common/PageHeader'
import { cn } from '@/lib/utils'

export default function Dashboard() {
  const [loading, setLoading] = useState(true)
  const [monthlySummaries, setMonthlySummaries] = useState([])
  const [expandedMonth, setExpandedMonth] = useState(format(new Date(), 'yyyy-MM'))
  useEffect(() => {
    loadStats()
  }, [])

  function toLocalDateString(d) {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  async function loadStats() {
    setLoading(true)

    // Only show months in 2026 (Jan–Dec)
    const year = 2026
    const months = Array.from({ length: 12 }, (_, i) => new Date(year, i, 1))
    const rangeStartDate = new Date(year, 0, 1)
    const rangeEndDate = new Date(year, 11, 31)

    const rangeStart = toLocalDateString(rangeStartDate)
    const rangeEnd = toLocalDateString(rangeEndDate)

    const [salesHeadersRes, purchasesRes] = await Promise.all([
      supabase
        .from('sales_transactions')
        .select('id, transaction_date')
        .gte('transaction_date', rangeStart)
        .lte('transaction_date', rangeEnd),
      supabase
        .from('purchase_transactions')
        .select('amount, transaction_date')
        .gte('transaction_date', rangeStart)
        .lte('transaction_date', rangeEnd),
    ])

    const salesHeaders = salesHeadersRes.error ? [] : salesHeadersRes.data ?? []
    const purchases = purchasesRes.error ? [] : purchasesRes.data ?? []

    const salesIds = salesHeaders.map((r) => r.id).filter(Boolean)
    const idToMonthKey = new Map()
    for (const row of salesHeaders) {
      if (!row?.id || !row?.transaction_date) continue
      // transaction_date is DATE (YYYY-MM-DD) -> month key YYYY-MM
      idToMonthKey.set(row.id, String(row.transaction_date).slice(0, 7))
    }

    const monthToSalesTotal = new Map()
    const monthToProducts = new Map() // monthKey -> Map(product_id -> { product_id, name, units })

    if (salesIds.length) {
      const { data: details, error: detailsError } = await supabase
        .from('sales_details')
        .select('sales_transaction_id, subtotal, quantity, product_id, products(name)')
        .in('sales_transaction_id', salesIds)

      if (!detailsError) {
        for (const row of details ?? []) {
          const monthKey = idToMonthKey.get(row.sales_transaction_id)
          if (!monthKey) continue

          // Sales total (Rp)
          monthToSalesTotal.set(
            monthKey,
            (monthToSalesTotal.get(monthKey) ?? 0) + Number(row.subtotal ?? 0)
          )

          // Per-product units sold
          const pid = row.product_id
          if (!pid) continue
          const productsMap = monthToProducts.get(monthKey) ?? new Map()
          const prev = productsMap.get(pid) ?? { product_id: pid, name: '-', units: 0 }
          const name = row.products?.name ?? prev.name ?? '-'
          productsMap.set(pid, { product_id: pid, name, units: prev.units + Number(row.quantity ?? 0) })
          monthToProducts.set(monthKey, productsMap)
        }
      }
    }

    const monthToPurchasesTotal = new Map()
    for (const row of purchases) {
      if (!row?.transaction_date) continue
      const monthKey = String(row.transaction_date).slice(0, 7)
      monthToPurchasesTotal.set(
        monthKey,
        (monthToPurchasesTotal.get(monthKey) ?? 0) + Number(row.amount ?? 0)
      )
    }

    const summaries = months
      .map((m) => {
        const monthKey = format(m, 'yyyy-MM')
        const label = format(m, 'MMMM yyyy', { locale: id })
        const productMap = monthToProducts.get(monthKey) ?? new Map()
        const products = Array.from(productMap.values()).sort((a, b) => Number(b.units) - Number(a.units))

        return {
          monthKey,
          label,
          salesTotal: monthToSalesTotal.get(monthKey) ?? 0,
          purchasesTotal: monthToPurchasesTotal.get(monthKey) ?? 0,
          products,
        }
      })
      .filter((m) => m.salesTotal > 0 || m.purchasesTotal > 0)

    const currentMonthKey = format(new Date(), 'yyyy-MM')
    summaries.sort((a, b) => {
      if (a.monthKey === currentMonthKey) return -1
      if (b.monthKey === currentMonthKey) return 1
      return 0
    })

    setMonthlySummaries(summaries)

    setLoading(false)
  }

  const currentMonthKeyRender = format(new Date(), 'yyyy-MM')
  const fmtRp = (v) => `Rp ${(Number(v) || 0).toLocaleString('id-ID')}`
  const greeting = (() => {
    const h = new Date().getHours()
    if (h < 11) return 'Selamat pagi'
    if (h < 15) return 'Selamat siang'
    if (h < 18) return 'Selamat sore'
    return 'Selamat malam'
  })()

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={`${greeting} 👋`} subtitle="Ringkasan penjualan dan pengeluaran per bulan." />

      {loading ? (
        <PageSkeleton rows={3} />
      ) : monthlySummaries.length === 0 ? (
        <div className="card px-5 py-10 text-center">
          <p className="font-bold text-teal">Belum ada transaksi tahun ini</p>
          <p className="mt-1 text-sm text-muted-foreground">Catat penjualan atau pengeluaran pertama di menu Transaksi.</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {monthlySummaries.map((m, i) => {
            const isExpanded = expandedMonth === m.monthKey
            const isCurrentMonth = m.monthKey === currentMonthKeyRender
            const profit = (Number(m.salesTotal) || 0) - (Number(m.purchasesTotal) || 0)
            const panelId = `bulan-${m.monthKey}`

            return (
              <li
                key={m.monthKey}
                className={cn(
                  'animate-card-in overflow-hidden rounded-2xl',
                  isCurrentMonth
                    ? 'bg-primary text-primary-foreground shadow-lg shadow-teal/25'
                    : 'card'
                )}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  aria-controls={panelId}
                  onClick={() => setExpandedMonth(isExpanded ? null : m.monthKey)}
                  className="block w-full px-5 pb-4 pt-4 text-left"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <h2 className={cn('text-lg font-extrabold capitalize tracking-tight', isCurrentMonth ? 'text-primary-foreground' : 'text-teal')}>
                        {m.label}
                      </h2>
                      {isCurrentMonth && (
                        <span className="chip bg-salmon text-on-salmon">Bulan ini</span>
                      )}
                    </div>
                    <ChevronDown
                      aria-hidden="true"
                      className={cn(
                        'h-5 w-5 shrink-0 transition-transform duration-300',
                        isCurrentMonth ? 'text-primary-foreground/80' : 'text-muted-foreground',
                        isExpanded && 'rotate-180'
                      )}
                    />
                  </div>

                  <p className={cn('mt-3 text-xs font-semibold uppercase tracking-wide', isCurrentMonth ? 'text-primary-foreground/75' : 'text-muted-foreground')}>
                    Laba
                  </p>
                  <p
                    className={cn(
                      'text-3xl font-extrabold tabular-nums tracking-tight',
                      isCurrentMonth
                        ? 'text-primary-foreground'
                        : profit >= 0 ? 'text-pemasukan' : 'text-pengeluaran'
                    )}
                  >
                    {profit < 0 ? '− ' : ''}{fmtRp(Math.abs(profit))}
                  </p>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className={cn('rounded-xl px-3 py-2', isCurrentMonth ? 'bg-white/10' : 'bg-pemasukan-soft')}>
                      <p className={cn('flex items-center gap-1 text-xs font-semibold', isCurrentMonth ? 'text-primary-foreground/80' : 'text-pemasukan')}>
                        <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> Penjualan
                      </p>
                      <p className={cn('text-sm font-bold tabular-nums', isCurrentMonth ? 'text-primary-foreground' : 'text-foreground')}>{fmtRp(m.salesTotal)}</p>
                    </div>
                    <div className={cn('rounded-xl px-3 py-2', isCurrentMonth ? 'bg-white/10' : 'bg-pengeluaran-soft')}>
                      <p className={cn('flex items-center gap-1 text-xs font-semibold', isCurrentMonth ? 'text-primary-foreground/80' : 'text-pengeluaran')}>
                        <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" /> Pengeluaran
                      </p>
                      <p className={cn('text-sm font-bold tabular-nums', isCurrentMonth ? 'text-primary-foreground' : 'text-foreground')}>{fmtRp(m.purchasesTotal)}</p>
                    </div>
                  </div>
                </button>

                <div id={panelId} className="collapsible-content" data-open={isExpanded}>
                  <div>
                    <div className={cn('mx-5 mb-4 border-t pt-3', isCurrentMonth ? 'border-white/15' : 'border-border')}>
                      <p className={cn('mb-2 text-xs font-semibold uppercase tracking-wide', isCurrentMonth ? 'text-primary-foreground/75' : 'text-muted-foreground')}>
                        Item terjual
                      </p>
                      {m.products.length === 0 ? (
                        <p className={cn('text-sm', isCurrentMonth ? 'text-primary-foreground/80' : 'text-muted-foreground')}>Belum ada item terjual.</p>
                      ) : (
                        <ul className="space-y-1.5">
                          {m.products.map((row) => (
                            <li key={row.product_id} className="flex items-center justify-between text-sm">
                              <span className="mr-2 truncate">{row.name}</span>
                              <span className="shrink-0 font-bold tabular-nums">
                                {(Number(row.units) || 0).toLocaleString('id-ID', { maximumFractionDigits: 3 })}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
