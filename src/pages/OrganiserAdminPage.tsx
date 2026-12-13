import type { Session } from '@supabase/supabase-js'
import {
  CheckCircle2,
  Dices,
  Gavel,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  Users,
} from 'lucide-react'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { AdminLogin } from '../components/admin/AdminLogin'
import { SkeletonCard } from '../components/ui/DesignSystem'
import { useTournamentData } from '../hooks/useTournamentData'
import { isAuthorizedAdminEmail, signOutAdmin } from '../lib/api'
import { getPlayerCompleteness } from '../lib/cricketEngine'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

const FixturesDrawPanel = lazy(() =>
  import('../components/organiser/FixturesDrawPanel').then((m) => ({
    default: m.FixturesDrawPanel,
  }))
)
const LiveScoringPanel = lazy(() =>
  import('../components/organiser/LiveScoringPanel').then((m) => ({
    default: m.LiveScoringPanel,
  }))
)
const OrganiserResultsPanel = lazy(() =>
  import('../components/organiser/OrganiserResultsPanel').then((m) => ({
    default: m.OrganiserResultsPanel,
  }))
)
const OrganiserTeamsPanel = lazy(() =>
  import('../components/organiser/OrganiserTeamsPanel').then((m) => ({
    default: m.OrganiserTeamsPanel,
  }))
)
const SettingsDemoAuditPanel = lazy(() =>
  import('../components/organiser/SettingsDemoAuditPanel').then((m) => ({
    default: m.SettingsDemoAuditPanel,
  }))
)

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
      <div className="mx-auto max-w-5xl px-4 py-8 space-y-4">
        <SkeletonCard className="h-24" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SkeletonCard className="h-36" />
          <SkeletonCard className="h-36" />
        </div>
      </div>
    )
  }

  if (!session) {
    return <AdminLogin onSuccess={() => void refresh()} />
  }

  const DESKTOP_TABS: { key: OrganiserTab; label: string; icon: typeof Gavel }[] = [
    { key: 'home', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'scoring', label: 'Live', icon: Gavel },
    { key: 'fixtures', label: 'Fixtures', icon: Dices },
    { key: 'teams', label: 'Teams', icon: Users },
    { key: 'results', label: 'Results', icon: CheckCircle2 },
  ]

  const MOBILE_BOTTOM_TABS: { key: OrganiserTab; label: string; icon: typeof Gavel }[] = [
    { key: 'scoring', label: 'Live', icon: Gavel },
    { key: 'fixtures', label: 'Fixtures', icon: Dices },
    { key: 'teams', label: 'Teams', icon: Users },
    { key: 'results', label: 'Results', icon: CheckCircle2 },
  ]

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 pb-24 md:pb-8 sm:px-6 space-y-4">
      {/* Clean Top Organiser Header */}
      <div className="ds-card p-3.5 sm:p-4 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider min-w-0"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Shield className="h-3 w-3 shrink-0" />
              <span className="truncate">{session.user.email}</span>
            </span>

            <div className="flex items-center gap-1.5 sm:hidden shrink-0">
              <button
                type="button"
                onClick={() => setTab('home')}
                aria-label="Organiser Dashboard"
                title="Dashboard"
                className="ds-icon-btn ds-btn-secondary"
                style={
                  tab === 'home'
                    ? { borderColor: 'var(--primary)', color: 'var(--primary)' }
                    : undefined
                }
              >
                <LayoutDashboard className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => setTab('settings')}
                aria-label="Rules and Demo Settings"
                title="Rules & Demo"
                className="ds-icon-btn ds-btn-secondary"
                style={
                  tab === 'settings'
                    ? { borderColor: 'var(--primary)', color: 'var(--primary)' }
                    : undefined
                }
              >
                <Settings className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => void signOutAdmin()}
                aria-label="Sign out"
                title="Sign out"
                className="ds-icon-btn ds-btn-secondary"
                style={{ color: 'var(--live)' }}
              >
                <LogOut className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>

          <h1 className="mt-1.5 ds-page-title text-[var(--text)] truncate">
            MPL SEASON 4 – ORGANISER
          </h1>
        </div>

        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('settings')}
            aria-label="Rules and Demo Settings"
            className="ds-btn ds-btn-secondary"
            style={
              tab === 'settings'
                ? { borderColor: 'var(--primary)', color: 'var(--primary)' }
                : undefined
            }
          >
            <Settings className="h-4 w-4" />
            <span>Rules &amp; Demo</span>
          </button>

          <button
            type="button"
            onClick={() => void signOutAdmin()}
            aria-label="Sign out"
            className="ds-btn ds-btn-secondary"
            style={{ color: 'var(--live)' }}
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Desktop Tabs */}
      <div className="hidden md:flex flex-wrap gap-2">
        {DESKTOP_TABS.map(({ key, label, icon: Icon }) => {
          const active = tab === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className="ds-btn rounded-full px-5"
              style={
                active
                  ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                  : {
                      backgroundColor: 'var(--surface)',
                      color: 'var(--text-muted)',
                      border: '1px solid var(--border)',
                    }
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      {/* Simple 4-Card Dashboard */}
      {tab === 'home' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 tabular-nums">
            <button
              type="button"
              onClick={() => setTab('scoring')}
              className="ds-card p-5 text-left space-y-2 hover:border-[var(--primary)]"
              style={{ borderTopWidth: '4px', borderTopColor: 'var(--primary)' }}
            >
              <div className="flex items-center justify-between">
                <Gavel className="h-7 w-7" style={{ color: 'var(--primary)' }} />
                <span
                  className="rounded-full border px-3 py-1 text-[11px] font-bold uppercase"
                  style={{
                    borderColor: 'var(--primary)',
                    backgroundColor: 'var(--primary-soft)',
                    color: 'var(--primary)',
                  }}
                >
                  {dashboardSummary.liveCount > 0
                    ? `${dashboardSummary.liveCount} Live Now`
                    : 'Ready'}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-[var(--text)]">
                Live match / Start scoring
              </h2>
              <p className="ds-small text-[var(--text-muted)]">
                Record balls one-handed, toss, Playing XI, undo, or fix any earlier delivery.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab('fixtures')}
              className="ds-card p-5 text-left space-y-2 hover:border-[var(--accent)]"
              style={{ borderTopWidth: '4px', borderTopColor: 'var(--accent)' }}
            >
              <div className="flex items-center justify-between">
                <Dices className="h-7 w-7" style={{ color: 'var(--accent)' }} />
                <span
                  className="rounded-full border px-3 py-1 text-[11px] font-bold uppercase"
                  style={{
                    borderColor: 'var(--accent)',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {dashboardSummary.totalFixtures} Matches
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-[var(--text)]">
                Fixtures
              </h2>
              <p className="ds-small text-[var(--text-muted)]">
                Dice draw schedule, edit match date/time/venue, and add Semi-Finals &amp; Final.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab('teams')}
              className="ds-card p-5 text-left space-y-2 hover:border-[var(--warning)]"
              style={{ borderTopWidth: '4px', borderTopColor: 'var(--warning)' }}
            >
              <div className="flex items-center justify-between">
                <Users className="h-7 w-7" style={{ color: 'var(--warning)' }} />
                <span
                  className="rounded-full border px-3 py-1 text-[11px] font-bold uppercase"
                  style={{
                    borderColor: 'var(--warning)',
                    backgroundColor: 'var(--warning-soft)',
                    color: 'var(--warning)',
                  }}
                >
                  {dashboardSummary.completeTeams}/{dashboardSummary.totalTeams} Complete
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-[var(--text)]">
                Teams &amp; squad links
              </h2>
              <p className="ds-small text-[var(--text-muted)]">
                Track squad completion, share private manager links on WhatsApp, or edit players.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setTab('results')}
              className="ds-card p-5 text-left space-y-2 hover:border-[var(--info)]"
              style={{ borderTopWidth: '4px', borderTopColor: 'var(--info)' }}
            >
              <div className="flex items-center justify-between">
                <CheckCircle2 className="h-7 w-7" style={{ color: 'var(--info)' }} />
                <span
                  className="rounded-full border px-3 py-1 text-[11px] font-bold uppercase"
                  style={{
                    borderColor: 'var(--info)',
                    backgroundColor: 'var(--info-soft)',
                    color: 'var(--info)',
                  }}
                >
                  {dashboardSummary.completedCount} Finished
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase text-[var(--text)]">
                Results &amp; history
              </h2>
              <p className="ds-small text-[var(--text-muted)]">
                Review past match scorecards, winners, and fix any historical ball if needed.
              </p>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTab('settings')}
            className="w-full ds-card px-4 py-3.5 min-h-[48px] flex items-center justify-between text-sm font-semibold text-[var(--text)] hover:border-[var(--primary)]"
          >
            <span className="flex items-center gap-2">
              <Settings className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <span>
                Tournament Rules, Overs &amp; Demo Mode {hasDemoData ? '(Demo Active)' : ''}
              </span>
            </span>
            <span style={{ color: 'var(--primary)' }}>Open →</span>
          </button>
        </div>
      )}

      <Suspense fallback={<SkeletonCard className="h-64" />}>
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
      </Suspense>

      {/* Mobile Bottom 4-Tab Navigation: Live | Fixtures | Teams | Results */}
      <nav
        aria-label="Organiser mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/98 backdrop-blur-md px-2 pb-[max(6px,var(--safe-bottom))] pt-1.5"
      >
        <div className="grid grid-cols-4 gap-1">
          {MOBILE_BOTTOM_TABS.map(({ key, label, icon: Icon }) => {
            const active = tab === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-full px-1 py-1 text-[11px] font-semibold transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--primary-soft)',
                        color: 'var(--primary)',
                      }
                    : { color: 'var(--text-muted)' }
                }
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
