import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

export const fieldClass =
  'flex h-12 w-full rounded-xl border border-input bg-card px-4 py-2 text-base text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-4 focus:ring-mint disabled:cursor-not-allowed disabled:opacity-50 md:h-11 md:text-sm'

export const Input = forwardRef(({ className, type = 'text', ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(fieldClass, 'file:border-0 file:bg-transparent file:text-sm file:font-medium', className)}
    {...props}
  />
))
Input.displayName = 'Input'
