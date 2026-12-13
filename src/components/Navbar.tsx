import { BarChart3, CalendarDays, Home, Shield, Trophy } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { CricketCrest } from './CricketCrest'

const PUBLIC_TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/matches', label: 'Matches', icon: CalendarDays, end: false },
  { to: '/teams', label: 'Teams', icon: Shield, end: false },
  { to: '/points', label: 'Points', icon: Trophy, end: false },
  { to: '/stats', label: 'Stats', icon: BarChart3, end: false },
] as const

export function Navbar() {
  const { pathname } = useLocation()

  // Hide public chrome on full-screen projector or private portals if desired,
  // but keep clean navigation on main public tabs (ZERO organiser links anywhere!)
  const isProjector = pathname.endsWith('/projector')
  const isPrivatePortal =
    pathname.startsWith('/admin-mpl4-koldipete') || pathname.startsWith('/team-manage/')

  if (isProjector) return null

  const desktopLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-[42px] items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
      isActive
        ? 'bg-amber-400 text-slate-950 shadow-sm'
        : 'text-slate-200 hover:text-amber-300 hover:bg-slate-800/70'
    }`

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
      isActive ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
    }`

  return (
    <>
      <header className="safe-header sticky top-0 z-40 border-b border-amber-500/20 bg-[#070C18]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6">
          <Link to="/" className="flex min-h-[42px] min-w-0 items-center gap-2.5 group">
            <CricketCrest className="h-9 w-9 shrink-0 transition-transform duration-300 group-hover:scale-105" />
            <div className="min-w-0">
              <div className="font-display text-lg min-[360px]:text-xl font-extrabold tracking-wider text-white leading-none truncate">
                MPL <span className="text-amber-400">SEASON 4</span>
              </div>
              <div className="text-[9px] min-[360px]:text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-300/80 mt-0.5 truncate">
                Muslim Premier League • Kodlipete
              </div>
            </div>
          </Link>

          {!isPrivatePortal && (
            <nav
              className="hidden md:flex items-center gap-1.5 shrink-0"
              aria-label="Tournament navigation"
            >
              {PUBLIC_TABS.map((tab) => {
                const Icon = tab.icon
                return (
                  <NavLink key={tab.to} to={tab.to} end={tab.end} className={desktopLinkClass}>
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{tab.label}</span>
                  </NavLink>
                )
              })}
            </nav>
          )}
        </div>
      </header>

      {/* Mobile Bottom 5-Tab Navigation (Fast one-hand thumb reach, zero organiser hints) */}
      {!isPrivatePortal && (
        <nav
          aria-label="Mobile tournament navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-800 bg-[#070C18]/96 backdrop-blur-md px-1.5 pb-[max(0.35rem,var(--safe-bottom))] pt-1 shadow-2xl"
        >
          <div className="grid grid-cols-5 gap-1">
            {PUBLIC_TABS.map((tab) => {
              const Icon = tab.icon
              return (
                <NavLink key={tab.to} to={tab.to} end={tab.end} className={mobileTabClass}>
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{tab.label}</span>
                </NavLink>
              )
            })}
          </div>
        </nav>
      )}
    </>
  )
}
