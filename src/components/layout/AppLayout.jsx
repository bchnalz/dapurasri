import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { BadgePercent, BarChart3, ClipboardList, Database, Download, HandCoins, Home, Loader2, LogOut, Moon, Receipt, Sun } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Logo } from '@/components/common/Logo'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'

const nav = [
  { to: '/dashboard', label: 'Beranda', icon: Home },
  { to: '/transactions', label: 'Transaksi', icon: Receipt },
  { to: '/orders', label: 'Pesanan', icon: ClipboardList },
  { to: '/wages', label: 'Upah', icon: HandCoins },
  { to: '/reports', label: 'Laporan', icon: BarChart3 },
  { to: '/master', label: 'Master', icon: Database },
]

function useIsActive() {
  const { pathname } = useLocation()
  return (to) => pathname === to || pathname.startsWith(`${to}/`)
}

function useTheme() {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'))
  function toggle() {
    const next = !isDark
    setIsDark(next)
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
  }
  return { isDark, toggle }
}

function Avatar({ email, size = 'h-10 w-10' }) {
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-full bg-mint font-bold uppercase text-teal ring-2 ring-white dark:ring-transparent', size)}>
      {(email?.[0] ?? '?')}
    </span>
  )
}

function BackupButton({ className, email }) {
  const [progress, setProgress] = useState(null)
  async function run() {
    setProgress('0')
    try {
      const { downloadBackup } = await import('@/lib/backup')
      const { filename, total, failed } = await downloadBackup({
        email,
        onProgress: (n, all) => setProgress(`${n}/${all}`),
      })
      if (failed.length) {
        toast.warning(`Backup terunduh, tapi ${failed.length} tabel gagal: ${failed.map((f) => f.name).join(', ')}. Lihat sheet Ringkasan.`, { duration: 10000 })
      } else {
        toast.success(`Backup terunduh: ${filename} (${total.toLocaleString('id-ID')} baris)`, { duration: 6000 })
      }
    } catch (e) {
      toast.error(`Backup gagal: ${e.message}`)
    } finally {
      setProgress(null)
    }
  }
  const busy = progress !== null
  return (
    <button type="button" className={className} onClick={run} disabled={busy} aria-busy={busy}>
      {busy ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : <Download className="h-5 w-5 text-muted-foreground" />}
      {busy ? `Menyiapkan backup… ${progress === '0' ? '' : progress}` : 'Backup data (Excel)'}
    </button>
  )
}

function AccountSheet({ open, onOpenChange, email }) {
  const { signOut } = useAuth()
  const { isDark, toggle } = useTheme()
  const row =
    'flex h-12 w-full items-center gap-3 rounded-2xl px-4 text-left text-sm font-semibold transition-colors hover:bg-secondary'
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader className="flex-row items-center gap-3">
          <Avatar email={email} size="h-12 w-12" />
          <div className="min-w-0">
            <DialogTitle className="text-lg">Akun</DialogTitle>
            <DialogDescription className="truncate">{email}</DialogDescription>
          </div>
        </DialogHeader>
        <div className="flex flex-col gap-1">
          <Link to="/master/wage-rates" className={row} onClick={() => onOpenChange(false)}>
            <BadgePercent className="h-5 w-5 text-muted-foreground" />
            Pengaturan tarif upah
          </Link>
          <BackupButton className={cn(row, 'disabled:opacity-70')} email={email} />
          <button type="button" className={row} onClick={toggle}>
            {isDark ? <Sun className="h-5 w-5 text-muted-foreground" /> : <Moon className="h-5 w-5 text-muted-foreground" />}
            {isDark ? 'Tema terang' : 'Tema gelap'}
          </button>
          <button
            type="button"
            className={cn(row, 'text-destructive hover:bg-pengeluaran-soft')}
            onClick={() => {
              onOpenChange(false)
              signOut()
            }}
          >
            <LogOut className="h-5 w-5" />
            Keluar
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Sidebar({ email, onAccount }) {
  const isActive = useIsActive()
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-teal/10 bg-sidebar px-4 py-6 lg:flex print:hidden">
      <Link to="/dashboard" className="px-2">
        <Logo className="h-9" />
      </Link>
      <ul className="mt-10 space-y-1">
        {nav.map(({ to, label, icon: Icon }) => {
          const active = isActive(to)
          return (
            <li key={to}>
              <NavLink
                to={to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                  active ? 'bg-mint text-teal' : 'text-muted-foreground hover:bg-teal-50 hover:text-teal'
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={onAccount}
        className="mt-auto flex items-center gap-3 rounded-2xl bg-background p-3 text-left transition hover:bg-teal-50"
      >
        <Avatar email={email} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold text-foreground">{email ?? 'Akun'}</span>
          <span className="block text-xs text-muted-foreground">Pengaturan & keluar</span>
        </span>
      </button>
    </aside>
  )
}

// Tab bar mobile: ikon saja, tab aktif melebar jadi pill yang membuka labelnya.
function BottomNav() {
  const isActive = useIsActive()
  return (
    <nav
      aria-label="Navigasi utama"
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-teal/10 bg-card/95 backdrop-blur lg:hidden print:hidden"
    >
      <ul className="mx-auto flex max-w-md items-center justify-around px-2 pt-2">
        {nav.map(({ to, label, icon: Icon }) => {
          const active = isActive(to)
          return (
            <li key={to}>
              <Link
                to={to}
                aria-current={active ? 'page' : undefined}
                aria-label={active ? undefined : label}
                className={cn(
                  'tab-pill group flex h-11 items-center rounded-full px-3.5',
                  active ? 'bg-mint text-teal' : 'text-muted-foreground hover:text-teal'
                )}
              >
                <span className="grid place-items-center transition-transform duration-150 group-active:scale-90">
                  <Icon className="h-[22px] w-[22px]" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="tab-label grid" data-open={active || undefined}>
                  <span className="min-w-0 overflow-hidden whitespace-nowrap">
                    <span className="block pl-2 text-sm font-bold">{label}</span>
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

export function AppLayout() {
  const { session } = useAuth()
  const { pathname } = useLocation()
  const email = session?.user?.email
  const [accountOpen, setAccountOpen] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="relative isolate mx-auto min-h-dvh max-w-md pb-28 md:max-w-2xl lg:max-w-none lg:pb-12 lg:pl-64">
      {/* Mobile: sapuan mint ke blush dengan cahaya koral di atas setiap halaman. */}
      <div aria-hidden="true" className="atas-warna pointer-events-none absolute inset-x-0 top-0 -z-10 h-80 lg:hidden" />
      <header className="sticky top-0 z-20 flex items-center justify-between bg-linear-to-r from-mint/90 to-blush/90 px-5 dark:from-card/95 dark:to-card/95 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] backdrop-blur lg:hidden">
        <Link to="/dashboard" aria-label="Beranda">
          <Logo />
        </Link>
        <button type="button" onClick={() => setAccountOpen(true)} aria-label="Akun, pengaturan, dan keluar" className="rounded-full">
          <Avatar email={email} />
        </button>
      </header>
      <Sidebar email={email} onAccount={() => setAccountOpen(true)} />
      <main className="px-5 pt-4 lg:mx-auto lg:max-w-6xl lg:px-10 lg:pt-10">
        <div key={pathname} className="page-dissolve">
          <Outlet />
        </div>
      </main>
      <BottomNav />
      <AccountSheet open={accountOpen} onOpenChange={setAccountOpen} email={email} />
    </div>
  )
}
