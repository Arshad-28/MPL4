import { Link, useLocation } from 'react-router-dom'
import { CricketCrest } from './CricketCrest'

export function Footer() {
  const { pathname } = useLocation()
  if (pathname.endsWith('/projector')) return null

  return (
    <footer className="safe-footer border-t border-slate-800/80 bg-[#050810] pt-6 pb-24 md:pb-8 text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-3 text-center sm:text-left">
          <CricketCrest className="h-8 w-8 shrink-0 hidden min-[360px]:block" />
          <div>
            <p className="font-display text-sm font-bold tracking-wider text-slate-200 uppercase">
              MPL SEASON 4 KODLIPETE – MUSLIM PREMIER LEAGUE
            </p>
            <p className="text-xs text-slate-500">
              Official Live Cricket Tournament Portal
            </p>
          </div>
        </div>

        <div className="hidden md:flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm">
          <Link to="/" className="rounded-lg px-2.5 py-2 hover:text-amber-300 transition-colors">
            Home
          </Link>
          <Link to="/matches" className="rounded-lg px-2.5 py-2 hover:text-amber-300 transition-colors">
            Matches
          </Link>
          <Link to="/teams" className="rounded-lg px-2.5 py-2 hover:text-amber-300 transition-colors">
            Teams
          </Link>
          <Link to="/points" className="rounded-lg px-2.5 py-2 hover:text-amber-300 transition-colors">
            Points
          </Link>
          <Link to="/stats" className="rounded-lg px-2.5 py-2 hover:text-amber-300 transition-colors">
            Stats
          </Link>
        </div>
      </div>
    </footer>
  )
}
