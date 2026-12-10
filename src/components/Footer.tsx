import { Link } from 'react-router-dom'
import { CricketCrest } from './CricketCrest'

export function Footer() {
  return (
    <footer className="safe-footer border-t border-slate-800/80 bg-[#050810] pt-7 text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-3 text-center sm:text-left">
          <CricketCrest className="h-8 w-8 shrink-0 hidden min-[360px]:block" />
          <div>
            <p className="font-display text-sm font-bold tracking-wider text-slate-200 uppercase">
              MPL SEASON 4 KODLIPETE – MUSLIM PREMIER LEAGUE
            </p>
            <p className="text-xs text-slate-500">
              Official Player Registration &amp; Auction Management Portal
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-sm w-full sm:w-auto">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 hover:text-amber-300 active:bg-slate-900 transition-colors"
          >
            Home
          </Link>
          <Link
            to="/register"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 hover:text-amber-300 active:bg-slate-900 transition-colors"
          >
            Register
          </Link>
          <Link
            to="/auction"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 hover:text-amber-300 active:bg-slate-900 transition-colors"
          >
            Live Auction
          </Link>
          <Link
            to="/admin"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-3 hover:text-amber-300 active:bg-slate-900 transition-colors"
          >
            Organizer Login
          </Link>
        </div>
      </div>
    </footer>
  )
}
