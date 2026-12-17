// Slip upah produksi dalam bentuk PDF (A5), dibuat di browser dengan jsPDF.
import { formatQty, formatRp, slipData } from '@/lib/wages'

const TEAL = [15, 73, 83]
const MUTED = [82, 106, 111]
const LINE = [219, 230, 231]
const SOFT = [231, 240, 241]

async function loadImage(src) {
  try {
    const res = await fetch(src)
    const blob = await res.blob()
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

/**
 * Membuat PDF slip untuk satu pegawai.
 * @returns {Promise<{ blob: Blob, fileName: string, total: number }>}
 */
export async function makeSlipPdf({ name, employeeId, periodText, jobs, rates, steps, dateText, printedText }) {
  const { jsPDF } = await import('jspdf')
  const { lines, total } = slipData({ employeeId, jobs, rates, steps })

  const doc = new jsPDF({ unit: 'mm', format: 'a5' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 12
  let y = M

  const logo = await loadImage('/logo-dapurasri.png')
  if (logo) doc.addImage(logo, 'PNG', M, y, 40, 10)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(...TEAL)
  doc.text('SLIP UPAH PRODUKSI', W - M, y + 5, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text(`Dicetak ${printedText}`, W - M, y + 10, { align: 'right' })
  y += 16
  doc.setDrawColor(...TEAL)
  doc.setLineWidth(0.6)
  doc.line(M, y, W - M, y)
  y += 7

  const field = (label, value, x) => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text(label, x, y)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(20, 30, 32)
    doc.text(value, x, y + 5.5)
  }
  field('Nama pegawai', name, M)
  field('Periode', periodText, W / 2)
  y += 13

  // Tabel rincian
  const cols = [
    { title: 'Tanggal', w: 21 },
    { title: 'Pekerjaan', w: 33 },
    { title: 'Jumlah', w: 19, align: 'right' },
    { title: 'Tarif', w: 18, align: 'right' },
    { title: 'Dibagi', w: 12, align: 'right' },
    { title: 'Fee', w: 21, align: 'right' },
  ]
  const drawRow = (cells, { header = false, fill = null } = {}) => {
    const h = 7
    if (fill) {
      doc.setFillColor(...fill)
      doc.rect(M, y, W - 2 * M, h, 'F')
    }
    doc.setFont('helvetica', header ? 'bold' : 'normal')
    doc.setFontSize(header ? 7.5 : 8.5)
    doc.setTextColor(...(header ? TEAL : [20, 30, 32]))
    let x = M + 1.5
    cols.forEach((c, i) => {
      const text = doc.splitTextToSize(String(cells[i]), c.w - 2)[0]
      if (c.align === 'right') doc.text(text, x + c.w - 3, y + 4.8, { align: 'right' })
      else doc.text(text, x, y + 4.8)
      x += c.w
    })
    y += h
    if (!header) {
      doc.setDrawColor(...LINE)
      doc.setLineWidth(0.2)
      doc.line(M, y, W - M, y)
    }
  }
  const header = () => drawRow(cols.map((c) => c.title.toUpperCase()), { header: true, fill: SOFT })
  header()
  if (lines.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9)
    doc.setTextColor(...MUTED)
    doc.text('Tidak ada pekerjaan di periode ini.', M + 1.5, y + 6)
    y += 10
  }
  for (const l of lines) {
    if (y > H - 40) {
      doc.addPage()
      y = M
      header()
    }
    drawRow([
      dateText(l.date),
      l.label,
      formatQty(l.qty, l.unit),
      formatRp(l.rate).replace('Rp ', ''),
      l.workers > 1 ? `÷ ${l.workers}` : '-',
      formatRp(l.fee),
    ])
  }

  // Total
  y += 4
  doc.setFillColor(...TEAL)
  doc.roundedRect(M, y, W - 2 * M, 12, 2, 2, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('TOTAL DITERIMA', M + 4, y + 7.8)
  doc.setFontSize(13)
  doc.text(formatRp(total), W - M - 4, y + 8, { align: 'right' })
  y += 18

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(...MUTED)
  const note = doc.splitTextToSize(
    'Fee = jumlah × tarif step ÷ jumlah orang yang mengerjakan pekerjaan itu. Total dibulatkan ke rupiah terdekat.',
    W - 2 * M
  )
  doc.text(note, M, y)

  // Tanda terima
  const sy = Math.max(y + 14, H - 32)
  if (sy < H - 12) {
    doc.setFontSize(8)
    doc.text('Diterima oleh,', W - M - 45, sy)
    doc.setDrawColor(...MUTED)
    doc.line(W - M - 45, sy + 16, W - M, sy + 16)
    doc.setTextColor(20, 30, 32)
    doc.text(name, W - M - 45, sy + 20)
  }

  const safe = (s) => String(s).replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
  return { blob: doc.output('blob'), fileName: `Slip-upah-${safe(name)}-${safe(periodText)}.pdf`, total }
}
