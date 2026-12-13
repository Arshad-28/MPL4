import type { Session } from '@supabase/supabase-js'
import { Dices, Gavel, Loader2, LogOut, Settings, Shield, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { AdminLogin } from '../components/admin/AdminLogin'
import { FixturesDrawPanel } from '../components/organiser/FixturesDrawPanel'
import { LiveScoringPanel } from '../components/organiser/LiveScoringPanel'
import { OrganiserTeamsPanel } from '../components/organiser/OrganiserTeamsPanel'
import { SettingsDemoAuditPanel } from '../components/organiser/SettingsDemoAuditPanel'
import { useTournamentData } from '../hooks/useTournamentData'
import { isAuthorizedAdminEmail, signOutAdmin } from '../lib/api'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type OrganiserTab = 'scoring' | 'fixtures' | 'teams' | 'settings'

export function OrganiserAdminPage() {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured)
  const [tab, setTab] = useState<OrganiserTab>('scoring')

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

  return (
    <div className="mx-auto max-w-6xl px-3.5 py-6 sm:px-6 space-y-5">
      {/* Top Organiser Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
            <Shield className="h-3.5 w-3.5" />
            <span>Organiser Portal • {session.user.email}</span>
          </span>
          <h1 className="mt-1.5 font-display text-2xl sm:text-4xl font-extrabold uppercase text-white">
            MPL SEASON 4 – TOURNAMENT CONTROL
          </h1>
        </div>

        <button
          type="button"
          onClick={() => void signOutAdmin()}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-bold text-rose-300 hover:border-rose-400/50"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* 4 Organiser Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            ['scoring', 'Live Scoring', Gavel],
            ['fixtures', 'Draw Fixtures', Dices],
            ['teams', 'Teams & Links', Users],
            ['settings', 'Rules & Demo', Settings],
          ] as [OrganiserTab, string, typeof Gavel][]
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold uppercase tracking-wider transition ${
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

      {tab === 'scoring' && <LiveScoringPanel snapshot={snapshot} onRefresh={refresh} />}
      {tab === 'fixtures' && (
        <FixturesDrawPanel
          teams={snapshot.teams}
          fixtures={snapshot.fixtures}
          settings={snapshot.settings}
          pointsTable={pointsTable}
          onRefresh={refresh}
        />
      )}
      {tab === 'teams' && <OrganiserTeamsPanel teams={snapshot.teams} onRefresh={refresh} />}
      {tab === 'settings' && (
        <SettingsDemoAuditPanel
          settings={snapshot.settings}
          hasDemoData={hasDemoData}
          onRefresh={refresh}
        />
      )}
    </div>
  )
}
