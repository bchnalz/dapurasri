import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'

// Judul halaman gaya JAM: besar, tebal, rata kiri. `back` = tautan kembali.
export function PageHeader({ title, subtitle, back, actions, className }) {
  return (
    <div className={cn('mb-5 flex items-end justify-between gap-3 lg:mb-6', className)}>
      <div className="min-w-0">
        {back && (
          <Link
            to={back}
            className="-ml-2 mb-1 inline-flex h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-teal"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Kembali
          </Link>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-teal lg:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}
