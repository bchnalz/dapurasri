import { Package, FolderTree, CreditCard } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { HubList } from '@/components/common/HubList'

const items = [
  { to: '/master/products', title: 'Produk', description: 'Daftar produk, harga, dan satuan.', icon: Package },
  { to: '/master/categories', title: 'Kategori pembelian', description: 'Kelompok untuk transaksi pengeluaran.', icon: FolderTree },
  { to: '/master/payment-methods', title: 'Metode pembayaran', description: 'Tunai, transfer, QRIS, dan lainnya.', icon: CreditCard },
]

export default function Master() {
  return (
    <>
      <PageHeader title="Master data" subtitle="Data dasar yang dipakai di seluruh aplikasi." />
      <HubList items={items} />
    </>
  )
}
