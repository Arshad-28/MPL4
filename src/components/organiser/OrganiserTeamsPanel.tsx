import {
  AlertCircle,
  Check,
  Copy,
  Edit3,
  KeyRound,
  MessageCircle,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Users,
} from 'lucide-react'
import { useCallback, useMemo, useState, useEffect } from 'react'
import {
  adminDeletePlayer,
  adminFetchPlayersWithContacts,
  adminFetchTeamLinks,
  adminRegenerateTeamToken,
  adminToggleTeamToken,
  adminUpdateTeam,
  adminUpsertPlayer,
} from '../../lib/api'
import { getPlayerCompleteness } from '../../lib/cricketEngine'
import type { TeamAccessLink, TournamentPlayer, TournamentTeam } from '../../types/tournament'
import { PlayerAvatar } from '../admin/PlayerAvatar'
import { PlayerTagBadges } from '../tournament/PlayerTagBadge'
import { SquadEditorModal } from '../tournament/SquadEditorModal'

interface OrganiserTeamsPanelProps {
  teams: TournamentTeam[]
  targetSquadSize?: number
  onRefresh: () => Promise<void>
}

let cachedAdminLinks: TeamAccessLink[] = []
let cachedAdminPlayers: TournamentPlayer[] = []

export function OrganiserTeamsPanel({
  teams,
  targetSquadSize = 15,
  onRefresh,
}: OrganiserTeamsPanelProps) {
  const realTeams = useMemo(() => teams.filter((t) => !t.is_demo), [teams])
  const [selectedTeamId, setSelectedTeamId] = useState<string>(realTeams[0]?.id ?? '')
  const [links, setLinks] = useState<TeamAccessLink[]>(() => cachedAdminLinks)
  const [playersWithMobile, setPlayersWithMobile] = useState<TournamentPlayer[]>(
    () => cachedAdminPlayers
  )
  const [copiedTeamId, setCopiedTeamId] = useState<string | null>(null)
  const [confirmRegenId, setConfirmRegenId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [editingPlayer, setEditingPlayer] = useState<TournamentPlayer | null | 'new'>(null)
  const [editingTeamInfo, setEditingTeamInfo] = useState(false)
  const [teamDraft, setTeamDraft] = useState({
    name: '',
    short_code: '',
    color: '#F5B700',
    owner_name: '',
    captain_name: '',
  })
  const [error, setError] = useState<string | null>(null)

  const loadAdminExtras = useCallback(async () => {
    try {
      const [l, p] = await Promise.all([
        adminFetchTeamLinks(),
        adminFetchPlayersWithContacts(),
      ])
      cachedAdminLinks = l
      cachedAdminPlayers = p
      setLinks(l)
      setPlayersWithMobile(p)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load private team links.')
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([adminFetchTeamLinks(), adminFetchPlayersWithContacts()])
      .then(([l, p]) => {
        cachedAdminLinks = l
        cachedAdminPlayers = p
        if (!active) return
        setLinks(l)
        setPlayersWithMobile(p)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Failed to load private team links.')
      })
    return () => {
      active = false
    }
  }, [])

  const activeTeamId = selectedTeamId || realTeams[0]?.id || ''
  const activeTeam = realTeams.find((t) => t.id === activeTeamId) ?? null
  const activeLink = links.find((l) => l.team_id === activeTeamId) ?? null
  const teamSquad = useMemo(
    () => playersWithMobile.filter((p) => p.team_id === activeTeamId && !p.is_demo),
    [playersWithMobile, activeTeamId]
  )

  function getFullManagerUrl(token: string): string {
    return `${window.location.origin}/team-manage/${token}`
  }

  async function handleCopyLink(teamId: string, token: string) {
    await navigator.clipboard.writeText(getFullManagerUrl(token)).catch(() => undefined)
    setCopiedTeamId(teamId)
    setTimeout(() => setCopiedTeamId(null), 2000)
  }

  return (
    <div className="space-y-6">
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

      {/* Teams & Squad Links (with Progress Bar + WhatsApp Share + Incomplete Highlight) */}
      <section className="ds-card p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
            <KeyRound className="h-5 w-5" style={{ color: 'var(--accent)' }} />
            <span>Teams &amp; Squad Links</span>
          </h2>
          <p className="ds-small text-[var(--text-muted)]">
            Teams highlighted in orange still need players completed ({targetSquadSize} players
            target). Share each private link via WhatsApp so managers can add photos &amp; details.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 tabular-nums">
          {links.map((lk) => {
            const roster = playersWithMobile.filter((p) => p.team_id === lk.team_id && !p.is_demo)
            const completeCount = roster.filter((p) => getPlayerCompleteness(p).complete).length
            const pct = Math.min(100, Math.round((completeCount / targetSquadSize) * 100))
            const isIncomplete = completeCount < targetSquadSize
            const url = getFullManagerUrl(lk.token)
            const waText = encodeURIComponent(
              `MPL Season 4 Kodlipete – Fill ${lk.name} player details & photos here: ${url}`
            )

            return (
              <div
                key={lk.team_id}
                className="ds-card-raised p-4 space-y-3"
                style={{
                  borderColor: isIncomplete ? 'var(--warning)' : 'var(--border)',
                  borderLeftWidth: '5px',
                  borderLeftColor: lk.color,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-lg font-bold uppercase text-[var(--text)] truncate">
                        {lk.name} ({lk.short_code})
                      </p>
                      {isIncomplete && (
                        <span
                          className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase"
                          style={{
                            borderColor: 'var(--warning)',
                            backgroundColor: 'var(--warning-soft)',
                            color: 'var(--warning)',
                          }}
                        >
                          Incomplete
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-[var(--text-muted)] truncate mt-0.5">
                      /team-manage/{lk.token}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      await adminToggleTeamToken(lk.team_id, !lk.enabled)
                      await loadAdminExtras()
                    }}
                    className="rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase shrink-0"
                    style={
                      lk.enabled
                        ? {
                            borderColor: 'var(--primary)',
                            backgroundColor: 'var(--primary-soft)',
                            color: 'var(--primary)',
                          }
                        : {
                            borderColor: 'var(--live)',
                            backgroundColor: 'var(--live-soft)',
                            color: 'var(--live)',
                          }
                    }
                  >
                    {lk.enabled ? 'Link Active' : 'Disabled'}
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span style={{ color: isIncomplete ? 'var(--warning)' : 'var(--primary)' }}>
                      {completeCount} of {targetSquadSize} complete
                    </span>
                    <span className="text-[var(--text-muted)]">{roster.length} added</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface)]">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: isIncomplete ? 'var(--warning)' : 'var(--primary)',
                      }}
                    />
                  </div>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(lk.team_id, lk.token)}
                    className="ds-btn ds-btn-secondary min-h-[48px] px-3 ds-small"
                  >
                    {copiedTeamId === lk.team_id ? (
                      <Check className="h-4 w-4" style={{ color: 'var(--primary)' }} />
                    ) : (
                      <Copy className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                    )}
                    <span>{copiedTeamId === lk.team_id ? 'Copied' : 'Copy Link'}</span>
                  </button>

                  <a
                    href={`https://wa.me/?text=${waText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ds-btn ds-btn-primary min-h-[48px] px-3 ds-small"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp</span>
                  </a>

                  {confirmRegenId === lk.team_id ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await adminRegenerateTeamToken(lk.team_id)
                        setConfirmRegenId(null)
                        await loadAdminExtras()
                      }}
                      className="ds-btn ds-btn-danger min-h-[48px] px-3 ds-small"
                    >
                      <span>Confirm Reset Link</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRegenId(lk.team_id)}
                      className="ds-btn ds-btn-secondary min-h-[48px] px-3 ds-small"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>Regenerate</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedTeamId(lk.team_id)}
                    className="ds-btn ds-btn-secondary min-h-[48px] px-3 ds-small"
                    style={{ color: 'var(--accent)' }}
                  >
                    <span>Edit Squad</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Organiser Team & Squad Editor */}
      {activeTeam && (
        <section className="ds-card p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={activeTeamId}
                onChange={(e) => {
                  setSelectedTeamId(e.target.value)
                  setEditingTeamInfo(false)
                }}
                aria-label="Select team to manage"
                className="ds-input w-auto"
              >
                {realTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.short_code})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setTeamDraft({
                    name: activeTeam.name,
                    short_code: activeTeam.short_code,
                    color: activeTeam.color,
                    owner_name: activeTeam.owner_name,
                    captain_name: activeTeam.captain_name,
                  })
                  setEditingTeamInfo((v) => !v)
                }}
                className="ds-btn ds-btn-secondary"
              >
                <Shield className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <span>{editingTeamInfo ? 'Close Team Info' : 'Edit Team Info'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setEditingPlayer('new')}
              className="ds-btn ds-btn-primary uppercase"
            >
              <Plus className="h-4 w-4" />
              <span>Add Player to {activeTeam.short_code}</span>
            </button>
          </div>

          {editingTeamInfo && (
            <div className="ds-card-raised p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={teamDraft.name}
                onChange={(e) => setTeamDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="Team Name"
                className="ds-input"
              />
              <input
                type="text"
                value={teamDraft.short_code}
                onChange={(e) => setTeamDraft((d) => ({ ...d, short_code: e.target.value }))}
                placeholder="Short Code"
                className="ds-input uppercase"
              />
              <input
                type="color"
                value={teamDraft.color}
                onChange={(e) => setTeamDraft((d) => ({ ...d, color: e.target.value }))}
                className="ds-input p-1"
              />
              <input
                type="text"
                value={teamDraft.owner_name}
                onChange={(e) => setTeamDraft((d) => ({ ...d, owner_name: e.target.value }))}
                placeholder="Owner Name"
                className="ds-input"
              />
              <input
                type="text"
                value={teamDraft.captain_name}
                onChange={(e) => setTeamDraft((d) => ({ ...d, captain_name: e.target.value }))}
                placeholder="Captain Name"
                className="ds-input"
              />
              <button
                type="button"
                onClick={async () => {
                  await adminUpdateTeam(activeTeam.id, teamDraft)
                  setEditingTeamInfo(false)
                  await Promise.all([onRefresh(), loadAdminExtras()])
                }}
                className="ds-btn ds-btn-primary uppercase"
              >
                Save Team Info
              </button>
            </div>
          )}

          {activeLink && (
            <p className="ds-small text-[var(--text-muted)]">
              Private URL:{' '}
              <code className="break-all" style={{ color: 'var(--accent)' }}>
                {getFullManagerUrl(activeLink.token)}
              </code>
            </p>
          )}

          <div className="space-y-2.5">
            <h3 className="ds-section-title text-[var(--text)] flex items-center gap-2">
              <Users className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <span>
                {activeTeam.name} Squad ({teamSquad.length})
              </span>
            </h3>
            {teamSquad.length === 0 ? (
              <p className="py-6 text-center ds-small text-[var(--text-muted)]">
                No players added to {activeTeam.name} yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {teamSquad.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 ds-card-raised p-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar
                        name={p.name}
                        photoUrl={p.photo_url}
                        className="h-12 w-12 rounded-xl text-base"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-base text-[var(--text)] truncate">
                            {p.name}
                          </span>
                          <PlayerTagBadges tags={p.tags} compact />
                        </div>
                        <p className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                          {p.role} • {p.batting_style}
                        </p>
                        {p.mobile && (
                          <p className="text-xs text-[var(--text-muted)] tabular-nums">
                            Ph: {p.mobile}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingPlayer(p)}
                        className="ds-btn ds-btn-secondary min-h-[48px] min-w-[48px] px-0"
                        aria-label="Edit player"
                      >
                        <Edit3 className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                      </button>
                      {confirmDeleteId === p.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminDeletePlayer(p.id)
                            setConfirmDeleteId(null)
                            await Promise.all([onRefresh(), loadAdminExtras()])
                          }}
                          className="ds-btn ds-btn-danger min-h-[48px] px-3 text-xs uppercase"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="ds-btn ds-btn-secondary min-h-[48px] min-w-[48px] px-0"
                          style={{ color: 'var(--live)' }}
                          aria-label="Delete player"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {editingPlayer !== null && activeTeam && (
        <SquadEditorModal
          teamId={activeTeam.id}
          teamName={activeTeam.name}
          player={editingPlayer === 'new' ? null : editingPlayer}
          onClose={() => setEditingPlayer(null)}
          onSave={async (payload) => {
            await adminUpsertPlayer({ team_id: activeTeam.id, ...payload })
            await Promise.all([onRefresh(), loadAdminExtras()])
          }}
        />
      )}
    </div>
  )
}
