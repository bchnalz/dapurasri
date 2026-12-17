import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Logo } from '@/components/common/Logo'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { useAuth } from '@/contexts/AuthContext'
import { isSupabaseConfigured, supabaseConfigError } from '@/lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { session, loading: authLoading, signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname ?? '/dashboard'

  useEffect(() => {
    if (!authLoading && session) {
      navigate(from, { replace: true })
    }
  }, [authLoading, session, navigate, from])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { error: err } = await signIn(email, password)
      if (err) {
        const msg = err.message ?? 'Login gagal'
        setError(msg)
        toast.error(msg)
        return
      }
      navigate(from, { replace: true })
    } finally {
      setLoading(false)
    }
  }

  if (authLoading) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <LoadingSpinner />
      </div>
    )
  }

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-10 pt-[calc(env(safe-area-inset-top)+1.5rem)] lg:max-w-4xl lg:px-10 lg:pt-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 rounded-b-[48px] bg-mint" />
      <Logo className="h-9" />

      <section className="card animate-dissolve mt-8 overflow-hidden lg:mt-14 lg:grid lg:grid-cols-[1.1fr_1fr]">
        <div className="bg-teal px-6 pb-8 pt-7 text-white dark:bg-teal-50 lg:flex lg:flex-col lg:justify-center lg:px-12 lg:py-12">
          <h1 className="text-2xl font-extrabold leading-tight lg:text-[2rem]">
            Catat pesanan & transaksi dapur,<br />rapi tiap hari.
          </h1>
          <ol className="mt-5 space-y-3 text-sm">
            {['Catat pesanan masuk', 'Ubah jadi transaksi + invoice', 'Lihat laporan bulanan'].map((t, i) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-salmon text-xs font-bold text-on-salmon">{i + 1}</span>
                <span className="font-medium text-white/90">{t}</span>
              </li>
            ))}
          </ol>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-7 lg:px-12 lg:py-12">
          <div>
            <h2 className="text-xl font-extrabold text-teal">Masuk</h2>
            <p className="mt-1 text-sm text-muted-foreground">Pakai email dan password akun Dapur Asri.</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              required
              autoComplete="email"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="pr-12"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl bg-pengeluaran-soft px-4 py-3 text-sm font-medium text-pengeluaran">
              {error}
            </div>
          )}

          {!isSupabaseConfigured && (
            <div role="alert" className="rounded-xl bg-madu px-4 py-3 text-sm text-madu-700">
              {supabaseConfigError}. Isi keduanya di <code>.env.local</code>, lalu jalankan ulang server dev.
            </div>
          )}

          <Button type="submit" size="lg" className="w-full" disabled={loading || !isSupabaseConfigured}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Memuat...
              </>
            ) : (
              'Masuk'
            )}
          </Button>
        </form>
      </section>

      <p className="mt-6 text-center text-xs text-muted-foreground">&copy; {new Date().getFullYear()} Dapur Asri</p>
    </main>
  )
}
