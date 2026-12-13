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

export function OrganiserTeamsPanel({
  teams,
  targetSquadSize = 15,
  onRefresh,
}: OrganiserTeamsPanelProps) {
  const realTeams = useMemo(() => teams.filter((t) => !t.is_demo), [teams])
  const [selectedTeamId, setSelectedTeamId] = useState<string>(realTeams[0]?.id ?? '')
  const [links, setLinks] = useState<TeamAccessLink[]>([])
  const [playersWithMobile, setPlayersWithMobile] = useState<TournamentPlayer[]>([])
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
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Teams & Squad Links (with Progress Bar + WhatsApp Share + Incomplete Highlight) */}
      <section className="rounded-3xl border border-amber-400/35 bg-[#0B1324] p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase text-white flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-amber-400" />
            <span>Teams &amp; Squad Links</span>
          </h2>
          <p className="text-xs text-slate-400">
            Teams highlighted in orange still need players completed ({targetSquadSize} players
            target). Share each private link via WhatsApp so managers can add photos &amp; details.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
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
                className={`rounded-2xl border p-4 space-y-3 transition ${
                  isIncomplete
                    ? 'border-orange-500/60 bg-orange-950/15'
                    : 'border-emerald-500/40 bg-[#080E1B]'
                }`}
                style={{ borderLeftWidth: '5px', borderLeftColor: lk.color }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-display text-lg font-extrabold uppercase text-white truncate">
                        {lk.name} ({lk.short_code})
                      </p>
                      {isIncomplete && (
                        <span className="rounded-full bg-orange-500/20 border border-orange-400/50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-orange-300">
                          Incomplete
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                      /team-manage/{lk.token}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={async () => {
                      await adminToggleTeamToken(lk.team_id, !lk.enabled)
                      await loadAdminExtras()
                    }}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase shrink-0 ${
                      lk.enabled
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                    }`}
                  >
                    {lk.enabled ? 'Link Active' : 'Disabled'}
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className={isIncomplete ? 'text-orange-300' : 'text-emerald-300'}>
                      {completeCount} of {targetSquadSize} players complete
                    </span>
                    <span className="text-slate-400">{roster.length} added</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isIncomplete ? 'bg-orange-400' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Actions */}
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(lk.team_id, lk.token)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 text-xs font-extrabold uppercase text-slate-950"
                  >
                    {copiedTeamId === lk.team_id ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedTeamId === lk.team_id ? 'Copied' : 'Copy Link'}</span>
                  </button>

                  <a
                    href={`https://wa.me/?text=${waText}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-extrabold uppercase text-slate-950"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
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
                      className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-rose-600 px-3 text-xs font-extrabold uppercase text-white"
                    >
                      <span>Confirm Reset Link</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRegenId(lk.team_id)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 hover:border-amber-400/50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Regenerate</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedTeamId(lk.team_id)}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-amber-300"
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
        <section className="rounded-3xl border border-slate-800 bg-[#0B1324] p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={activeTeamId}
                onChange={(e) => {
                  setSelectedTeamId(e.target.value)
                  setEditingTeamInfo(false)
                }}
                aria-label="Select team to manage"
                className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm font-bold text-white"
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-bold text-amber-300"
              >
                <Shield className="h-4 w-4" />
                <span>{editingTeamInfo ? 'Close Team Info' : 'Edit Team Info'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setEditingPlayer('new')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-extrabold uppercase text-slate-950"
            >
              <Plus className="h-4 w-4" />
              <span>Add Player to {activeTeam.short_code}</span>
            </button>
          </div>

          {editingTeamInfo && (
            <div className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={teamDraft.name}
                onChange={(e) => setTeamDraft((d) => ({ ...d, name: e.target.value }))}
                placeholder="Team Name"
                className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white"
              />
              <input
                type="text"
                value={teamDraft.short_code}
                onChange={(e) => setTeamDraft((d) => ({ ...d, short_code: e.target.value }))}
                placeholder="Short Code"
                className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm uppercase text-white"
              />
              <input
                type="color"
                value={teamDraft.color}
                onChange={(e) => setTeamDraft((d) => ({ ...d, color: e.target.value }))}
                className="h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950 p-1"
              />
              <input
                type="text"
                value={teamDraft.owner_name}
                onChange={(e) => setTeamDraft((d) => ({ ...d, owner_name: e.target.value }))}
                placeholder="Owner Name"
                className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white"
              />
              <input
                type="text"
                value={teamDraft.captain_name}
                onChange={(e) => setTeamDraft((d) => ({ ...d, captain_name: e.target.value }))}
                placeholder="Captain Name"
                className="min-h-[42px] rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  await adminUpdateTeam(activeTeam.id, teamDraft)
                  setEditingTeamInfo(false)
                  await Promise.all([onRefresh(), loadAdminExtras()])
                }}
                className="min-h-[42px] rounded-xl bg-emerald-400 text-xs font-extrabold uppercase text-slate-950"
              >
                Save Team Info
              </button>
            </div>
          )}

          {activeLink && (
            <p className="text-[11px] text-slate-400">
              Private URL:{' '}
              <code className="text-amber-300 break-all">{getFullManagerUrl(activeLink.token)}</code>
            </p>
          )}

          <div className="space-y-2">
            <h3 className="font-display text-lg font-bold uppercase text-slate-200 flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-400" />
              <span>
                {activeTeam.name} Squad ({teamSquad.length})
              </span>
            </h3>
            {teamSquad.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No players added to {activeTeam.name} yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {teamSquad.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-[#080E1B] p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar
                        name={p.name}
                        photoUrl={p.photo_url}
                        className="h-12 w-12 rounded-xl text-base"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-sm text-white truncate">{p.name}</span>
                          <PlayerTagBadges tags={p.tags} compact />
                        </div>
                        <p className="text-[11px] text-amber-300">
                          {p.role} • {p.batting_style}
                        </p>
                        {p.mobile && (
                          <p className="text-[11px] text-slate-400">Ph: {p.mobile}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingPlayer(p)}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-amber-300"
                        aria-label="Edit player"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      {confirmDeleteId === p.id ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminDeletePlayer(p.id)
                            setConfirmDeleteId(null)
                            await Promise.all([onRefresh(), loadAdminExtras()])
                          }}
                          className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-extrabold text-white"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="rounded-lg border border-slate-700 bg-slate-900 p-2 text-rose-400"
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
