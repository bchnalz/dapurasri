import { cn } from '@/lib/utils'

// Logo berwarna emas di atas latar terang; versi -dark untuk mode gelap.
export function Logo({ className }) {
  return (
    <>
      <img src="/logo-dapurasri.png" alt="Dapur Asri" width="250" height="63" className={cn('h-8 w-auto dark:hidden', className)} />
      <img src="/logo-dapurasri-dark.png" alt="Dapur Asri" width="250" height="63" className={cn('hidden h-8 w-auto dark:block', className)} />
    </>
  )
}
