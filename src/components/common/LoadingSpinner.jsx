import { cn } from '@/lib/utils'

export function LoadingSpinner({ className, ...props }) {
  return (
    <div
      className={cn('h-7 w-7 animate-spin rounded-full border-[3px] border-mint border-t-teal motion-reduce:animate-none', className)}
      role="status"
      aria-label="Memuat"
      {...props}
    />
  )
}

// Kerangka halaman yang "bernapas" saat data dimuat (gaya JAM).
export function PageSkeleton({ rows = 3 }) {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat" className="skeleton-in space-y-3 pt-1">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card h-20" />
      ))}
    </div>
  )
}
