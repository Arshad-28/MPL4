import type { Session } from '@supabase/supabase-js'
import {
  CheckCircle2,
  Dices,
  Gavel,
  LayoutDashboard,
  Loader2,
  LogOut,
  Settings,
  Shield,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AdminLogin } from '../components/admin/AdminLogin'
import { FixturesDrawPanel } from '../components/organiser/FixturesDrawPanel'
import { LiveScoringPanel } from '../components/organiser/LiveScoringPanel'
import { OrganiserResultsPanel } from '../components/organiser/OrganiserResultsPanel'
import { OrganiserTeamsPanel } from '../components/organiser/OrganiserTeamsPanel'
import { SettingsDemoAuditPanel } from '../components/organiser/SettingsDemoAuditPanel'
import { useTournamentData } from '../hooks/useTournamentData'
import { isAuthorizedAdminEmail, signOutAdmin } from '../lib/api'
import { getPlayerCompleteness } from '../lib/cricketEngine'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type OrganiserTab = 'home' | 'scoring' | 'fixtures' | 'teams' | 'results' | 'settings'

export function OrganiserAdminPage() {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured)
  const [tab, setTab] = useState<OrganiserTab>('home')
  const [preselectedFixtureId, setPreselectedFixtureId] = useState<string | null>(null)

  const { snapshot, pointsTable, refresh } = useTournamentData()

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return

    supabase.auth.getSession().then(({ data }) => {
      if (data.session && !isAuthorizedAdminEmail(data.session.user?.email)) {
        supabase?.auth.signOut().catch(() => undefined)
        setSession(null)
      } else {
        setSession(data.session)
      }
      setAuthLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession && !isAuthorizedAdminEmail(nextSession.user?.email)) {
        supabase?.auth.signOut().catch(() => undefined)
        setSession(null)
      } else {
        setSession(nextSession)
      }
      setAuthLoading(false)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const hasDemoData = useMemo(
    () =>
      snapshot.fixtures.some((f) => f.is_demo) ||
      snapshot.players.some((p) => p.is_demo) ||
      snapshot.teams.some((t) => t.is_demo),
    [snapshot]
  )

  const targetSquadSize = snapshot.settings.target_squad_size ?? 15

  const dashboardSummary = useMemo(() => {
    const liveCount = snapshot.fixtures.filter((f) => f.status === 'live').length
    const completedCount = snapshot.fixtures.filter(
      (f) => f.status === 'completed' || f.status === 'no_result'
    ).length
    const realTeams = snapshot.teams.filter((t) => !t.is_demo)
    const completeTeams = realTeams.filter((t) => {
      const completePlayers = snapshot.players.filter(
        (p) => p.team_id === t.id && !p.is_demo && getPlayerCompleteness(p).complete
      ).length
      return completePlayers >= targetSquadSize
    }).length

    return {
      liveCount,
      totalFixtures: snapshot.fixtures.length,
      completedCount,
      totalTeams: realTeams.length,
      completeTeams,
    }
  }, [snapshot, targetSquadSize])

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 text-center">
        <Loader2 className="mx-auto h-9 w-9 animate-spin text-amber-400" />
        <p className="mt-3 text-sm text-slate-300">Verifying organizer session...</p>
      </div>
    )
  }

  if (!session) {
    return <AdminLogin onSuccess={() => void refresh()} />
  }

  const NAV_ITEMS: { key: OrganiserTab; label: string; mobileLabel: string; icon: typeof Gavel }[] = [
    { key: 'home', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
    { key: 'scoring', label: 'Live Scoring', mobileLabel: 'Score', icon: Gavel },
    { key: 'fixtures', label: 'Fixtures', mobileLabel: 'Fixtures', icon: Dices },
    { key: 'teams', label: 'Teams & Links', mobileLabel: 'Teams', icon: Users },
    { key: 'results', label: 'Results & History', mobileLabel: 'Results', icon: CheckCircle2 },
  ]

  return (
    <div className="mx-auto max-w-6xl px-3.5 pt-5 pb-24 md:pb-8 sm:px-6 space-y-5">
      {/* Top Organiser Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
            <Shield className="h-3 w-3" />
            <span className="truncate">{session.user.email}</span>
          </span>
          <h1 className="mt-1 font-display text-2xl sm:text-4xl font-extrabold uppercase text-white leading-tight">
            MPL SEASON 4 – ORGANISER
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold ${
              tab === 'settings'
                ? 'border-amber-400 bg-amber-400 text-slate-950'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400/50'
            }`}
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Rules &amp; Demo</span>
          </button>
          <button
            type="button"
            onClick={() => void signOutAdmin()}
            aria-label="Sign out"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-rose-300 hover:border-rose-400/50"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Desktop Tabs */}
      <div className="hidden md:flex flex-wrap gap-2">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition ${
              tab === key
                ? 'bg-amber-400 text-slate-950 shadow-lg'
                : 'border border-slate-800 bg-[#0B1324] text-slate-300 hover:border-amber-400/40'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Simple 4-Card Dashboard */}
      {tab === 'home' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => setTab('scoring')}
              className="rounded-3xl border-2 border-emerald-400/50 bg-gradient-to-br from-emerald-950/50 to-[#0B1324] p-6 text-left shadow-xl transition hover:border-emerald-300 active:scale-[0.99] space-y-2"
            >
              <div className="flex items-center justify-between">
                <Gavel className="h-8 w-8 text-emerald-400" />
                <span className="rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 text-[11px] font-extrabold uppercase text-emerald-300">
                  {dashboardSummary.liveCount > 0
                    ? `${dashboardSummary.liveCount} Live Now`
                    : 'Ready'}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
                Live match / Start scoring
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Record balls one-handed, toss, Playing XI, undo, or fix any earlier delivery.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab('fixtures')}
              className="rounded-3xl border border-amber-400/40 bg-gradient-to-br from-[#101C38] to-[#0B1324] p-6 text-left shadow-xl transition hover:border-amber-300 active:scale-[0.99] space-y-2"
            >
              <div className="flex items-center justify-between">
                <Dices className="h-8 w-8 text-amber-400" />
                <span className="rounded-full bg-amber-400/15 border border-amber-400/40 px-3 py-1 text-[11px] font-extrabold uppercase text-amber-300">
                  {dashboardSummary.totalFixtures} Matches
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
                Fixtures
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Dice draw schedule, edit match date/time/venue, and add Semi-Finals &amp; Final.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab('teams')}
              className="rounded-3xl border border-orange-400/45 bg-gradient-to-br from-[#19152B] to-[#0B1324] p-6 text-left shadow-xl transition hover:border-orange-300 active:scale-[0.99] space-y-2"
            >
              <div className="flex items-center justify-between">
                <Users className="h-8 w-8 text-orange-400" />
                <span className="rounded-full bg-orange-500/20 border border-orange-400/40 px-3 py-1 text-[11px] font-extrabold uppercase text-orange-300">
                  {dashboardSummary.completeTeams}/{dashboardSummary.totalTeams} Complete
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
                Teams &amp; squad links
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Track squad completion, share private manager links on WhatsApp, or edit players.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab('results')}
              className="rounded-3xl border border-slate-700 bg-gradient-to-br from-[#0F1B36] to-[#0B1324] p-6 text-left shadow-xl transition hover:border-amber-400/45 active:scale-[0.99] space-y-2"
            >
              <div className="flex items-center justify-between">
                <CheckCircle2 className="h-8 w-8 text-sky-400" />
                <span className="rounded-full bg-sky-500/15 border border-sky-400/40 px-3 py-1 text-[11px] font-extrabold uppercase text-sky-300">
                  {dashboardSummary.completedCount} Finished
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white">
                Results &amp; history
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Review past match scorecards, winners, and fix any historical ball if needed.
              </p>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTab('settings')}
            className="w-full rounded-2xl border border-slate-800 bg-[#0B1324] px-4 py-3 flex items-center justify-between text-xs font-bold text-slate-300 hover:border-amber-400/40"
          >
            <span className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-amber-400" />
              <span>
                Tournament Rules, Overs &amp; Demo Mode {hasDemoData ? '(Demo Active)' : ''}
              </span>
            </span>
            <span className="text-amber-300">Open →</span>
          </button>
        </div>
      )}

      {tab === 'scoring' && (
        <LiveScoringPanel
          snapshot={snapshot}
          initialFixtureId={preselectedFixtureId}
          onRefresh={refresh}
        />
      )}
      {tab === 'fixtures' && (
        <FixturesDrawPanel
          teams={snapshot.teams}
          fixtures={snapshot.fixtures}
          settings={snapshot.settings}
          pointsTable={pointsTable}
          onRefresh={refresh}
        />
      )}
      {tab === 'teams' && (
        <OrganiserTeamsPanel
          teams={snapshot.teams}
          targetSquadSize={targetSquadSize}
          onRefresh={refresh}
        />
      )}
      {tab === 'results' && (
        <OrganiserResultsPanel
          snapshot={snapshot}
          onJumpToMatchScore={(fid) => {
            setPreselectedFixtureId(fid)
            setTab('scoring')
          }}
        />
      )}
      {tab === 'settings' && (
        <SettingsDemoAuditPanel
          settings={snapshot.settings}
          hasDemoData={hasDemoData}
          onRefresh={refresh}
        />
      )}

      {/* Mobile Bottom Navigation Bar (One-hand thumb access) */}
      <nav
        aria-label="Organiser mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-800 bg-[#070C18]/96 backdrop-blur-md px-1.5 pb-[max(0.35rem,var(--safe-bottom))] pt-1 shadow-2xl"
      >
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.map(({ key, mobileLabel, icon: Icon }) => {
            const active = tab === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-bold transition ${
                  active ? 'text-amber-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{mobileLabel}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
