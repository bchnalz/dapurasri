import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = {
  default: 'bg-primary text-primary-foreground hover:bg-teal-700 dark:hover:bg-primary/90',
  accent: 'bg-salmon text-on-salmon hover:bg-salmon-600 dark:text-teal-700',
  destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  outline: 'border border-input bg-card text-foreground hover:bg-mint-50 hover:border-primary/40',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-accent',
  ghost: 'text-foreground hover:bg-secondary hover:text-secondary-foreground',
  link: 'text-primary underline-offset-4 hover:underline',
}

const buttonSizes = {
  default: 'h-11 px-5',
  sm: 'h-10 px-4',
  lg: 'h-12 px-6 text-base',
  icon: 'h-11 w-11',
}

const base =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[background-color,color,border-color,transform,box-shadow] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0'

export function getButtonClass({ variant = 'default', size = 'default' } = {}) {
  return cn(base, buttonVariants[variant] ?? buttonVariants.default, buttonSizes[size] ?? buttonSizes.default)
}

export const Button = forwardRef(
  ({ className, variant = 'default', size = 'default', asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? 'span' : 'button'
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type ?? 'button'}
        className={cn(getButtonClass({ variant, size }), className)}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'
