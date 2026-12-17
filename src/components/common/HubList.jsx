import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

// Daftar menu bergaya kartu: ikon di lingkaran mint, judul, keterangan, panah.
export function HubList({ items }) {
  return (
    <ul className="grid gap-3 lg:grid-cols-2 lg:max-w-4xl">
      {items.map(({ to, title, description, icon: Icon }, i) => (
        <li key={to}>
          <Link
            to={to}
            className="card animate-card-in group flex items-center gap-4 p-4 transition-transform active:scale-[0.99]"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-mint text-teal">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-teal">{title}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  )
}
