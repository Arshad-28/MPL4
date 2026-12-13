import { useCallback, useContext, useEffect, useMemo, useState, createContext } from 'react'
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

export const TournamentDataContext = createContext<TournamentDataValue | null>(null)

export function useStandaloneTournamentData(): TournamentDataValue {
  const [snapshot, setSnapshot] = useState<TournamentSnapshot>(EMPTY_SNAPSHOT)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)
  const [liveState, setLiveState] = useState<LiveConnectionState>('connecting')

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }
    try {
      const next = await fetchPublicTournamentSnapshot()
      setSnapshot(next)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tournament data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return

    let active = true
    const runInitial = async () => {
      if (active) await refresh()
    }
    void runInitial()

    const channel = supabase
      .channel('mpl4-live-tournament-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'balls' }, () => refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'innings' }, () => refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, () => refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fixtures' }, () => refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams' }, () => refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tournament_settings' }, () =>
        refresh()
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setLiveState('live')
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setLiveState('polling')
        }
      })

    const timer = window.setInterval(() => {
      refresh()
    }, 8000)

    return () => {
      active = false
      window.clearInterval(timer)
      supabase?.removeChannel(channel)
    }
  }, [refresh])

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
