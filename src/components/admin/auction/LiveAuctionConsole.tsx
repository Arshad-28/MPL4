import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Gavel,
  History,
  Loader2,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  Undo2,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveAuction } from '../../../hooks/useLiveAuction'
import {
  editAuctionSale,
  fetchAuctionAuditLog,
  markPlayerUnsold,
  quickAddAuctionPlayer,
  recordAuctionSale,
  returnPlayerToPool,
  setNowBiddingPlayer,
  undoLastAuctionAction,
} from '../../../lib/auctionApi'
import {
  exportAuctionSquadsCsv,
  generateTeamWiseAuctionPdf,
} from '../../../lib/auctionPdf'
import { formatAuctionAmount } from '../../../lib/formatters'
import type { AuctionAuditEntry, EnrichedAuctionPlayer } from '../../../types/auction'
import { PLAYING_ROLES, type PlayingRole } from '../../../types/player'
import { PlayerAvatar } from '../PlayerAvatar'
import { TeamsSettingsPanel } from './TeamsSettingsPanel'

type AuctionConsoleTab = 'desk' | 'results' | 'teams'

interface LiveAuctionConsoleProps {
  initialTab?: AuctionConsoleTab
  onClose?: () => void
}

export function LiveAuctionConsole({
  initialTab = 'desk',
  onClose,
}: LiveAuctionConsoleProps) {
  const {
    teams,
    settings,
    enrichedPlayers,
    teamSummaries,
    soldPlayers,
    unsoldPlayers,
    pendingPlayers,
    nowBiddingPlayer,
    loading,
    error: loadError,
    liveState,
    refresh,
  } = useLiveAuction()

  const [tab, setTab] = useState<AuctionConsoleTab>(initialTab)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)

  // Fast Record Sale Desk State
  const [playerSearch, setPlayerSearch] = useState('')
  const [hideSoldInSearch, setHideSoldInSearch] = useState(true)
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null)
  const [priceInput, setPriceInput] = useState('')
  const [busyAction, setBusyAction] = useState(false)
  const [confirmOverPurse, setConfirmOverPurse] = useState(false)

  // Quick Add Unregistered Player Drawer
  const [showQuickAdd, setShowQuickAdd] = useState(false)
  const [quickName, setQuickName] = useState('')
  const [quickRole, setQuickRole] = useState<PlayingRole>('Batsman')
  const [quickSrNo, setQuickSrNo] = useState('')
  const [addingQuick, setAddingQuick] = useState(false)

  // Results & Audit Tab State
  const [resultsSearch, setResultsSearch] = useState('')
  const [resultsFilter, setResultsFilter] = useState<'sold' | 'unsold'>('sold')
  const [editingSale, setEditingSale] = useState<EnrichedAuctionPlayer | null>(null)
  const [editTeamId, setEditTeamId] = useState('')
  const [editPrice, setEditPrice] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)
  const [auditLogs, setAuditLogs] = useState<AuctionAuditEntry[]>([])
  const [loadingAudit, setLoadingAudit] = useState(false)

  const loadAudit = useCallback(async () => {
    setLoadingAudit(true)
    try {
      const logs = await fetchAuctionAuditLog(80)
      setAuditLogs(logs)
    } catch {
      // Errors handled via main banner if needed
    } finally {
      setLoadingAudit(false)
    }
  }, [])

  useEffect(() => {
    if (tab !== 'results') return
    let active = true
    fetchAuctionAuditLog(80)
      .then((logs) => {
        if (active) setAuditLogs(logs)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [tab])

  const selectedPlayer = useMemo(
    () => enrichedPlayers.find((p) => p.id === selectedPlayerId) ?? null,
    [enrichedPlayers, selectedPlayerId]
  )

  const selectedTeamSummary = useMemo(
    () => teamSummaries.find((s) => s.team.id === selectedTeamId) ?? null,
    [teamSummaries, selectedTeamId]
  )

  const matchingDeskPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase().replace(/^#/, '')
    return enrichedPlayers
      .filter((p) => {
        if (hideSoldInSearch && p.auction_status === 'sold') return false
        if (!q) return true
        return (
          p.full_name.toLowerCase().includes(q) ||
          String(p.sr_no).includes(q) ||
          p.registration_id.toLowerCase().includes(q)
        )
      })
      .slice(0, 36)
  }, [enrichedPlayers, playerSearch, hideSoldInSearch])

  const parsedPrice = Number(priceInput || '0')
  const overRemainingPurse = Boolean(
    selectedTeamSummary &&
      selectedTeamSummary.remainingPurse !== null &&
      parsedPrice > selectedTeamSummary.remainingPurse
  )
  const overMaxBid = Boolean(
    selectedTeamSummary &&
      selectedTeamSummary.maxAllowedBid !== null &&
      parsedPrice > selectedTeamSummary.maxAllowedBid
  )

  async function handleSold() {
    setActionError(null)
    setActionSuccess(null)

    if (!selectedPlayer) {
      setActionError('Select a player first.')
      return
    }
    if (selectedPlayer.auction_status === 'sold') {
      setActionError(`${selectedPlayer.full_name} is already SOLD.`)
      return
    }
    if (!selectedTeamId || !selectedTeamSummary) {
      setActionError('Pick a team from the 8 team buttons.')
      return
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setActionError('Enter a valid positive final price.')
      return
    }

    if ((overRemainingPurse || overMaxBid) && !confirmOverPurse) {
      setConfirmOverPurse(true)
      return
    }

    setBusyAction(true)
    try {
      await recordAuctionSale(selectedPlayer.id, selectedTeamId, parsedPrice)
      setActionSuccess(
        `SOLD! #${selectedPlayer.sr_no} ${selectedPlayer.full_name} -> ${selectedTeamSummary.team.name} for ${formatAuctionAmount(
          parsedPrice,
          settings.currency_label
        )}`
      )
      setSelectedPlayerId(null)
      setSelectedTeamId(null)
      setPriceInput('')
      setConfirmOverPurse(false)
      await refresh()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to record sale.')
    } finally {
      setBusyAction(false)
    }
  }

  async function handleUnsold() {
    setActionError(null)
    setActionSuccess(null)
    if (!selectedPlayer) {
      setActionError('Select a player first.')
      return
    }
    if (selectedPlayer.auction_status === 'sold') {
      setActionError('Cannot mark a SOLD player as unsold directly. Undo or edit the sale first.')
      return
    }

    setBusyAction(true)
    try {
      await markPlayerUnsold(selectedPlayer.id)
      setActionSuccess(`Marked #${selectedPlayer.sr_no} ${selectedPlayer.full_name} as UNSOLD.`)
      setSelectedPlayerId(null)
      setPriceInput('')
      setConfirmOverPurse(false)
      await refresh()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to mark unsold.')
    } finally {
      setBusyAction(false)
    }
  }

  async function handleUndoLast() {
    setActionError(null)
    setActionSuccess(null)
    setBusyAction(true)
    try {
      const res = await undoLastAuctionAction()
      setActionSuccess(
        `Undid ${res.undone_action} for ${res.sr_no ? `#${res.sr_no} ` : ''}${res.player_name}.`
      )
      await refresh()
      if (tab === 'results') await loadAudit()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Nothing to undo.')
    } finally {
      setBusyAction(false)
    }
  }

  async function handleToggleNowBidding(player: EnrichedAuctionPlayer) {
    setActionError(null)
    const isCurrent = nowBiddingPlayer?.id === player.id
    try {
      await setNowBiddingPlayer(isCurrent ? null : player.id)
      setActionSuccess(
        isCurrent
          ? 'Cleared Now Bidding spotlight.'
          : `Now Bidding live on public & projector screens: #${player.sr_no} ${player.full_name}`
      )
      await refresh()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update Now Bidding.')
    }
  }

  async function handleQuickAdd(e: FormEvent) {
    e.preventDefault()
    setActionError(null)
    if (quickName.trim().length < 2) {
      setActionError('Enter a valid player name (at least 2 characters).')
      return
    }
    const parsedSr = quickSrNo.trim() ? Number(quickSrNo.trim()) : null
    if (parsedSr !== null && (!Number.isInteger(parsedSr) || parsedSr < 1)) {
      setActionError('Optional Sr No must be a positive whole number.')
      return
    }

    setAddingQuick(true)
    try {
      const added = await quickAddAuctionPlayer(quickName, quickRole, parsedSr)
      await refresh()
      setSelectedPlayerId(added.id)
      setQuickName('')
      setQuickSrNo('')
      setShowQuickAdd(false)
      setActionSuccess(`Added #${added.sr_no} ${added.full_name} (${added.playing_role}) and selected.`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to add player.')
    } finally {
      setAddingQuick(false)
    }
  }

  async function handleReturnToPool(player: EnrichedAuctionPlayer) {
    setActionError(null)
    setActionSuccess(null)
    try {
      await returnPlayerToPool(player.id)
      setActionSuccess(`Returned #${player.sr_no} ${player.full_name} back to auction pool.`)
      await refresh()
      await loadAudit()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to return player to pool.')
    }
  }

  async function handleSaveEditedSale(e: FormEvent) {
    e.preventDefault()
    if (!editingSale) return
    const p = Number(editPrice)
    if (!editTeamId || !Number.isFinite(p) || p <= 0) {
      setActionError('Select a team and enter a positive price.')
      return
    }
    setSavingEdit(true)
    setActionError(null)
    try {
      await editAuctionSale(editingSale.id, editTeamId, p, editingSale.result_updated_at)
      setActionSuccess(`Updated sale for #${editingSale.sr_no} ${editingSale.full_name}.`)
      setEditingSale(null)
      await refresh()
      await loadAudit()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update sale.')
      await refresh()
    } finally {
      setSavingEdit(false)
    }
  }

  const filteredResultsList = useMemo(() => {
    const base = resultsFilter === 'sold' ? soldPlayers : unsoldPlayers
    const q = resultsSearch.trim().toLowerCase().replace(/^#/, '')
    if (!q) return base
    return base.filter(
      (p) =>
        p.full_name.toLowerCase().includes(q) ||
        String(p.sr_no).includes(q) ||
        (p.team?.name.toLowerCase().includes(q) ?? false)
    )
  }, [resultsFilter, soldPlayers, unsoldPlayers, resultsSearch])

  return (
    <section className="rounded-3xl border border-amber-400/40 bg-gradient-to-br from-[#0F1B36] via-[#0B1324] to-[#080D1A] p-4 sm:p-6 shadow-2xl space-y-4 sm:space-y-5">
      {/* Console Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h2 className="font-display text-xl min-[400px]:text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-tight flex items-center gap-2">
                <Gavel className="h-5 w-5 text-amber-400 shrink-0" />
                <span>LIVE AUCTION DESK</span>
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase shrink-0 ${
                  liveState === 'live'
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/40'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-400/40'
                }`}
              >
                <Radio className="h-3 w-3" />
                {liveState === 'live' ? 'LIVE' : 'SYNC'}
              </span>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Live Auction Console"
                className="lg:hidden inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Sold: <strong className="text-emerald-300">{soldPlayers.length}</strong> • Unsold:{' '}
            <strong className="text-rose-300">{unsoldPlayers.length}</strong> • Remaining:{' '}
            <strong className="text-amber-300">{pendingPlayers.length}</strong>
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <Link
            to="/auction"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-amber-300 hover:border-amber-400/50"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Public Live</span>
          </Link>
          <Link
            to="/auction/projector"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Projector View</span>
          </Link>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Live Auction Console"
              className="hidden lg:inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Console Sub-Tabs */}
      <div className="grid grid-cols-3 sm:flex sm:flex-wrap gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => setTab('desk')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider transition ${
            tab === 'desk'
              ? 'bg-amber-400 text-slate-950 shadow'
              : 'border border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
          }`}
        >
          <Gavel className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
          <span className="sm:hidden">1. Sale</span>
          <span className="hidden sm:inline">1. Record Sale</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('results')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider transition ${
            tab === 'results'
              ? 'bg-amber-400 text-slate-950 shadow'
              : 'border border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
          }`}
        >
          <History className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
          <span className="sm:hidden">2. Sales ({soldPlayers.length + unsoldPlayers.length})</span>
          <span className="hidden sm:inline">
            2. Sales, Edit &amp; Audit ({soldPlayers.length + unsoldPlayers.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('teams')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider transition ${
            tab === 'teams'
              ? 'bg-amber-400 text-slate-950 shadow'
              : 'border border-slate-700 bg-slate-950 text-slate-300 hover:text-white'
          }`}
        >
          <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
          <span className="sm:hidden">3. Teams</span>
          <span className="hidden sm:inline">3. 8 Teams &amp; Settings</span>
        </button>
      </div>

      {(loadError || actionError) && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-950/45 px-4 py-3 text-xs sm:text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{actionError || loadError}</span>
        </div>
      )}

      {actionSuccess && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/45 bg-emerald-950/40 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-400" />
          <p className="mt-2 text-sm text-slate-300">Loading auction desk...</p>
        </div>
      ) : tab === 'desk' ? (
        /* TAB 1: ULTRA-FAST RECORD SALE DESK */
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Column: Step A - Search & Select Player */}
          <div className="lg:col-span-5 space-y-3 rounded-2xl border border-slate-800 bg-[#080E1B] p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-extrabold uppercase text-amber-300">
                A. Select Player
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setHideSoldInSearch((v) => !v)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-slate-300"
                >
                  {hideSoldInSearch ? 'Hiding Sold' : 'Showing All'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickAdd((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-[11px] font-bold text-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Quick Add</span>
                </button>
              </div>
            </div>

            {showQuickAdd && (
              <form
                onSubmit={handleQuickAdd}
                className="rounded-xl border border-amber-400/35 bg-slate-950 p-3 space-y-2.5"
              >
                <p className="text-xs font-bold text-amber-300 uppercase">
                  Add Unregistered Player
                </p>
                <input
                  type="text"
                  required
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Player full name"
                  className="w-full min-h-[42px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-base text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={quickRole}
                    onChange={(e) => setQuickRole(e.target.value as PlayingRole)}
                    className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-base text-white"
                  >
                    {PLAYING_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={quickSrNo}
                    onChange={(e) => setQuickSrNo(e.target.value)}
                    placeholder="Sr No (auto)"
                    className="min-h-[42px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-base text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingQuick}
                  className="w-full min-h-[42px] rounded-lg bg-amber-400 text-xs font-extrabold uppercase text-slate-950"
                >
                  {addingQuick ? 'Adding...' : 'Add & Select Player'}
                </button>
              </form>
            )}

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={playerSearch}
                onChange={(e) => setPlayerSearch(e.target.value)}
                placeholder="Search by Name or Sr No (e.g. 22)..."
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-4 py-2 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="max-h-[240px] sm:max-h-[340px] overflow-y-auto space-y-1.5 pr-1">
              {matchingDeskPlayers.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-400">
                  No matching players found.
                </p>
              ) : (
                matchingDeskPlayers.map((p) => {
                  const isSelected = selectedPlayerId === p.id
                  const isBidding = nowBiddingPlayer?.id === p.id
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedPlayerId(p.id)
                        setConfirmOverPurse(false)
                        setActionError(null)
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition ${
                        isSelected
                          ? 'border-amber-400 bg-amber-400/15 ring-1 ring-amber-400/50'
                          : 'border-slate-800 bg-slate-950/70 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-8 min-w-[36px] items-center justify-center rounded-lg bg-slate-900 border border-slate-700 px-1.5 font-display text-sm font-extrabold text-amber-300 shrink-0">
                          #{p.sr_no}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">
                            {p.full_name}
                          </p>
                          <p className="text-[11px] text-slate-400">{p.playing_role}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isBidding && (
                          <span className="rounded bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            LIVE
                          </span>
                        )}
                        {p.auction_status === 'sold' ? (
                          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            SOLD ({p.team?.short_code})
                          </span>
                        ) : p.auction_status === 'unsold' ? (
                          <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                            UNSOLD
                          </span>
                        ) : (
                          <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                            Pool
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          {/* Right Column: Selected Player + Step B (8 Teams) + Step C (Price) + Step D (SOLD/UNSOLD) */}
          <div className="lg:col-span-7 space-y-4">
            {/* Selected Player Card + Now Bidding */}
            <div className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4">
              {selectedPlayer ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      name={selectedPlayer.full_name}
                      photoUrl={selectedPlayer.photo_url}
                      className="h-14 w-14 rounded-xl text-xl"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-amber-400 px-2 py-0.5 font-display text-sm font-extrabold text-slate-950">
                          SR #{selectedPlayer.sr_no}
                        </span>
                        <span className="text-xs font-bold text-amber-300">
                          {selectedPlayer.playing_role}
                        </span>
                      </div>
                      <h4 className="mt-1 font-display text-2xl font-extrabold uppercase text-white truncate">
                        {selectedPlayer.full_name}
                      </h4>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleNowBidding(selectedPlayer)}
                    className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-extrabold uppercase transition ${
                      nowBiddingPlayer?.id === selectedPlayer.id
                        ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                        : 'border-amber-400/45 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20'
                    }`}
                  >
                    <Radio className="h-4 w-4" />
                    <span>
                      {nowBiddingPlayer?.id === selectedPlayer.id
                        ? 'Clear Now Bidding'
                        : 'Set Now Bidding'}
                    </span>
                  </button>
                </div>
              ) : (
                <p className="text-sm text-slate-400 text-center py-2">
                  Pick a player from the left list (or search by Sr No / Name) to record a sale.
                </p>
              )}
            </div>

            {/* Step B: 8 Colored Team Buttons */}
            <div className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4 space-y-3">
              <h3 className="font-display text-lg font-extrabold uppercase text-amber-300">
                B. Pick Team
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {teamSummaries.map((s) => {
                  const active = selectedTeamId === s.team.id
                  return (
                    <button
                      key={s.team.id}
                      type="button"
                      onClick={() => {
                        setSelectedTeamId(s.team.id)
                        setConfirmOverPurse(false)
                      }}
                      className={`min-h-[68px] rounded-xl border p-2.5 text-left transition active:scale-[0.97] ${
                        active
                          ? 'ring-2 ring-white shadow-lg'
                          : 'border-slate-700/80 hover:brightness-110'
                      }`}
                      style={{
                        backgroundColor: active ? s.team.color : '#0B1324',
                        borderColor: s.team.color,
                        borderLeftWidth: '5px',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-xs font-extrabold uppercase ${
                            active ? 'text-white' : 'text-slate-100'
                          }`}
                        >
                          {s.team.short_code}
                        </span>
                        <span
                          className={`text-[10px] font-bold ${
                            active ? 'text-white/90' : 'text-slate-400'
                          }`}
                        >
                          {s.playersBought} bought
                        </span>
                      </div>
                      <p
                        className={`mt-0.5 text-xs font-bold truncate ${
                          active ? 'text-white' : 'text-slate-200'
                        }`}
                      >
                        {s.team.name}
                      </p>
                      {s.remainingPurse !== null && (
                        <p
                          className={`mt-0.5 text-[10px] font-semibold ${
                            active ? 'text-white/90' : 'text-amber-300'
                          }`}
                        >
                          Left: {formatAuctionAmount(s.remainingPurse, settings.currency_label)}
                        </p>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Step C & D: Price + Quick Increments + SOLD / UNSOLD / UNDO */}
            <div className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-extrabold uppercase text-amber-300">
                  C. Final Price ({settings.currency_label})
                </h3>
                {selectedTeamSummary?.maxAllowedBid !== null &&
                  selectedTeamSummary?.maxAllowedBid !== undefined && (
                    <span className="text-xs font-bold text-slate-300">
                      Max Bid:{' '}
                      <span className="text-amber-300">
                        {formatAuctionAmount(
                          selectedTeamSummary.maxAllowedBid,
                          settings.currency_label
                        )}
                      </span>
                    </span>
                  )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={priceInput}
                  onChange={(e) => {
                    setPriceInput(e.target.value)
                    setConfirmOverPurse(false)
                  }}
                  placeholder="Enter final price..."
                  className="flex-1 min-h-[52px] rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 font-display text-2xl font-extrabold text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPriceInput('')
                    setConfirmOverPurse(false)
                  }}
                  className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-300 hover:text-white"
                >
                  Clear
                </button>
              </div>

              {/* Quick Increment Buttons */}
              <div className="grid grid-cols-4 gap-2">
                {[500, 1000, 2000, 5000].map((inc) => (
                  <button
                    key={inc}
                    type="button"
                    onClick={() => {
                      setPriceInput(String((Number(priceInput || '0') || 0) + inc))
                      setConfirmOverPurse(false)
                    }}
                    className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-2 py-2 text-xs font-extrabold text-amber-300 hover:border-amber-400 active:scale-95"
                  >
                    +{inc.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>

              {/* Over Purse Warning */}
              {(overRemainingPurse || overMaxBid) && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/60 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>
                    Warning: {formatAuctionAmount(parsedPrice, settings.currency_label)} exceeds{' '}
                    {selectedTeamSummary?.team.name}&apos;s{' '}
                    {overRemainingPurse ? 'remaining purse' : 'max allowed bid'}!{' '}
                    {confirmOverPurse
                      ? 'Tap SOLD again to confirm anyway.'
                      : 'Review price before confirming.'}
                  </span>
                </div>
              )}

              {/* Big Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleSold}
                  className="sm:col-span-6 inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-emerald-500 px-5 py-3 font-display text-2xl font-extrabold uppercase tracking-wider text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-105 active:scale-[0.98] disabled:opacity-50"
                >
                  {busyAction ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-6 w-6" />
                  )}
                  <span>{confirmOverPurse ? 'CONFIRM SOLD' : 'SOLD'}</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleUnsold}
                  className="sm:col-span-3 inline-flex min-h-[56px] items-center justify-center gap-1.5 rounded-2xl border border-rose-500/45 bg-rose-500/15 px-4 py-3 text-sm font-extrabold uppercase text-rose-200 hover:bg-rose-500/25 active:scale-[0.98] disabled:opacity-50"
                >
                  <XCircle className="h-5 w-5" />
                  <span>UNSOLD</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction}
                  onClick={handleUndoLast}
                  className="sm:col-span-3 inline-flex min-h-[56px] items-center justify-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-extrabold uppercase text-amber-300 hover:border-amber-400/50 active:scale-[0.98] disabled:opacity-50"
                >
                  <Undo2 className="h-4 w-4" />
                  <span>Undo Last</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : tab === 'results' ? (
        /* TAB 2: RESULTS, EDIT SALE, EXPORTS & AUDIT LOG */
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setResultsFilter('sold')}
                className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-extrabold uppercase ${
                  resultsFilter === 'sold'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'border border-slate-700 bg-slate-950 text-slate-300'
                }`}
              >
                Sold Players ({soldPlayers.length})
              </button>
              <button
                type="button"
                onClick={() => setResultsFilter('unsold')}
                className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-extrabold uppercase ${
                  resultsFilter === 'unsold'
                    ? 'bg-rose-500 text-white'
                    : 'border border-slate-700 bg-slate-950 text-slate-300'
                }`}
              >
                Unsold Players ({unsoldPlayers.length})
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  exportAuctionSquadsCsv(teamSummaries, unsoldPlayers, settings.currency_label)
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold uppercase text-amber-300"
              >
                <Download className="h-4 w-4" />
                <span>Export Squads CSV</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  generateTeamWiseAuctionPdf(
                    teamSummaries,
                    unsoldPlayers,
                    settings.currency_label
                  )
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold uppercase text-slate-950"
              >
                <FileText className="h-4 w-4" />
                <span>Team-Wise PDF</span>
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={resultsSearch}
              onChange={(e) => setResultsSearch(e.target.value)}
              placeholder="Search sales by player name, Sr No, or team..."
              className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 pl-10 pr-4 py-2 text-base text-white"
            />
          </div>

          {filteredResultsList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-10 text-center text-sm text-slate-400">
              No {resultsFilter} players yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredResultsList.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#080E1B] p-4"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-amber-300">
                      SR #{p.sr_no} • {p.playing_role}
                    </p>
                    <p className="font-bold text-white truncate">{p.full_name}</p>
                    {p.auction_status === 'sold' ? (
                      <p className="text-xs font-semibold text-emerald-300 mt-0.5">
                        SOLD to {p.team?.name} •{' '}
                        {formatAuctionAmount(p.price, settings.currency_label)}
                      </p>
                    ) : (
                      <p className="text-xs font-semibold text-rose-300 mt-0.5">UNSOLD</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {p.auction_status === 'sold' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSale(p)
                            setEditTeamId(p.team_id ?? teams[0]?.id ?? '')
                            setEditPrice(String(p.price))
                          }}
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-amber-300"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReturnToPool(p)}
                          title="Delete sale & return player to pool"
                          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/25"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleReturnToPool(p)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Return to Pool</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Edit Sale Modal */}
          {editingSale && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
              <form
                onSubmit={handleSaveEditedSale}
                className="w-full max-w-md rounded-3xl border border-amber-400/35 bg-[#0B1324] p-6 space-y-4 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-2xl font-extrabold uppercase text-white">
                    Edit Sale • #{editingSale.sr_no}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingSale(null)}
                    className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-sm font-bold text-amber-300">{editingSale.full_name}</p>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                    Team
                  </label>
                  <select
                    value={editTeamId}
                    onChange={(e) => setEditTeamId(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.short_code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                    Final Price ({settings.currency_label})
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    required
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingSale(null)}
                    className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-900 px-4 text-xs font-bold text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="min-h-[44px] rounded-xl bg-amber-400 px-5 text-xs font-extrabold uppercase text-slate-950"
                  >
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Audit Log */}
          <div className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold uppercase text-amber-300 flex items-center gap-2">
                <Users className="h-4 w-4" />
                <span>Audit Log</span>
              </h3>
              <button
                type="button"
                onClick={loadAudit}
                className="text-xs font-bold text-amber-300 hover:underline"
              >
                {loadingAudit ? 'Refreshing...' : 'Refresh Log'}
              </button>
            </div>

            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No audit entries yet.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80 text-xs">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="inline-block rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300 mr-2">
                        {log.action}
                      </span>
                      <span className="font-bold text-white">
                        {log.sr_no ? `#${log.sr_no} ` : ''}
                        {log.player_name}
                      </span>
                      <span className="text-slate-400 ml-2">by {log.performed_by}</span>
                    </div>
                    <span className="text-slate-500">
                      {new Date(log.created_at).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* TAB 3: 8 TEAMS & SETTINGS */
        <TeamsSettingsPanel teams={teams} settings={settings} onRefresh={refresh} />
      )}
    </section>
  )
}
