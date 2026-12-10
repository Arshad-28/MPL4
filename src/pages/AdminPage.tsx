import type { Session } from '@supabase/supabase-js'
import {
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Eye,
  Gavel,
  Hash,
  Loader2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  Trash2,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AdminLogin } from '../components/admin/AdminLogin'
import { AssignNumberSection } from '../components/admin/AssignNumberSection'
import { LiveAuctionConsole } from '../components/admin/auction/LiveAuctionConsole'
import { PdfGeneratorSection } from '../components/admin/PdfGeneratorSection'
import { PlayerAvatar } from '../components/admin/PlayerAvatar'
import {
  AddPlayerModal,
  DeletePlayerModal,
  EditPlayerModal,
  ViewPlayerModal,
} from '../components/admin/PlayerModals'
import {
  assignPlayerNumber,
  createPlayerByAdmin,
  deletePlayerRecord,
  fetchAllPlayers,
  fetchPublicTournamentInfo,
  isAuthorizedAdminEmail,
  replacePlayerPhoto,
  setTournamentRegistrationOpen,
  signOutAdmin,
  updatePlayerDetails,
  updatePlayerStatus,
} from '../lib/api'
import { exportPlayersToCsv } from '../lib/csvExport'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import {
  PLAYING_ROLES,
  type Player,
  type PlayingRole,
  REGISTRATION_STATUSES,
  type RegistrationStatus,
} from '../types/player'

function StatusBadge({ status }: { status: RegistrationStatus }) {
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
        <CheckCircle2 className="h-3 w-3" />
        Approved
      </span>
    )
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
        <XCircle className="h-3 w-3" />
        Rejected
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
      <Clock className="h-3 w-3" />
      Pending
    </span>
  )
}

