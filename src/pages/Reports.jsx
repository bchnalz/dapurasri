import { TrendingUp, TrendingDown } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { HubList } from '@/components/common/HubList'

const items = [
  { to: '/reports/sales', title: 'Laporan penjualan', description: 'Per periode, produk, dan metode pembayaran.', icon: TrendingUp },
  { to: '/reports/expenses', title: 'Laporan pengeluaran', description: 'Per periode dan metode pembayaran.', icon: TrendingDown },
]

export default function Reports() {
  return (
    <>
      <PageHeader title="Laporan" subtitle="Pilih laporan, atur filter, lalu ekspor bila perlu." />
      <HubList items={items} />
    </>
  )
}
