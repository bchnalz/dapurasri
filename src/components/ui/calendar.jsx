import { DayPicker } from 'react-day-picker'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { id as localeId } from 'date-fns/locale'
import { cn } from '@/lib/utils'

function Calendar({ className, classNames, showOutsideDays = true, ...props }) {
  return (
    <DayPicker
      locale={localeId}
      showOutsideDays={showOutsideDays}
      className={cn('p-3', className)}
      classNames={{
        root: 'w-fit',
        months: 'relative flex flex-col gap-4 sm:flex-row',
        month: 'flex flex-col gap-4',
        month_caption: 'relative flex h-10 items-center justify-center',
        caption_label: 'text-sm font-bold capitalize text-teal',
        nav: 'absolute inset-x-0 z-10 flex items-center justify-between',
        button_previous: cn(
          'inline-flex h-10 w-10 items-center justify-center rounded-full text-teal transition-colors hover:bg-secondary'
        ),
        button_next: cn(
          'inline-flex h-10 w-10 items-center justify-center rounded-full text-teal transition-colors hover:bg-secondary'
        ),
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday: 'w-10 text-center text-xs font-semibold text-muted-foreground',
        week: 'mt-2 flex',
        day: 'relative h-10 w-10 p-0 text-center text-sm',
        day_button: cn(
          'inline-flex h-10 w-10 items-center justify-center rounded-full font-medium transition-colors',
          'hover:bg-accent hover:text-accent-foreground',
                    'aria-selected:bg-primary aria-selected:text-primary-foreground aria-selected:hover:bg-primary aria-selected:hover:text-primary-foreground'
        ),
        today: '[&>button]:ring-2 [&>button]:ring-salmon',
        selected: '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground',
        outside: 'text-muted-foreground opacity-50',
        disabled: 'text-muted-foreground opacity-50 pointer-events-none',
        hidden: 'invisible',
        range_start: 'rounded-l-full',
        range_end: 'rounded-r-full',
        range_middle: 'bg-accent rounded-none',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) => {
          const Icon = orientation === 'left' ? ChevronLeft : ChevronRight
          return <Icon className="h-4 w-4" />
        },
      }}
      {...props}
    />
  )
}

export { Calendar }
