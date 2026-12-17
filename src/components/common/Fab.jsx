import { forwardRef } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

// Tombol aksi melayang (mobile saja), duduk tepat di atas tab bar.
// Dirender ke <body> supaya filter animasi halaman tidak menggesernya.
export const FabButton = forwardRef(({ className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    className={cn(
      'animate-dissolve flex items-center gap-2 rounded-full bg-salmon px-5 py-4 font-bold text-on-salmon shadow-lg shadow-salmon/40 dark:shadow-black/40 transition-transform active:scale-95',
      className
    )}
    {...props}
  >
    {children}
  </button>
))
FabButton.displayName = 'FabButton'

export function FabDock({ children }) {
  return createPortal(
    <div className="fixed bottom-[calc(76px+max(env(safe-area-inset-bottom),0.5rem))] right-5 z-30 md:right-[calc(50%-13rem)] lg:hidden">
      {children}
    </div>,
    document.body
  )
}

// Ruang kosong supaya tombol melayang tidak menutupi entri terakhir.
export function FabSpacer() {
  return <div className="h-20 lg:hidden" aria-hidden="true" />
}
