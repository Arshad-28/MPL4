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
import { EmptyState, SkeletonCard } from '../components/ui/DesignSystem'
import { getTeamAccentColor } from '../lib/themeColors'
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
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-4">
        <SkeletonCard className="h-36" />
        <SkeletonCard className="h-56" />
      </div>
    )
  }

  if (!team || error) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <EmptyState
          icon={Lock}
          title="Private Link Unavailable"
          description={
            error ||
            'Ask the main tournament organiser for a fresh Team Manager link if this was disabled or regenerated.'
          }
        />
      </div>
    )
  }

  const accent = getTeamAccentColor(team.color, team.slot_number)
  const completeCount = players.filter((p) => getPlayerCompleteness(p).complete).length
  const target = 15
  const pct = Math.min(100, Math.round((completeCount / target) * 100))

  return (
    <div className="mx-auto max-w-4xl px-4 py-5 sm:px-6 space-y-4">
      {/* Team Manager Header */}
      <section
        className="ds-card p-5 space-y-3"
        style={{
          borderTopWidth: '5px',
          borderTopColor: accent,
          background: `linear-gradient(180deg, ${accent}18 0%, var(--surface) 50%)`,
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Team Manager Portal</span>
            </span>
            <h1 className="ds-page-title text-[var(--text)]">
              {team.name} ({team.short_code})
            </h1>
            <p className="ds-small text-[var(--text-muted)]">
              Owner: <strong className="text-[var(--text)]">{team.owner_name || 'TBA'}</strong> •
              Captain:{' '}
              <strong style={{ color: 'var(--accent)' }}>{team.captain_name || 'TBA'}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setEditingPlayer('new')}
            className="ds-btn ds-btn-primary w-full sm:w-auto uppercase"
          >
            <Plus className="h-4 w-4" />
            <span>Add Player</span>
          </button>
        </div>

        <p className="ds-small text-[var(--text-muted)] flex items-center gap-1.5 border-t border-[var(--border)] pt-3">
          <Lock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--primary)' }} />
          <span>
            You can only edit players for {team.name}. Mobile numbers remain private and are never
            displayed publicly.
          </span>
        </p>
      </section>

      {error && (
        <div
          className="ds-card px-4 py-3 flex items-start gap-2 ds-small"
          style={{
            borderColor: 'var(--live)',
            backgroundColor: 'var(--live-soft)',
            color: 'var(--live)',
          }}
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Squad List */}
      <section className="ds-card p-4 sm:p-6 space-y-4">
        <div className="space-y-2 border-b border-[var(--border)] pb-3 tabular-nums">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
              <Users className="h-5 w-5" style={{ color: 'var(--accent)' }} />
              <span>Squad Roster ({players.length})</span>
            </h2>
            <span className="ds-small font-bold" style={{ color: 'var(--accent)' }}>
              {completeCount} of {target} profiles complete
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${pct}%`,
                backgroundColor: pct >= 100 ? 'var(--primary)' : 'var(--warning)',
              }}
            />
          </div>
        </div>

        {players.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No players added yet"
            description='Tap "Add Player" above to build your squad with photos & tags.'
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {players.map((p) => {
              const check = getPlayerCompleteness(p)
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 ds-card-raised p-3.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      name={p.name}
                      photoUrl={p.photo_url}
                      className="h-14 w-14 rounded-2xl text-lg"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-base font-semibold text-[var(--text)] truncate">
                          {p.name}
                        </p>
                        <PlayerTagBadges tags={p.tags} compact />
                      </div>
                      <p className="ds-small font-semibold" style={{ color: 'var(--accent)' }}>
                        {p.role}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate">
                        {p.batting_style} • {p.bowling_style}
                      </p>
                      {p.mobile && (
                        <p className="text-xs text-[var(--text-muted)] tabular-nums">
                          Private Ph: {p.mobile}
                        </p>
                      )}
                      {check.complete ? (
                        <span
                          className="inline-flex items-center gap-1 text-xs font-semibold"
                          style={{ color: 'var(--primary)' }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Profile Complete
                        </span>
                      ) : (
                        <span
                          className="inline-block text-xs font-semibold"
                          style={{ color: 'var(--warning)' }}
                        >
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
                      className="ds-btn ds-btn-secondary min-h-[48px] min-w-[48px] px-0"
                    >
                      <Edit3 className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      onClick={() => handleDelete(p)}
                      aria-label={`Delete ${p.name}`}
                      className="ds-btn ds-btn-secondary min-h-[48px] min-w-[48px] px-0"
                      style={{ color: 'var(--live)' }}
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
