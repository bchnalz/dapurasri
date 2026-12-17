import { useState, useCallback, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Plus, Copy, ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { FabButton, FabDock, FabSpacer } from '@/components/common/Fab'
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover'
import { TransactionList } from './Transactions/TransactionList'
import { SalesEntryDialog } from './Transactions/SalesEntryDialog'
import { SalesInvoicePreviewDialog } from './Transactions/SalesInvoicePreviewDialog'
import { SalesDetailDialog } from './Transactions/SalesDetailDialog'
import { PurchaseEntryDialog } from './Transactions/PurchaseEntryDialog'
import { PurchaseDetailDialog } from './Transactions/PurchaseDetailDialog'
import { CustomInvoiceDialog } from './Transactions/CustomInvoiceDialog'

export default function Transactions() {
  const location = useLocation()
  const navigate = useNavigate()
  const [refreshKey, setRefreshKey] = useState(0)
  const [salesEntryOpen, setSalesEntryOpen] = useState(false)
  const [salesPreviewOpen, setSalesPreviewOpen] = useState(false)
  const [salesPreviewPayload, setSalesPreviewPayload] = useState(null)
  const [salesReturnPayload, setSalesReturnPayload] = useState(null)
  const [editingSales, setEditingSales] = useState(null)
  const [detailSalesId, setDetailSalesId] = useState(null)
  const [purchaseEntryOpen, setPurchaseEntryOpen] = useState(false)
  const [editingPurchase, setEditingPurchase] = useState(null)
  const [detailPurchaseId, setDetailPurchaseId] = useState(null)
  const [customInvoiceOpen, setCustomInvoiceOpen] = useState(false)
  const [customInvoiceReturnPayload, setCustomInvoiceReturnPayload] = useState(null)
  const [fabOpen, setFabOpen] = useState(false)

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), [])

  useEffect(() => {
    const prefill = location.state?.salesPrefillFromOrder
    if (!prefill) return

    setSalesPreviewOpen(false)
    setSalesPreviewPayload(null)
    setEditingSales(null)
    setSalesReturnPayload(prefill)
    setSalesEntryOpen(true)

    navigate(location.pathname, { replace: true, state: null })
  }, [location.pathname, location.state, navigate])

  function openNewSales() {
    setEditingSales(null)
    setSalesEntryOpen(true)
  }

  function openEditSales(row) {
    setEditingSales(row)
    setSalesEntryOpen(true)
  }

  function onSalesGenerateInvoice(payload) {
    setSalesEntryOpen(false)
    setSalesPreviewPayload(payload)
    setSalesPreviewOpen(true)
  }

  function onSalesConfirm() {
    setSalesPreviewOpen(false)
    setSalesPreviewPayload(null)
    setSalesReturnPayload(null)
    setEditingSales(null)
    refresh()
  }

  function onSalesPreviewBack() {
    if (!salesPreviewPayload) return
    setSalesPreviewOpen(false)
    setSalesReturnPayload(salesPreviewPayload)
    setEditingSales(salesPreviewPayload.editingTransaction ?? null)
    setSalesEntryOpen(true)
  }

  function openNewPurchase() {
    setEditingPurchase(null)
    setPurchaseEntryOpen(true)
  }

  function openEditPurchase(row) {
    setEditingPurchase(row)
    setPurchaseEntryOpen(true)
  }

  function onPurchaseSaved() {
    setPurchaseEntryOpen(false)
    setEditingPurchase(null)
    refresh()
  }

  function openCustomInvoice() {
    setCustomInvoiceOpen(true)
  }

  function onCustomInvoiceGenerateInvoice(payload) {
    setCustomInvoiceOpen(false)
    setSalesPreviewPayload(payload)
    setSalesPreviewOpen(true)
  }

  function onCustomInvoicePreviewBack() {
    if (!salesPreviewPayload?.isCustomInvoice) return
    setSalesPreviewOpen(false)
    setCustomInvoiceReturnPayload(salesPreviewPayload)
    setCustomInvoiceOpen(true)
  }

  return (
    <div>
      <TransactionList
        refreshKey={refreshKey}
        onViewSalesDetail={(row) => setDetailSalesId(row.id)}
        onViewPurchaseDetail={(row) => setDetailPurchaseId(row.id)}
        onAddSales={openNewSales}
        onAddPurchase={openNewPurchase}
        onCustomInvoice={openCustomInvoice}
      />

      <SalesEntryDialog
        open={salesEntryOpen}
        onOpenChange={(open) => {
          setSalesEntryOpen(open)
          if (!open) setSalesReturnPayload(null)
        }}
        editingTransaction={editingSales}
        returnPayload={salesReturnPayload}
        onConsumeReturnPayload={() => setSalesReturnPayload(null)}
        onSuccess={onSalesGenerateInvoice}
      />
      <SalesInvoicePreviewDialog
        open={salesPreviewOpen}
        onOpenChange={setSalesPreviewOpen}
        payload={salesPreviewPayload}
        onSuccess={onSalesConfirm}
        onBack={salesPreviewPayload?.isCustomInvoice ? onCustomInvoicePreviewBack : onSalesPreviewBack}
      />
      <CustomInvoiceDialog
        open={customInvoiceOpen}
        onOpenChange={(open) => {
          setCustomInvoiceOpen(open)
          if (!open) setCustomInvoiceReturnPayload(null)
        }}
        returnPayload={customInvoiceReturnPayload}
        onConsumeReturnPayload={() => setCustomInvoiceReturnPayload(null)}
        onSuccess={onCustomInvoiceGenerateInvoice}
      />
      <PurchaseEntryDialog
        open={purchaseEntryOpen}
        onOpenChange={setPurchaseEntryOpen}
        editingRow={editingPurchase}
        onSuccess={onPurchaseSaved}
      />
      <SalesDetailDialog
        open={!!detailSalesId}
        onOpenChange={(open) => !open && setDetailSalesId(null)}
        transactionId={detailSalesId}
        onEdit={(row) => {
          openEditSales(row)
          setDetailSalesId(null)
        }}
        onDeleted={() => {
          setDetailSalesId(null)
          refresh()
        }}
      />
      <PurchaseDetailDialog
        open={!!detailPurchaseId}
        onOpenChange={(open) => !open && setDetailPurchaseId(null)}
        transactionId={detailPurchaseId}
        onEdit={(row) => {
          openEditPurchase(row)
          setDetailPurchaseId(null)
        }}
        onDeleted={() => {
          setDetailPurchaseId(null)
          refresh()
        }}
      />

      <FabSpacer />
      <FabDock>
        <Popover open={fabOpen} onOpenChange={setFabOpen}>
          <PopoverTrigger asChild>
            <FabButton aria-label={fabOpen ? 'Tutup menu catat' : 'Catat transaksi'}>
              <Plus className={`h-5 w-5 transition-transform duration-300 ${fabOpen ? 'rotate-45' : ''}`} strokeWidth={2.5} aria-hidden="true" />
              Catat
            </FabButton>
          </PopoverTrigger>
          <PopoverContent side="top" align="end" sideOffset={12} className="w-60 p-2">
            <div className="flex flex-col gap-1">
              {[
                { label: 'Pemasukan', hint: 'Penjualan + invoice', icon: ArrowDownLeft, tone: 'bg-pemasukan-soft text-pemasukan', onClick: openNewSales },
                { label: 'Pengeluaran', hint: 'Belanja bahan, gas, dll.', icon: ArrowUpRight, tone: 'bg-pengeluaran-soft text-pengeluaran', onClick: openNewPurchase },
                { label: 'Custom invoice', hint: 'Buat invoice manual', icon: Copy, tone: 'bg-teal-50 text-teal', onClick: openCustomInvoice },
              ].map(({ label, hint, icon: Icon, tone, onClick }) => (
                <button
                  key={label}
                  type="button"
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-secondary"
                  onClick={() => { setFabOpen(false); onClick() }}
                >
                  <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${tone}`}>
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-bold">{label}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </FabDock>
    </div>
  )
}
