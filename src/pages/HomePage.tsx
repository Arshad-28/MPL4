import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  ShieldCheck,
  Sparkles,
  Trophy,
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

const CATEGORIES = [
  {
    name: 'Batsman',
    desc: 'Top-order anchors & explosive power hitters ready to light up Kodlipete.',
    badge: 'STRIKERS',
  },
  {
    name: 'Bowler',
    desc: 'Pace spearheads & crafty spinners built to defend any target.',
    badge: 'WICKET TAKERS',
  },
  {
    name: 'All-Rounder',
    desc: 'Game-changing dual threats delivering runs and crucial breakthroughs.',
    badge: 'IMPACT PLAYERS',
  },
  {
    name: 'Wicketkeeper',
    desc: 'Sharp glovemen & agile finishers controlling the game behind the stumps.',
    badge: 'GUARDIANS',
  },
]

const INSTRUCTIONS = [
  {
    step: '01',
    icon: ClipboardList,
    title: 'Enter Personal Details',
    text: 'Provide your full name, active mobile number, and age. One registration per mobile number.',
  },
  {
    step: '02',
    icon: Trophy,
    title: 'Select Cricket Profile',
    text: 'Pick your primary playing role, batting hand, and bowling style for the auction catalogue.',
  },
  {
    step: '03',
    icon: Camera,
    title: 'Upload Your Photograph',
    text: 'Take a selfie or upload a clear JPG/PNG photo from your phone gallery. Large photos compress automatically.',
  },
  {
    step: '04',
    icon: CheckCircle2,
    title: 'Get Registration ID',
    text: 'Submit once and note your unique MPL4 registration ID while the organizer reviews your entry.',
  },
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
      {/* Stadium Hero Banner */}
      <section className="relative border-b border-amber-500/20 bg-gradient-to-b from-[#0C162D] via-[#080E1E] to-[#060911]">
        {/* Decorative floodlights & pitch grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute -top-28 left-1/2 h-80 w-[min(44rem,100vw)] -translate-x-1/2 rounded-full bg-amber-500/12 blur-[110px]" />
          <div className="absolute top-20 -left-24 h-64 w-64 rounded-full bg-blue-500/10 blur-[90px]" />
          <div className="absolute bottom-0 right-0 h-64 w-64 rounded-full bg-amber-400/10 blur-[90px]" />
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage:
                'radial-gradient(circle at 1px 1px, #F5B700 1px, transparent 0)',
              backgroundSize: '36px 36px',
            }}
          />
        </div>

        <div className="relative mx-auto max-w-7xl px-3.5 py-8 min-[480px]:px-5 min-[480px]:py-12 md:px-6 lg:py-18">
          {!isSupabaseConfigured && (
            <div className="mb-6 min-[480px]:mb-8">
              <SupabaseSetupNotice />
            </div>
          )}

          <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
            {/* Left Content */}
            <div className="lg:col-span-7 text-center lg:text-left min-w-0">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-3.5 py-1.5 text-[11px] min-[480px]:text-xs font-bold uppercase tracking-[0.14em] min-[480px]:tracking-[0.2em] text-amber-300">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Official Player Auction Portal</span>
              </div>

              <h1 className="mt-4 font-display fluid-hero-title font-extrabold tracking-tight text-white">
                MPL{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-500">
                  SEASON 4
                </span>
              </h1>

              <p className="mt-2 font-display fluid-hero-subtitle font-bold tracking-[0.08em] min-[480px]:tracking-[0.16em] text-amber-300 uppercase">
                MUSLIM PREMIER LEAGUE • KODLIPETE
              </p>

              <p className="mt-4 inline-block max-w-full rounded-xl border-l-4 border-amber-400 bg-slate-900/75 px-3.5 py-2.5 text-sm min-[480px]:text-base sm:text-lg font-bold tracking-wide text-slate-100">
                &ldquo;THE BATTLE FOR GLORY BEGINS HERE!&rdquo;
              </p>

              <p className="mt-4 max-w-2xl mx-auto lg:mx-0 text-base text-slate-300 leading-relaxed">
                Register now to enter the official MPL Season 4 player pool. Every player&apos;s
                profile and photograph goes directly to the tournament committee for auction
                cataloguing.
              </p>

              {/* CTA Buttons */}
              <div className="mt-7 flex flex-col min-[480px]:flex-row items-stretch min-[480px]:items-center justify-center lg:justify-start gap-3">
                <Link
                  to="/register"
                  className={`group inline-flex min-h-[52px] w-full min-[480px]:w-auto items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-sm min-[360px]:text-base font-extrabold uppercase tracking-wider transition-all duration-200 active:scale-[0.98] ${
                    registrationOpen
                      ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-105 animate-pulse-glow'
                      : 'border border-rose-500/40 bg-rose-950/50 text-rose-200 hover:bg-rose-950/80'
                  }`}
                >
                  <span>{registrationOpen ? 'Register as Player' : 'Registration Closed'}</span>
                  <ArrowRight className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/admin"
                  className="inline-flex min-h-[48px] w-full min-[480px]:w-auto items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-bold uppercase tracking-wider text-slate-200 transition active:scale-[0.98] hover:border-amber-400/50 hover:text-amber-300"
                >
                  <ShieldCheck className="h-4 w-4 text-amber-400 shrink-0" />
                  <span>Organizer Admin</span>
                </Link>
              </div>
            </div>

            {/* Right Visual Crest & Live Status Panel */}
            <div className="lg:col-span-5 min-w-0">
              <div className="relative rounded-3xl border border-amber-400/25 bg-gradient-to-b from-[#111D38]/95 to-[#091022]/95 p-4 min-[480px]:p-6 sm:p-8 shadow-2xl">
                <div className="flex flex-col items-center text-center">
                  <div className="animate-float-slow">
                    <CricketCrest className="h-20 w-20 min-[480px]:h-24 min-[480px]:w-24 sm:h-28 sm:w-28 drop-shadow-[0_0_24px_rgba(245,183,0,0.3)]" />
                  </div>

                  <div className="mt-4 w-full grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                    {/* Total Players Counter */}
                    <div className="rounded-2xl border border-slate-700/80 bg-slate-950/70 p-3.5 min-[480px]:p-4 text-left">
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
                      <p className="mt-1 text-xs text-slate-400">
                        {isSupabaseConfigured
                          ? 'Live cloud registration count'
                          : 'Connect Supabase for live count'}
                      </p>
                    </div>

                    {/* Registration Status */}
                    <div className="rounded-2xl border border-slate-700/80 bg-slate-950/70 p-3.5 min-[480px]:p-4 text-left">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <span>Portal Status</span>
                        <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                      </div>
                      <div className="mt-2.5">
                        {loading ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-slate-300">
                            Checking...
                          </span>
                        ) : !isSupabaseConfigured ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 px-3 py-1 text-xs font-bold text-amber-300">
                            Setup Pending
                          </span>
                        ) : registrationOpen ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 px-3 py-1.5 text-xs min-[480px]:text-sm font-extrabold uppercase tracking-wider text-emerald-300">
                            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                            Open
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 border border-rose-400/40 px-3 py-1.5 text-xs min-[480px]:text-sm font-extrabold uppercase tracking-wider text-rose-300">
                            <XCircle className="h-4 w-4" />
                            Closed
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs text-slate-400">
                        {registrationOpen
                          ? 'Accepting entries on mobile & desktop'
                          : 'Submissions paused by organizer'}
                      </p>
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

      {/* Instructions for Players */}
      <section className="mx-auto max-w-7xl px-3.5 py-10 min-[480px]:px-5 sm:px-6 sm:py-14">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-400">
            How To Register
          </p>
          <h2 className="mt-2 font-display fluid-section-title font-extrabold uppercase tracking-wide text-white">
            4 Simple Steps To Enter The Auction
          </h2>
          <p className="mt-2 text-base text-slate-400">
            No account or login needed. Complete your registration directly from your phone in under
            2 minutes.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
          {INSTRUCTIONS.map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.step}
                className="group relative rounded-2xl border border-slate-800 bg-[#0B1324]/80 p-5 transition hover:border-amber-400/40 hover:bg-[#0F1930]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400/15 text-amber-400 border border-amber-400/25">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-3xl font-extrabold text-slate-700 group-hover:text-amber-400/40 transition-colors">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-xl font-bold uppercase tracking-wide text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">{item.text}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Auction Categories */}
      <section className="border-t border-slate-800/80 bg-[#080E1B] py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-3.5 min-[480px]:px-5 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-400">
                Auction Pool Categories
              </p>
              <h2 className="mt-1 font-display fluid-section-title font-extrabold uppercase tracking-wide text-white">
                Choose Your Playing Role
              </h2>
            </div>
            <Link
              to="/register"
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-bold uppercase tracking-wider text-amber-400 hover:text-amber-300"
            >
              <span>Go to Registration Form</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((cat) => (
              <div
                key={cat.name}
                className="rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900/90 to-[#080D1A] p-5"
              >
                <span className="inline-block rounded-md bg-amber-400/10 border border-amber-400/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  {cat.badge}
                </span>
                <h3 className="mt-3 font-display text-2xl font-extrabold uppercase text-white">
                  {cat.name}
                </h3>
                <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">{cat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
