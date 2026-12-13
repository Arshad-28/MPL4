import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { fetchPublicTournamentSnapshot } from '../lib/api'
import {
  calculateLeaderboards,
  calculatePointsTable,
  type PointsTableRow,
} from '../lib/cricketEngine'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import type { TournamentSnapshot } from '../types/tournament'

export type LiveConnectionState = 'live' | 'polling' | 'connecting'
export type LeaderboardsResult = ReturnType<typeof calculateLeaderboards>

export interface TournamentDataValue {
  snapshot: TournamentSnapshot
  pointsTable: PointsTableRow[]
  leaderboards: LeaderboardsResult
  loading: boolean
  error: string | null
  liveState: LiveConnectionState
  refresh: () => Promise<void>
}

const CACHE_KEY = 'mpl4_public_snapshot_v1'

const EMPTY_SNAPSHOT: TournamentSnapshot = {
  settings: {
    id: 1,
    tournament_name: 'MPL SEASON 4 – KODLIPETE',
    overs_per_innings: 8,
    wide_runs: 1,
    noball_runs: 1,
    free_hit_on_noball: true,
    max_overs_per_bowler: 2,
    points_win: 2,
    points_tie: 1,
    points_nr: 1,
    min_sr_balls: 10,
    min_econ_overs: 2,
    target_squad_size: 15,
    fixtures_locked: false,
    updated_at: '',
  },
  teams: [],
  players: [],
  fixtures: [],
  matches: [],
  innings: [],
  balls: [],
}

function loadCachedSnapshot(): TournamentSnapshot | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<TournamentSnapshot>
    if (
      !parsed ||
      !parsed.settings ||
      !Array.isArray(parsed.teams) ||
      !Array.isArray(parsed.players) ||
      !Array.isArray(parsed.fixtures) ||
      !Array.isArray(parsed.matches) ||
      !Array.isArray(parsed.innings) ||
      !Array.isArray(parsed.balls)
    ) {
      return null
    }
    return parsed as TournamentSnapshot
  } catch {
    return null
  }
}

function saveCachedSnapshot(data: TournamentSnapshot) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage quota restrictions
  }
}

export const TournamentDataContext = createContext<TournamentDataValue | null>(null)

export function useStandaloneTournamentData(): TournamentDataValue {
  const initialCached = useMemo(() => loadCachedSnapshot(), [])
  const [snapshot, setSnapshot] = useState<TournamentSnapshot>(
    () => initialCached ?? EMPTY_SNAPSHOT
  )
  const [loading, setLoading] = useState<boolean>(
    () => isSupabaseConfigured && !initialCached
  )
  const [error, setError] = useState<string | null>(null)
  const [liveState, setLiveState] = useState<LiveConnectionState>('connecting')

  const inFlightRef = useRef<Promise<void> | null>(null)
  const debounceTimerRef = useRef<number | null>(null)
  const liveStateRef = useRef<LiveConnectionState>('connecting')

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }
    if (inFlightRef.current) {
      return inFlightRef.current
    }

    const task = (async () => {
      try {
        const next = await fetchPublicTournamentSnapshot()
        setSnapshot(next)
        saveCachedSnapshot(next)
        setError(null)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load tournament data.')
      } finally {
        setLoading(false)
        inFlightRef.current = null
      }
    })()

    inFlightRef.current = task
    return task
  }, [])

  const scheduleRealtimeRefresh = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current)
    }
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null
      void refresh()
    }, 250)
  }, [refresh])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return

    let active = true
    const runInitial = async () => {
      if (active) await refresh()
    }
    void runInitial()

    const channel = supabase
      .channel('mpl4-live-tournament-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'balls' }, scheduleRealtimeRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'innings' }, scheduleRealtimeRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, scheduleRealtimeRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fixtures' }, scheduleRealtimeRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, scheduleRealtimeRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams' }, scheduleRealtimeRefresh)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tournament_settings' },
        scheduleRealtimeRefresh
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          liveStateRef.current = 'live'
          setLiveState('live')
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          liveStateRef.current = 'polling'
          setLiveState('polling')
        }
      })

    // Adaptive fallback polling: slower when WebSocket Realtime is live, paused in background tabs
    let tickCount = 0
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return
      tickCount += 1
      if (liveStateRef.current === 'live' && tickCount % 3 !== 0) return
      void refresh()
    }, 10000)

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void refresh()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      active = false
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current)
      }
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      supabase?.removeChannel(channel)
    }
  }, [refresh, scheduleRealtimeRefresh])

  const pointsTable = useMemo(() => calculatePointsTable(snapshot), [snapshot])
  const leaderboards = useMemo(() => calculateLeaderboards(snapshot), [snapshot])

  return {
    snapshot,
    pointsTable,
    leaderboards,
    loading,
    error,
    liveState,
    refresh,
  }
}

export function useTournamentData(): TournamentDataValue {
  const ctx = useContext(TournamentDataContext)
  if (!ctx) {
    throw new Error('useTournamentData must be used inside TournamentDataProvider')
  }
  return ctx
}
