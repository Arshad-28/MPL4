import { BarChart3, CalendarDays, Home, Radio, Shield, Trophy } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTournamentData } from '../hooks/useTournamentData'
import { CricketCrest } from './CricketCrest'
import { OrganiserStrip, ThemeToggleButton } from './ui/DesignSystem'

const PUBLIC_TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/matches', label: 'Matches', icon: CalendarDays, end: false },
  { to: '/teams', label: 'Teams', icon: Shield, end: false },
  { to: '/points', label: 'Points', icon: Trophy, end: false },
  { to: '/stats', label: 'Stats', icon: BarChart3, end: false },
] as const

export function Navbar() {
  const { pathname } = useLocation()
  const { snapshot } = useTournamentData()

  const isProjector = pathname.endsWith('/projector')
  const isOrganiser = pathname.startsWith('/admin-mpl4-koldipete')
  const isTeamPortal = pathname.startsWith('/team-manage/')
  const isPrivatePortal = isOrganiser || isTeamPortal
  const hasLiveMatch = snapshot.fixtures.some((f) => f.status === 'live')

  if (isProjector) return null

  return (
    <>
      <header className="safe-header sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md">
        {isOrganiser && <OrganiserStrip label="ORGANISER • RESTRICTED ADMIN PORTAL" />}

        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2 sm:px-6">
          <Link to="/" className="flex min-h-[48px] min-w-0 items-center gap-2.5 group">
            <CricketCrest className="h-9 w-9 shrink-0 transition-transform duration-200 group-hover:scale-105" />
            <div className="min-w-0">
              <div className="font-display text-lg min-[360px]:text-xl font-bold uppercase tracking-[0.02em] text-[var(--text)] leading-none truncate">
                MPL <span style={{ color: 'var(--accent)' }}>SEASON 4</span>
              </div>
              <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-muted)] mt-0.5 truncate">
                Kodlipete Premier League
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            {!isPrivatePortal && hasLiveMatch && (
              <Link
                to="/matches"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white shrink-0"
                style={{ backgroundColor: 'var(--live)' }}
                aria-label="Live match in progress"
              >
                <span className="h-2 w-2 rounded-full bg-white animate-ping" />
                <Radio className="h-3 w-3 shrink-0" />
                <span>LIVE</span>
              </Link>
            )}

            {!isPrivatePortal && (
              <nav
                className="hidden md:flex items-center gap-1.5 shrink-0"
                aria-label="Tournament navigation"
              >
                {PUBLIC_TABS.map((tab) => {
                  const Icon = tab.icon
                  return (
                    <NavLink
                      key={tab.to}
                      to={tab.to}
                      end={tab.end}
                      className={({ isActive }) =>
                        `inline-flex min-h-[48px] items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors ${
                          isActive
                            ? 'bg-[var(--primary)] text-[var(--on-primary)]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{tab.label}</span>
                    </NavLink>
                  )
                })}
              </nav>
            )}

            <ThemeToggleButton />
          </div>
        </div>
      </header>

      {/* Mobile Bottom 5-Tab Navigation (Green active pill, >= 48px tap targets, zero organiser hints) */}
      {!isPrivatePortal && (
        <nav
          aria-label="Mobile tournament navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/98 backdrop-blur-md px-2 pb-[max(6px,var(--safe-bottom))] pt-1.5"
        >
          <div className="grid grid-cols-5 gap-1">
            {PUBLIC_TABS.map((tab) => {
              const Icon = tab.icon
              return (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end={tab.end}
                  className={({ isActive }) =>
                    `flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[11px] font-semibold transition-colors ${
                      isActive
                        ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`
                  }
                >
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
