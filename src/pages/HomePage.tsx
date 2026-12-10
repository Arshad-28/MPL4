import {
  ArrowRight,
  Clock,
  Gavel,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CricketCrest } from '../components/CricketCrest'
import { SupabaseSetupNotice } from '../components/SupabaseSetupNotice'
import { fetchPublicTournamentInfo } from '../lib/api'
import { isSupabaseConfigured } from '../lib/supabase'
import type { PublicTournamentInfo } from '../types/player'

const SHORT_INSTRUCTIONS = [
  'Enter your name, 10-digit mobile number, and age (one entry per mobile).',
  'Choose your Playing Role, Batting Style, and Bowling Style.',
  'Upload or take a clear player photo (JPG/PNG).',
  'Submit and save your unique MPL4 Registration ID.',
]

export function HomePage() {
  const [info, setInfo] = useState<PublicTournamentInfo | null>(null)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return
    }
    let mounted = true
    fetchPublicTournamentInfo()
      .then((data) => {
        if (mounted) {
          setInfo(data)
          setError(null)
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Unable to fetch tournament stats.')
        }
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  const registrationOpen = info ? info.registration_open : true

  return (
    <div className="relative overflow-x-clip">
      {/* Main Tournament Banner */}
      <section className="relative border-b border-amber-500/20 bg-gradient-to-b from-[#0C162D] via-[#080E1E] to-[#060911]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-28 left-1/2 h-80 w-[min(44rem,100vw)] -translate-x-1/2 rounded-full bg-amber-500/12 blur-[110px]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-3.5 py-8 min-[480px]:px-5 min-[480px]:py-12 md:px-6 lg:py-16">
          {!isSupabaseConfigured && (
            <div className="mb-6">
              <SupabaseSetupNotice />
            </div>
          )}

          <div className="grid items-center gap-8 lg:grid-cols-12">
            {/* Left Content */}
            <div className="lg:col-span-7 text-center lg:text-left min-w-0">
              <h1 className="font-display fluid-hero-title font-extrabold tracking-tight text-white">
                MPL{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500">
                  SEASON 4
                </span>
              </h1>

              <p className="mt-2 font-display fluid-hero-subtitle font-bold tracking-[0.08em] min-[480px]:tracking-[0.16em] text-amber-300 uppercase">
                MUSLIM PREMIER LEAGUE • KODLIPETE
              </p>

              <p className="mt-4 inline-block max-w-full rounded-xl border-l-4 border-amber-400 bg-slate-900/75 px-3.5 py-2 text-sm min-[480px]:text-base sm:text-lg font-bold tracking-wide text-slate-100">
                &ldquo;THE BATTLE FOR GLORY BEGINS HERE!&rdquo;
              </p>

              {/* CTA Buttons */}
              <div className="mt-7 flex flex-col min-[480px]:flex-row items-stretch min-[480px]:items-center justify-center lg:justify-start gap-3">
                <Link
                  to="/register"
                  className={`group inline-flex min-h-[52px] w-full min-[480px]:w-auto items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-sm min-[360px]:text-base font-extrabold uppercase tracking-wider transition-transform duration-200 active:scale-[0.98] ${
                    loading
                      ? 'border border-amber-400/40 bg-amber-400/15 text-amber-200'
                      : registrationOpen
                        ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-105'
                        : 'border border-rose-500/40 bg-rose-950/70 text-rose-100 hover:bg-rose-950/90'
                  }`}
                >
                  <span>{registrationOpen ? 'Register as Player' : 'Registration Closed'}</span>
                  <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/auction"
                  className="inline-flex min-h-[48px] w-full min-[480px]:w-auto items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-5 py-3 text-sm font-bold uppercase tracking-wider text-emerald-300 transition active:scale-[0.98] hover:bg-emerald-500/25"
                >
                  <Gavel className="h-4 w-4 shrink-0" />
                  <span>Live Auction</span>
                </Link>

                <Link
                  to="/admin"
                  className="inline-flex min-h-[48px] w-full min-[480px]:w-auto items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-bold uppercase tracking-wider text-slate-200 transition active:scale-[0.98] hover:border-amber-400/50 hover:text-amber-300"
                >
                  <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>Admin Panel</span>
                </Link>
              </div>
            </div>

            {/* Right Live Status Panel */}
            <div className="lg:col-span-5 min-w-0">
              <div className="rounded-3xl border border-amber-400/25 bg-gradient-to-b from-[#111D38]/95 to-[#091022]/95 p-4 min-[480px]:p-6 shadow-2xl">
                <div className="flex flex-col items-center text-center">
                  <CricketCrest className="h-20 w-20 min-[480px]:h-24 min-[480px]:w-24" />

                  <div className="mt-4 w-full grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-slate-700/80 bg-slate-950/70 p-3.5 text-left">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <span>Registered Players</span>
                        <Users className="h-4 w-4 text-amber-400 shrink-0" />
                      </div>
                      <div className="mt-2 font-display text-3xl min-[480px]:text-4xl font-extrabold text-white">
                        {loading ? (
                          <span className="text-slate-500 text-xl">Loading...</span>
                        ) : !isSupabaseConfigured ? (
                          <span className="text-slate-500 text-2xl">--</span>
                        ) : error ? (
                          <span className="text-rose-400 text-xl">Error</span>
                        ) : (
                          info?.total_players ?? 0
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-700/80 bg-slate-950/70 p-3.5 text-left">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <span>Registration</span>
                        <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                      </div>
                      <div className="mt-2.5">
                        {loading ? (
                          <span className="inline-flex items-center rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-slate-300">
                            Checking...
                          </span>
                        ) : !isSupabaseConfigured ? (
                          <span className="inline-flex items-center rounded-full bg-amber-500/15 border border-amber-400/30 px-3 py-1 text-xs font-bold text-amber-300">
                            Setup Pending
                          </span>
                        ) : registrationOpen ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 px-3 py-1 text-xs min-[480px]:text-sm font-extrabold uppercase tracking-wider text-emerald-300">
                            Open
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-400/40 px-3 py-1 text-xs min-[480px]:text-sm font-extrabold uppercase tracking-wider text-rose-300">
                            <XCircle className="h-4 w-4" />
                            Closed
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {error && (
                    <p className="mt-3 text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-lg px-3 py-2 w-full break-words">
                      {error}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Closed Banner if registration is closed */}
      {isSupabaseConfigured && !loading && !registrationOpen && (
        <section className="border-b border-rose-500/30 bg-rose-950/40">
          <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 text-center">
            <p className="font-display text-base min-[480px]:text-lg sm:text-xl font-bold tracking-wide text-rose-200 uppercase">
              PLAYER REGISTRATION IS CURRENTLY CLOSED. THANK YOU FOR YOUR INTEREST IN MPL SEASON 4.
            </p>
          </div>
        </section>
      )}

      {/* Short Player Instructions */}
      <section className="mx-auto max-w-7xl px-3.5 py-8 min-[480px]:px-5 sm:px-6 sm:py-10">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324]/85 p-5 sm:p-6">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-amber-300">
            Player Instructions
          </h2>
          <ol className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-sm text-slate-300">
            {SHORT_INSTRUCTIONS.map((text, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-400/15 text-xs font-extrabold text-amber-300">
                  {idx + 1}
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  )
}