export function AdminPage() {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState<boolean>(isSupabaseConfigured)

  const [players, setPlayers] = useState<Player[]>([])
  const [loadingData, setLoadingData] = useState(false)
  const [registrationOpen, setRegistrationOpen] = useState(true)
  const [togglingReg, setTogglingReg] = useState(false)
  const [bannerError, setBannerError] = useState<string | null>(null)
  const [actionBusyId, setActionBusyId] = useState<string | null>(null)

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<PlayingRole | 'ALL'>('ALL')
  const [statusFilter, setStatusFilter] = useState<RegistrationStatus | 'ALL'>('ALL')

  // Modals & Admin sub-panels
  const [liveAuctionMode, setLiveAuctionMode] = useState<'closed' | 'desk' | 'teams'>('closed')
  const [showAssignPanel, setShowAssignPanel] = useState(false)
  const [showAddPlayer, setShowAddPlayer] = useState(false)
  const [viewingPlayer, setViewingPlayer] = useState<Player | null>(null)
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null)
  const [deletingPlayer, setDeletingPlayer] = useState<Player | null>(null)

  const liveAuctionRef = useRef<HTMLDivElement | null>(null)
  const assignPanelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (liveAuctionMode !== 'closed') {
      requestAnimationFrame(() => {
        liveAuctionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }, [liveAuctionMode])

  useEffect(() => {
    if (showAssignPanel) {
      requestAnimationFrame(() => {
        assignPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }, [showAssignPanel])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return
    }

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

  const loadDashboardData = useCallback(async (): Promise<Player[]> => {
    setLoadingData(true)
    setBannerError(null)
    try {
      const [playerList, info] = await Promise.all([
        fetchAllPlayers(),
        fetchPublicTournamentInfo(),
      ])
      setPlayers(playerList)
      setRegistrationOpen(info.registration_open)
      return playerList
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to load dashboard data.')
      return []
    } finally {
      setLoadingData(false)
    }
  }, [])

  useEffect(() => {
    if (!session) return
    let active = true
    Promise.all([fetchAllPlayers(), fetchPublicTournamentInfo()])
      .then(([playerList, info]) => {
        if (!active) return
        setPlayers(playerList)
        setRegistrationOpen(info.registration_open)
      })
      .catch((err) => {
        if (!active) return
        setBannerError(err instanceof Error ? err.message : 'Failed to load dashboard data.')
      })
    return () => {
      active = false
    }
  }, [session])

  // Auto-update dashboard via Supabase Realtime when players register from phones
  useEffect(() => {
    if (!session || !supabase) return

    const channel = supabase
      .channel('mpl-admin-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'players' },
        () => {
          loadDashboardData()
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'tournament_settings' },
        (payload) => {
          const next = payload.new as { registration_open?: boolean }
          if (typeof next.registration_open === 'boolean') {
            setRegistrationOpen(next.registration_open)
          }
        }
      )
      .subscribe()

    return () => {
      supabase?.removeChannel(channel)
    }
  }, [session, loadDashboardData])

  const stats = useMemo(() => {
    return {
      total: players.length,
      batsmen: players.filter((p) => p.playing_role === 'Batsman').length,
      bowlers: players.filter((p) => p.playing_role === 'Bowler').length,
      allRounders: players.filter((p) => p.playing_role === 'All-Rounder').length,
      wicketkeepers: players.filter((p) => p.playing_role === 'Wicketkeeper').length,
      approved: players.filter((p) => p.registration_status === 'Approved').length,
      pending: players.filter((p) => p.registration_status === 'Pending').length,
    }
  }, [players])

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return players.filter((p) => {
      if (roleFilter !== 'ALL' && p.playing_role !== roleFilter) return false
      if (statusFilter !== 'ALL' && p.registration_status !== statusFilter) return false
      if (!q) return true
      return (
        p.full_name.toLowerCase().includes(q) ||
        p.registration_id.toLowerCase().includes(q) ||
        (p.mobile_number ?? '').includes(q) ||
        (p.assigned_number !== null && String(p.assigned_number).includes(q.replace(/^#/, '')))
      )
    })
  }, [players, searchQuery, roleFilter, statusFilter])

  async function handleToggleRegistration() {
    setTogglingReg(true)
    setBannerError(null)
    try {
      const next = await setTournamentRegistrationOpen(!registrationOpen)
      setRegistrationOpen(next)
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to toggle registration.')
    } finally {
      setTogglingReg(false)
    }
  }

  async function handleStatusChange(player: Player, status: RegistrationStatus) {
    setActionBusyId(player.id)
    setBannerError(null)
    try {
      const updated = await updatePlayerStatus(player.id, status)
      setPlayers((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
      if (viewingPlayer?.id === updated.id) setViewingPlayer(updated)
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to update status.')
    } finally {
      setActionBusyId(null)
    }
  }

  async function handleAssignNumber(
    playerId: string,
    assignedNumber: number | null
  ): Promise<Player> {
    const updated = await assignPlayerNumber(playerId, assignedNumber)
    setPlayers((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
    if (viewingPlayer?.id === updated.id) setViewingPlayer(updated)
    if (editingPlayer?.id === updated.id) setEditingPlayer(updated)
    return updated
  }

  async function handleCreatePlayer(input: Parameters<typeof createPlayerByAdmin>[0]) {
    const created = await createPlayerByAdmin(input)
    setPlayers((prev) => [created, ...prev])
  }

  async function handleSaveDetails(
    player: Player,
    updates: Parameters<typeof updatePlayerDetails>[1]
  ) {
    const updated = await updatePlayerDetails(player.id, updates)
    setPlayers((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
    if (viewingPlayer?.id === updated.id) setViewingPlayer(updated)
  }

  async function handleReplacePhoto(player: Player, blob: Blob): Promise<Player> {
    const updated = await replacePlayerPhoto(player, blob)
    setPlayers((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
    if (viewingPlayer?.id === updated.id) setViewingPlayer(updated)
    if (editingPlayer?.id === updated.id) setEditingPlayer(updated)
    return updated
  }

  async function handleConfirmDelete(player: Player) {
    await deletePlayerRecord(player)
    setPlayers((prev) => prev.filter((p) => p.id !== player.id))
    if (viewingPlayer?.id === player.id) setViewingPlayer(null)
  }

  async function handleSignOut() {
    try {
      await signOutAdmin()
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Sign out failed.')
    }
  }

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-20 text-center">
        <Loader2 className="mx-auto h-9 w-9 animate-spin text-amber-400" />
        <p className="mt-3 text-sm text-slate-300">Verifying organizer session...</p>
      </div>
    )
  }

  if (!session) {
    return <AdminLogin onSuccess={() => loadDashboardData()} />
  }

  const statCards = [
    { label: 'Total Registered Players', value: stats.total, accent: 'text-white' },
    { label: 'Total Batsmen', value: stats.batsmen, accent: 'text-amber-300' },
    { label: 'Total Bowlers', value: stats.bowlers, accent: 'text-sky-300' },
    { label: 'Total All-Rounders', value: stats.allRounders, accent: 'text-purple-300' },
    { label: 'Total Wicketkeepers', value: stats.wicketkeepers, accent: 'text-cyan-300' },
    { label: 'Approved Players', value: stats.approved, accent: 'text-emerald-300' },
    { label: 'Pending Players', value: stats.pending, accent: 'text-amber-400' },
  ]

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-6 min-[480px]:px-5 sm:px-6 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="min-w-0">
            <div className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-300">
              <Shield className="h-3 w-3 shrink-0" />
              <span className="truncate">{session.user.email}</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl min-[400px]:text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-white leading-tight">
              MPL SEASON 4 – ADMIN PANEL
            </h1>
          </div>

          <div className="flex sm:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loadingData}
              onClick={() => loadDashboardData()}
              aria-label="Refresh dashboard"
              className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 active:scale-95"
            >
              <RefreshCw className={`h-4 w-4 ${loadingData ? 'animate-spin text-amber-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-rose-300 active:scale-95"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2">
          {/* Live Auction Console Toggle */}
          <button
            type="button"
            onClick={() =>
              setLiveAuctionMode((m) => (m === 'desk' ? 'closed' : 'desk'))
            }
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 sm:px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition active:scale-[0.98] ${
              liveAuctionMode === 'desk'
                ? 'border-emerald-300 bg-emerald-400 text-slate-950 shadow-md shadow-emerald-500/20'
                : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
            }`}
          >
            <Gavel className="h-4 w-4 shrink-0" />
            <span>Live Auction</span>
          </button>

          {/* Edit Teams Shortcut */}
          <button
            type="button"
            onClick={() =>
              setLiveAuctionMode((m) => (m === 'teams' ? 'closed' : 'teams'))
            }
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 sm:px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition active:scale-[0.98] ${
              liveAuctionMode === 'teams'
                ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'border-amber-400/45 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20'
            }`}
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Edit Teams</span>
          </button>

          {/* Assign Player Number Toggle */}
          <button
            type="button"
            onClick={() => setShowAssignPanel((v) => !v)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 sm:px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition active:scale-[0.98] ${
              showAssignPanel
                ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                : 'border-amber-400/45 bg-amber-400/10 text-amber-300 hover:bg-amber-400/20'
            }`}
          >
            <Hash className="h-4 w-4 shrink-0" />
            <span className="sm:hidden">
              Numbers ({players.filter((p) => p.assigned_number !== null).length}/{players.length})
            </span>
            <span className="hidden sm:inline">
              Assign Player Number ({players.filter((p) => p.assigned_number !== null).length}/
              {players.length})
            </span>
          </button>

          {/* Registration Open/Close Toggle */}
          <button
            type="button"
            disabled={togglingReg}
            onClick={handleToggleRegistration}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 sm:px-4 py-2 text-xs font-extrabold uppercase tracking-wider transition active:scale-[0.98] ${
              registrationOpen
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
            }`}
          >
            {togglingReg ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : registrationOpen ? (
              <Unlock className="h-4 w-4 shrink-0" />
            ) : (
              <Lock className="h-4 w-4 shrink-0" />
            )}
            <span className="sm:hidden">
              {registrationOpen ? 'Reg: OPEN' : 'Reg: CLOSED'}
            </span>
            <span className="hidden sm:inline">
              {registrationOpen ? 'Registration: OPEN (Click to Close)' : 'Registration: CLOSED (Click to Reopen)'}
            </span>
          </button>

          <button
            type="button"
            disabled={loadingData}
            onClick={() => loadDashboardData()}
            className="hidden sm:inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50 transition"
          >
            <RefreshCw className={`h-4 w-4 ${loadingData ? 'animate-spin text-amber-400' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="hidden sm:inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-bold text-rose-300 hover:border-rose-400/50 transition"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {bannerError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
          {bannerError}
        </div>
      )}

      {/* Live Auction Console / Team Editor (opened immediately at top for instant mobile visibility) */}
      {liveAuctionMode !== 'closed' && (
        <div ref={liveAuctionRef} className="scroll-mt-20">
          <LiveAuctionConsole
            key={liveAuctionMode}
            initialTab={liveAuctionMode === 'teams' ? 'teams' : 'desk'}
            onClose={() => setLiveAuctionMode('closed')}
          />
        </div>
      )}

      {/* Manual Player Number Assignment Section */}
      {showAssignPanel && (
        <div ref={assignPanelRef} className="scroll-mt-20">
          <AssignNumberSection
            players={players}
            onAssignNumber={handleAssignNumber}
            onClose={() => setShowAssignPanel(false)}
          />
        </div>
      )}

      {/* Dashboard Statistics */}
      <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
        {statCards.map((card, idx) => (
          <div
            key={card.label}
            className={`rounded-2xl border border-slate-800 bg-[#0B1324] p-3.5 min-[480px]:p-4 flex flex-col justify-between ${
              idx === 0 ? 'col-span-2 sm:col-span-2 lg:col-span-1' : ''
            }`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 leading-snug">
              {card.label}
            </span>
            <span className={`mt-1.5 font-display text-3xl font-extrabold ${card.accent}`}>
              {card.value}
            </span>
          </div>
        ))}
      </section>

      {/* Most Important Feature: Auction PDF Generator */}
      <PdfGeneratorSection players={players} onRefreshLatest={loadDashboardData} />

      {/* Player Management Section */}
      <section className="rounded-3xl border border-slate-800 bg-[#0B1324] p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
              Registered Players Directory
            </h2>
            <p className="text-xs text-slate-400">
              Showing {filteredPlayers.length} of {players.length} registered players
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddPlayer(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 transition"
            >
              <Plus className="h-4 w-4" />
              <span>Add Player</span>
            </button>
            <button
              type="button"
              disabled={filteredPlayers.length === 0}
              onClick={() => exportPlayersToCsv(filteredPlayers)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-amber-300 hover:bg-amber-400/20 disabled:opacity-40 transition"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV ({filteredPlayers.length})</span>
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-6 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by player name, registration ID, or mobile..."
              className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950/90 pl-10 pr-4 py-2.5 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as PlayingRole | 'ALL')}
              aria-label="Filter by playing role"
              className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="ALL">All Playing Roles</option>
              {PLAYING_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as RegistrationStatus | 'ALL')}
              aria-label="Filter by approval status"
              className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950/90 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              {REGISTRATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Empty or Loading States */}
        {loadingData && players.length === 0 ? (
          <div className="py-14 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-400" />
            <p className="mt-3 text-sm text-slate-300">Loading player registrations...</p>
          </div>
        ) : players.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-14 text-center px-4">
            <Users className="mx-auto h-10 w-10 text-slate-600" />
            <h3 className="mt-3 font-display text-xl font-bold uppercase text-slate-200">
              No Players Registered Yet
            </h3>
            <p className="mt-1 text-sm text-slate-400 max-w-md mx-auto">
              Share the registration link with players so they can submit their details and
              photographs from their phones.
            </p>
          </div>
        ) : filteredPlayers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-12 text-center px-4">
            <p className="text-sm font-semibold text-slate-300">
              No players match your search or filter criteria.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setRoleFilter('ALL')
                setStatusFilter('ALL')
              }}
              className="mt-3 text-xs font-bold text-amber-400 hover:underline"
            >
              Clear all filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-800">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-950 text-[11px] font-bold uppercase tracking-wider text-amber-300 border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3.5">Player</th>
                    <th className="px-3 py-3.5">Reg. ID</th>
                    <th className="px-3 py-3.5">Assigned #</th>
                    <th className="px-3 py-3.5">Mobile &amp; Age</th>
                    <th className="px-3 py-3.5">Role</th>
                    <th className="px-3 py-3.5">Batting / Bowling</th>
                    <th className="px-3 py-3.5">Date</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 bg-[#080E1B]">
                  {filteredPlayers.map((player) => {
                    const busy = actionBusyId === player.id
                    return (
                      <tr key={player.id} className="hover:bg-slate-900/60 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setViewingPlayer(player)}
                              className="shrink-0 group"
                              title="View profile"
                            >
                              <PlayerAvatar
                                name={player.full_name}
                                photoUrl={player.photo_url}
                                className="h-12 w-12 rounded-xl text-base group-hover:border-amber-300"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewingPlayer(player)}
                              className="font-bold text-white hover:text-amber-300 text-left"
                            >
                              {player.full_name}
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs font-bold text-amber-300">
                          {player.registration_id}
                        </td>
                        <td className="px-3 py-3">
                          {player.assigned_number !== null ? (
                            <span className="inline-block rounded-lg border border-amber-400/45 bg-amber-400/15 px-2.5 py-1 font-display text-sm font-extrabold text-amber-300">
                              #{player.assigned_number}
                            </span>
                          ) : (
                            <span className="inline-block rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                              Unassigned
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="font-semibold text-slate-200">
                            {player.mobile_number ?? 'Not provided'}
                          </div>
                          <div className="text-slate-400">Age: {player.age ?? '—'}</div>
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-block rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-100">
                            {player.playing_role}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <div className="text-slate-200">{player.batting_style}</div>
                          <div className="text-slate-400">{player.bowling_style}</div>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">
                          {new Date(player.created_at).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                          })}
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge status={player.registration_status} />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy || player.registration_status === 'Approved'}
                              onClick={() => handleStatusChange(player, 'Approved')}
                              title="Approve"
                              className="rounded-lg border border-emerald-500/30 bg-emerald-500/15 p-1.5 text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-30"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={busy || player.registration_status === 'Rejected'}
                              onClick={() => handleStatusChange(player, 'Rejected')}
                              title="Reject"
                              className="rounded-lg border border-rose-500/30 bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/30 disabled:opacity-30"
                            >
                              <XCircle className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setViewingPlayer(player)}
                              title="View profile"
                              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPlayer(player)}
                              title="Edit player"
                              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-amber-300 hover:border-amber-400/50"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingPlayer(player)}
                              title="Delete player"
                              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-rose-400 hover:border-rose-400/50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Cards */}
            <div className="lg:hidden grid grid-cols-1 gap-3 min-[540px]:grid-cols-2">
              {filteredPlayers.map((player) => (
                <div
                  key={player.id}
                  className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => setViewingPlayer(player)}
                      className="shrink-0"
                      title="View profile"
                    >
                      <PlayerAvatar
                        name={player.full_name}
                        photoUrl={player.photo_url}
                        className="h-16 w-16 rounded-xl text-xl"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold text-amber-300">
                            {player.registration_id}
                          </span>
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                              player.assigned_number !== null
                                ? 'border-amber-400/45 bg-amber-400/15 text-amber-300'
                                : 'border-slate-700 bg-slate-900 text-slate-400'
                            }`}
                          >
                            {player.assigned_number !== null
                              ? `#${player.assigned_number}`
                              : 'Unassigned'}
                          </span>
                        </div>
                        <StatusBadge status={player.registration_status} />
                      </div>
                      <h3 className="mt-1 font-bold text-white break-words">{player.full_name}</h3>
                      <p className="text-xs text-slate-400 break-words">
                        {player.playing_role} • Age {player.age ?? '—'} •{' '}
                        {player.mobile_number ?? 'No phone'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 rounded-xl bg-slate-950/70 p-2.5 text-xs text-slate-300">
                    <div>
                      <span className="text-slate-500">Bat:</span> {player.batting_style}
                    </div>
                    <div>
                      <span className="text-slate-500">Bowl:</span> {player.bowling_style}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      {player.registration_status !== 'Approved' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(player, 'Approved')}
                          className="min-h-[42px] rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 text-xs font-bold text-emerald-300 active:scale-95"
                        >
                          Approve
                        </button>
                      )}
                      {player.registration_status !== 'Rejected' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(player, 'Rejected')}
                          className="min-h-[42px] rounded-xl bg-rose-500/20 border border-rose-500/40 px-3 py-1.5 text-xs font-bold text-rose-300 active:scale-95"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPlayer(player)}
                        className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-amber-300 active:scale-95"
                        aria-label="Edit player"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingPlayer(player)}
                        className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-rose-400 active:scale-95"
                        aria-label="Delete player"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Modals */}
      {showAddPlayer && (
        <AddPlayerModal
          onClose={() => setShowAddPlayer(false)}
          onCreate={handleCreatePlayer}
        />
      )}

      {viewingPlayer && (
        <ViewPlayerModal
          player={viewingPlayer}
          onClose={() => setViewingPlayer(null)}
          onEdit={() => {
            const p = viewingPlayer
            setViewingPlayer(null)
            setEditingPlayer(p)
          }}
          onStatusChange={(status) => handleStatusChange(viewingPlayer, status)}
        />
      )}

      {editingPlayer && (
        <EditPlayerModal
          player={editingPlayer}
          onClose={() => setEditingPlayer(null)}
          onSaveDetails={handleSaveDetails}
          onReplacePhoto={handleReplacePhoto}
        />
      )}

      {deletingPlayer && (
        <DeletePlayerModal
          player={deletingPlayer}
          onClose={() => setDeletingPlayer(null)}
          onConfirmDelete={handleConfirmDelete}
        />
      )}
    </div>
  )
}
