import { Gavel, Home, Menu, Shield, UserPlus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CricketCrest } from './CricketCrest'

export function Navbar() {
  const [openForPath, setOpenForPath] = useState<string | null>(null)
  const { pathname } = useLocation()
  const open = openForPath === pathname

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenForPath(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  const desktopLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-[44px] items-center px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-amber-400 text-slate-950 shadow-sm'
        : 'text-slate-200 hover:text-amber-300 hover:bg-slate-800/70 active:bg-slate-800'
    }`

  const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-[48px] w-full items-center gap-2.5 px-4 py-3 rounded-xl text-base font-semibold transition-colors ${
      isActive
        ? 'bg-amber-400 text-slate-950 shadow-sm'
        : 'text-slate-100 hover:bg-slate-800/70 active:bg-slate-800'
    }`

  return (
    <header className="safe-header sticky top-0 z-40 border-b border-amber-500/20 bg-[#070C18]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 min-[480px]:px-5 sm:px-6">
        <Link
          to="/"
          className="flex min-h-[44px] min-w-0 items-center gap-2.5 group"
          onClick={() => setOpenForPath(null)}
        >
          <CricketCrest className="h-9 w-9 min-[480px]:h-10 min-[480px]:w-10 shrink-0 transition-transform duration-300 group-hover:scale-105" />
          <div className="min-w-0">
            <div className="font-display text-lg min-[360px]:text-xl font-extrabold tracking-wider text-white leading-none truncate">
              MPL <span className="text-amber-400">SEASON 4</span>
            </div>
            <div className="text-[9px] min-[360px]:text-[10px] font-semibold uppercase tracking-[0.1em] min-[480px]:tracking-[0.18em] text-amber-300/80 mt-0.5 truncate">
              Muslim Premier League • Kodlipete
            </div>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-2 shrink-0" aria-label="Primary navigation">
          <NavLink to="/" end className={desktopLinkClass}>
            Home
          </NavLink>
          <NavLink to="/register" className={desktopLinkClass}>
            <span className="inline-flex items-center gap-1.5">
              <UserPlus className="h-4 w-4" />
              Player Registration
            </span>
          </NavLink>
          <NavLink to="/auction" className={desktopLinkClass}>
            <span className="inline-flex items-center gap-1.5">
              <Gavel className="h-4 w-4" />
              Live Auction
            </span>
          </NavLink>
          <NavLink to="/admin" className={desktopLinkClass}>
            <span className="inline-flex items-center gap-1.5">
              <Shield className="h-4 w-4" />
              Admin Panel
            </span>
          </NavLink>
        </nav>

        <button
          type="button"
          onClick={() => setOpenForPath((prev) => (prev === pathname ? null : pathname))}
          aria-expanded={open}
          aria-controls="mobile-navigation"
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/90 text-slate-100 active:scale-95 hover:border-amber-400/50 hover:text-amber-300 transition"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-800 bg-[#080E1D] px-3 py-3 space-y-1.5 shadow-2xl"
        >
          <NavLink to="/" end className={mobileLinkClass} onClick={() => setOpenForPath(null)}>
            <Home className="h-5 w-5 shrink-0" />
            <span>Home</span>
          </NavLink>
          <NavLink to="/register" className={mobileLinkClass} onClick={() => setOpenForPath(null)}>
            <UserPlus className="h-5 w-5 shrink-0" />
            <span>Player Registration</span>
          </NavLink>
          <NavLink to="/auction" className={mobileLinkClass} onClick={() => setOpenForPath(null)}>
            <Gavel className="h-5 w-5 shrink-0" />
            <span>Live Auction</span>
          </NavLink>
          <NavLink to="/admin" className={mobileLinkClass} onClick={() => setOpenForPath(null)}>
            <Shield className="h-5 w-5 shrink-0" />
            <span>Admin Panel</span>
          </NavLink>
        </nav>
      )}
    </header>
  )
}
