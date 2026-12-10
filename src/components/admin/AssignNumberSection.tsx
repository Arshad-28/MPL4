import {
  AlertCircle,
  Check,
  CheckCircle2,
  Hash,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { PLAYING_ROLES, type Player, type PlayingRole } from '../../types/player'

type AssignmentFilter = 'ALL' | 'ASSIGNED' | 'UNASSIGNED'

interface AssignNumberSectionProps {
  players: Player[]
  onAssignNumber: (playerId: string, assignedNumber: number | null) => Promise<Player>
  onClose?: () => void
}

export function AssignNumberSection({
  players,
  onAssignNumber,
  onClose,
}: AssignNumberSectionProps) {
  const [search, setSearch] = useState('')
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>('ALL')
  const [roleFilter, setRoleFilter] = useState<PlayingRole | 'ALL'>('ALL')

  // Track draft input strings keyed by player.id so edits don't overwrite other rows
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const counts = useMemo(() => {
    const assigned = players.filter((p) => p.assigned_number !== null).length
    return {
      assigned,
      unassigned: players.length - assigned,
    }
  }, [players])

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase()
    return players
      .filter((p) => {
        if (assignmentFilter === 'ASSIGNED' && p.assigned_number === null) return false
        if (assignmentFilter === 'UNASSIGNED' && p.assigned_number !== null) return false
        if (roleFilter !== 'ALL' && p.playing_role !== roleFilter) return false
        if (!q) return true
        const numStr = p.assigned_number !== null ? String(p.assigned_number) : 'unassigned'
        return (
          p.full_name.toLowerCase().includes(q) ||
          p.registration_id.toLowerCase().includes(q) ||
          numStr.includes(q.replace(/^#/, ''))
        )
      })
      .sort((a, b) => a.full_name.localeCompare(b.full_name, undefined, { sensitivity: 'base' }))
  }, [players, search, assignmentFilter, roleFilter])

  function getInputValue(player: Player): string {
    if (Object.prototype.hasOwnProperty.call(drafts, player.id)) {
      return drafts[player.id]
    }
    return player.assigned_number !== null ? String(player.assigned_number) : ''
  }

  async function handleSave(player: Player) {
    setErrorMsg(null)
    setSuccessMsg(null)

    const raw = getInputValue(player).trim()
    if (!raw) {
      setErrorMsg(`Please enter a number for ${player.full_name}, or click Clear to unassign.`)
      return
    }

    if (!/^\d+$/.test(raw)) {
      setErrorMsg('Assigned number must be a positive whole number (e.g. 1, 10, 45).')
      return
    }

    const parsed = Number(raw)
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 99999) {
      setErrorMsg('Assigned number must be between 1 and 99999.')
      return
    }

    // Immediate client-side duplicate check for helpful feedback (DB also enforces UNIQUE)
    const conflict = players.find(
      (p) => p.id !== player.id && p.assigned_number === parsed
    )
    if (conflict) {
      setErrorMsg(
        `Number #${parsed} is already assigned to ${conflict.full_name} (${conflict.registration_id}).`
      )
      return
    }

    setBusyId(player.id)
    try {
      await onAssignNumber(player.id, parsed)
      setDrafts((prev) => {
        const next = { ...prev }
        delete next[player.id]
        return next
      })
      setSuccessMsg(`Assigned #${parsed} to ${player.full_name} (${player.registration_id}).`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to assign player number.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleClear(player: Player) {
    setErrorMsg(null)
    setSuccessMsg(null)
    setBusyId(player.id)
    try {
      await onAssignNumber(player.id, null)
      setDrafts((prev) => {
        const next = { ...prev }
        delete next[player.id]
        return next
      })
      setSuccessMsg(`Cleared assigned number for ${player.full_name}.`)
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clear assigned number.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section
      id="assign-player-number-section"
      className="rounded-3xl border border-amber-400/35 bg-gradient-to-br from-[#0F1B36] via-[#0B1324] to-[#080D1A] p-5 sm:p-6 shadow-2xl space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
            <Hash className="h-3.5 w-3.5" />
            <span>Organizer Number Assignment</span>
          </div>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white">
            Assign Player Number
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
            Manually assign, edit, or clear unique player numbers without changing Registration IDs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300">
            Assigned: {counts.assigned}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2 text-xs font-bold text-amber-300">
            Unassigned: {counts.unassigned}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Assign Player Number panel"
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="grid gap-3 sm:grid-cols-12">
        <div className="sm:col-span-6 relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, registration ID, or assigned #..."
            className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950/90 pl-10 pr-4 py-2.5 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            value={assignmentFilter}
            onChange={(e) => setAssignmentFilter(e.target.value as AssignmentFilter)}
            aria-label="Filter by number assignment status"
            className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="ALL">All Players ({players.length})</option>
            <option value="ASSIGNED">Assigned Only ({counts.assigned})</option>
            <option value="UNASSIGNED">Unassigned Only ({counts.unassigned})</option>
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as PlayingRole | 'ALL')}
            aria-label="Filter by playing role"
            className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="ALL">All Roles</option>
            {PLAYING_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-950/45 px-4 py-3 text-xs sm:text-sm text-rose-200 break-words">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-4 py-3 text-xs sm:text-sm text-emerald-200 break-words">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Player Assignment List */}
      {filteredPlayers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-10 text-center px-4">
          <p className="text-sm font-semibold text-slate-300">
            No players match your search or filter criteria.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filteredPlayers.map((player) => {
            const busy = busyId === player.id
            const inputValue = getInputValue(player)
            const hasSavedNumber = player.assigned_number !== null

            return (
              <div
                key={player.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-[#080E1B] p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={player.photo_url}
                      alt={player.full_name}
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-12 rounded-xl object-cover border border-amber-400/40 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{player.full_name}</p>
                      <p className="text-xs text-slate-400">
                        <span className="font-mono text-amber-300 font-semibold">
                          {player.registration_id}
                        </span>{' '}
                        • {player.playing_role}
                      </p>
                    </div>
                  </div>

                  {hasSavedNumber ? (
                    <span className="shrink-0 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-1 font-display text-lg font-extrabold text-amber-300">
                      #{player.assigned_number}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Unassigned
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={99999}
                    disabled={busy}
                    value={inputValue}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [player.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        handleSave(player)
                      }
                    }}
                    placeholder="Enter number (e.g. 7)"
                    aria-label={`Assign number for ${player.full_name}`}
                    className="flex-1 min-w-[120px] min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSave(player)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 active:scale-95 disabled:opacity-50 transition"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    <span>{hasSavedNumber ? 'Update' : 'Assign'}</span>
                  </button>

                  {hasSavedNumber && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleClear(player)}
                      title="Clear assigned number"
                      aria-label={`Clear number for ${player.full_name}`}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/25 active:scale-95 disabled:opacity-50 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
