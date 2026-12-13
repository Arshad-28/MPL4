import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  Lock,
  Plus,
  Shield,
  Trash2,
  Users,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { PlayerAvatar } from '../components/admin/PlayerAvatar'
import { PlayerTagBadges } from '../components/tournament/PlayerTagBadge'
import { SquadEditorModal } from '../components/tournament/SquadEditorModal'
import {
  fetchTeamManagerWorkspace,
  teamManagerDeletePlayer,
  teamManagerUpsertPlayer,
} from '../lib/api'
import { getPlayerCompleteness } from '../lib/cricketEngine'
import type { TournamentPlayer, TournamentTeam } from '../types/tournament'

export function TeamManagerPage() {
  const { token = '' } = useParams<{ token: string }>()
  const [team, setTeam] = useState<TournamentTeam | null>(null)
  const [players, setPlayers] = useState<TournamentPlayer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingPlayer, setEditingPlayer] = useState<TournamentPlayer | null | 'new'>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const loadWorkspace = useCallback(async () => {
    try {
      const res = await fetchTeamManagerWorkspace(token)
      setTeam(res.team)
      setPlayers(res.players)
      setError(null)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'This private team manager link is invalid or disabled.'
      )
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    let active = true
    fetchTeamManagerWorkspace(token)
      .then((res) => {
        if (!active) return
        setTeam(res.team)
        setPlayers(res.players)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(
          err instanceof Error
            ? err.message
            : 'This private team manager link is invalid or disabled.'
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token])

  async function handleSavePlayer(payload: Parameters<typeof teamManagerUpsertPlayer>[1]) {
    await teamManagerUpsertPlayer(token, payload)
    await loadWorkspace()
  }

  async function handleDelete(player: TournamentPlayer) {
    setDeletingId(player.id)
    setError(null)
    try {
      await teamManagerDeletePlayer(token, player.id)
      await loadWorkspace()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete player.')
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <Loader2 className="mx-auto h-9 w-9 animate-spin text-amber-400" />
        <p className="mt-3 text-sm text-slate-300">Verifying team manager access...</p>
      </div>
    )
  }

  if (!team || error) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-3">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/40 bg-rose-500/15 text-rose-400">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-extrabold uppercase text-white">
          Private Link Unavailable
        </h1>
        <p className="text-sm text-rose-200">{error || 'Invalid team link.'}</p>
        <p className="text-xs text-slate-400">
          Ask the main tournament organiser for a fresh Team Manager link if this was disabled or
          regenerated.
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-4xl px-3.5 py-6 sm:px-6 space-y-5">
      {/* Team Manager Header */}
      <section
        className="rounded-3xl border border-slate-800 bg-[#0B1324] p-5 shadow-xl space-y-3"
        style={{ borderTopWidth: '6px', borderTopColor: team.color }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Shield className="h-3.5 w-3.5" />
              <span>Team Manager Portal</span>
            </span>
            <h1 className="mt-2 font-display text-3xl font-extrabold uppercase text-white">
              {team.name} ({team.short_code})
            </h1>
            <p className="text-xs text-slate-300">
              Owner: <strong className="text-white">{team.owner_name || 'TBA'}</strong> • Captain:{' '}
              <strong className="text-amber-300">{team.captain_name || 'TBA'}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setEditingPlayer('new')}
            className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>Add Player</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-400 flex items-center gap-1.5 border-t border-slate-800/80 pt-2.5">
          <Lock className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          <span>
            You can only edit players for {team.name}. Mobile numbers remain private and are never
            displayed publicly.
          </span>
        </p>
      </section>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Squad List */}
      <section className="rounded-3xl border border-slate-800 bg-[#0B1324] p-4 sm:p-6 space-y-4">
        {(() => {
          const completeCount = players.filter((p) => getPlayerCompleteness(p).complete).length
          const target = 15
          const pct = Math.min(100, Math.round((completeCount / target) * 100))
          return (
            <div className="space-y-2 border-b border-slate-800 pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
                  <Users className="h-5 w-5 text-amber-400" />
                  <span>Squad Roster ({players.length})</span>
                </h2>
                <span className="text-xs font-bold text-amber-300">
                  {completeCount} of {target} profiles complete
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        })()}

        {players.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-12 text-center px-4">
            <p className="text-sm font-bold text-slate-300">No players added yet.</p>
            <p className="mt-1 text-xs text-slate-500">
              Tap &ldquo;Add Player&rdquo; above to build your squad with photos &amp; tags.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {players.map((p) => {
              const check = getPlayerCompleteness(p)
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#080E1B] p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      name={p.name}
                      photoUrl={p.photo_url}
                      className="h-14 w-14 rounded-xl text-lg"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-bold text-white truncate">{p.name}</p>
                        <PlayerTagBadges tags={p.tags} compact />
                      </div>
                      <p className="text-xs font-semibold text-amber-300">{p.role}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {p.batting_style} • {p.bowling_style}
                      </p>
                      {p.mobile && (
                        <p className="text-[11px] text-slate-500">Private Ph: {p.mobile}</p>
                      )}
                      {check.complete ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Profile Complete
                        </span>
                      ) : (
                        <span className="inline-block text-[10px] font-bold text-amber-300">
                          Missing: {check.missing.join(', ')}
                        </span>
                      )}
                    </div>
                  </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingPlayer(p)}
                    aria-label={`Edit ${p.name}`}
                    className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-amber-300"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === p.id}
                    onClick={() => handleDelete(p)}
                    aria-label={`Delete ${p.name}`}
                    className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-rose-400 disabled:opacity-50"
                  >
                    {deletingId === p.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
              )
            })}
          </div>
        )}
      </section>

      {editingPlayer !== null && (
        <SquadEditorModal
          teamId={team.id}
          teamName={team.name}
          player={editingPlayer === 'new' ? null : editingPlayer}
          onClose={() => setEditingPlayer(null)}
          onSave={handleSavePlayer}
        />
      )}
    </div>
  )
}
