import { ArrowLeft, Crown, UserCheck, Users } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PlayerAvatar } from '../components/admin/PlayerAvatar'
import { LiveBadge } from '../components/tournament/LiveBadge'
import { PlayerTagBadges } from '../components/tournament/PlayerTagBadge'
import { useTournamentData } from '../hooks/useTournamentData'

export function TeamDetailPage() {
  const { teamId } = useParams<{ teamId: string }>()
  const { snapshot, pointsTable, loading, liveState, refresh } = useTournamentData()

  const team = useMemo(
    () => snapshot.teams.find((t) => t.id === teamId) ?? null,
    [snapshot.teams, teamId]
  )

  const squad = useMemo(
    () =>
      snapshot.players
        .filter((p) => p.team_id === teamId)
        .sort(
          (a, b) =>
            Number(b.tags.includes('C')) - Number(a.tags.includes('C')) ||
            Number(b.tags.includes('VC')) - Number(a.tags.includes('VC')) ||
            Number(b.tags.includes('WK')) - Number(a.tags.includes('WK')) ||
            Number(b.tags.includes('Owner')) - Number(a.tags.includes('Owner')) ||
            a.name.localeCompare(b.name)
        ),
    [snapshot.players, teamId]
  )

  const teamRow = useMemo(
    () => pointsTable.find((r) => r.team.id === teamId) ?? null,
    [pointsTable, teamId]
  )

  const teamFixtures = useMemo(
    () =>
      snapshot.fixtures.filter(
        (f) => (f.team_a_id === teamId || f.team_b_id === teamId) && f.status !== 'scheduled'
      ),
    [snapshot.fixtures, teamId]
  )

  const teamMap = useMemo(
    () => new Map(snapshot.teams.map((t) => [t.id, t])),
    [snapshot.teams]
  )

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="h-56 rounded-3xl bg-[#0B1324] animate-pulse border border-slate-800" />
      </div>
    )
  }

  if (!team) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center space-y-4">
        <p className="text-lg font-bold text-slate-300">Team not found.</p>
        <Link
          to="/teams"
          className="inline-block rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold uppercase text-slate-950"
        >
          Back to Teams
        </Link>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl px-3.5 py-5 sm:px-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/teams"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All Teams</span>
        </Link>
        <LiveBadge liveState={liveState} onRefresh={refresh} loading={loading} compact />
      </div>

      {/* Team Header */}
      <section
        className="overflow-hidden rounded-3xl border border-slate-800 bg-[#0B1324] shadow-2xl"
        style={{ borderTopWidth: '8px', borderTopColor: team.color }}
      >
        {team.banner_url && (
          <div className="max-h-[340px] w-full overflow-hidden bg-slate-950 border-b border-slate-800">
            <img
              src={team.banner_url}
              alt={team.name}
              className="w-full h-full max-h-[340px] object-contain mx-auto"
            />
          </div>
        )}

        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span
              className="inline-flex h-16 min-w-[64px] items-center justify-center rounded-2xl px-3 font-display text-2xl font-extrabold text-white shadow-lg"
              style={{ backgroundColor: team.color }}
            >
              {team.short_code}
            </span>
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
                {team.name}
              </h1>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5 text-purple-300" />
                  Owner: <strong className="text-white">{team.owner_name || 'TBA'}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Crown className="h-3.5 w-3.5 text-amber-400" />
                  Captain: <strong className="text-amber-300">{team.captain_name || 'TBA'}</strong>
                </span>
              </div>
            </div>
          </div>

          {teamRow && (
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                ['P', teamRow.played],
                ['W', teamRow.won],
                ['Pts', teamRow.points],
                ['NRR', teamRow.nrr >= 0 ? `+${teamRow.nrr.toFixed(2)}` : teamRow.nrr.toFixed(2)],
              ].map(([lbl, val]) => (
                <div
                  key={String(lbl)}
                  className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2"
                >
                  <p className="text-[10px] font-bold uppercase text-slate-400">{lbl}</p>
                  <p className="font-display text-xl font-extrabold text-amber-300">{val}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Squad Grid (Zero mobile numbers exposed!) */}
      <section className="rounded-3xl border border-slate-800 bg-[#0B1324] p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
            <Users className="h-5 w-5 text-amber-400" />
            <span>Squad ({squad.length})</span>
          </h2>
        </div>

        {squad.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-10 text-center px-4">
            <p className="font-display text-xl font-bold uppercase text-slate-300">
              Squad coming soon
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Players for {team.name} will appear here as soon as the team manager saves them.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {squad.map((p) => (
              <Link
                key={p.id}
                to={`/players/${p.id}`}
                className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-[#080E1B] p-3.5 hover:border-amber-400/50 transition"
              >
                <PlayerAvatar
                  name={p.name}
                  photoUrl={p.photo_url}
                  className="h-14 w-14 rounded-xl text-lg"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="font-bold text-white truncate">{p.name}</h3>
                    <PlayerTagBadges tags={p.tags} compact />
                  </div>
                  <p className="text-xs font-semibold text-amber-300">{p.role}</p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {p.batting_style}
                    {p.bowling_style !== 'None' ? ` • ${p.bowling_style}` : ''}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Team Results */}
      {teamFixtures.length > 0 && (
        <section className="rounded-3xl border border-slate-800 bg-[#0B1324] p-4 sm:p-6 space-y-3">
          <h2 className="font-display text-xl font-extrabold uppercase text-white">
            Team Matches &amp; Results
          </h2>
          <div className="space-y-2">
            {teamFixtures.map((f) => {
              const m = snapshot.matches.find((mm) => mm.fixture_id === f.id)
              const opp = teamMap.get(f.team_a_id === team.id ? f.team_b_id : f.team_a_id)
              return (
                <Link
                  key={f.id}
                  to={`/matches/${f.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#080E1B] px-3.5 py-2.5 text-xs hover:border-amber-400/40"
                >
                  <span className="font-bold text-white">
                    Match #{f.match_no} vs {opp?.name}
                  </span>
                  <span className="font-bold text-emerald-300">
                    {m?.result_summary || f.status.toUpperCase()}
                  </span>
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
