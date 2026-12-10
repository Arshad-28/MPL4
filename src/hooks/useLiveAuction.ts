import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buildEnrichedAuctionData,
  fetchPublicAuctionSnapshot,
} from '../lib/auctionApi'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import type { PublicAuctionSnapshot } from '../types/auction'

export type LiveConnectionState = 'live' | 'polling' | 'connecting'

export function useLiveAuction() {
  const [snapshot, setSnapshot] = useState<PublicAuctionSnapshot | null>(null)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)
  const [liveState, setLiveState] = useState<LiveConnectionState>('connecting')
  const [flashSalePlayerId, setFlashSalePlayerId] = useState<string | null>(null)

  const knownSoldIdsRef = useRef<Set<string> | null>(null)
  const flashTimeoutRef = useRef<number | null>(null)

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured) return
    try {
      const next = await fetchPublicAuctionSnapshot()
      const currentSoldIds = new Set(
        next.results.filter((r) => r.status === 'sold').map((r) => r.player_id)
      )

      // Detect newly arrived sold player for live SOLD highlight animation
      if (knownSoldIdsRef.current !== null) {
        for (const r of next.results) {
          if (r.status === 'sold' && !knownSoldIdsRef.current.has(r.player_id)) {
            setFlashSalePlayerId(r.player_id)
            if (flashTimeoutRef.current) window.clearTimeout(flashTimeoutRef.current)
            flashTimeoutRef.current = window.setTimeout(() => {
              setFlashSalePlayerId(null)
            }, 4500)
            break
          }
        }
      }
      knownSoldIdsRef.current = currentSoldIds

      setSnapshot(next)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load live auction data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return

    let active = true
    const runInitialFetch = async () => {
      if (active) {
        await refresh()
      }
    }
    void runInitialFetch()

    const channel = supabase
      .channel('mpl4-live-auction-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'auction_results' }, () => {
        refresh()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'auction_teams' }, () => {
        refresh()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'auction_settings' }, () => {
        refresh()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players' }, () => {
        refresh()
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setLiveState('live')
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setLiveState('polling')
        }
      })

    // Safety-net polling for slow mobile networks or if WebSocket sleeps in background
    const pollInterval = window.setInterval(() => {
      refresh()
    }, 8000)

    return () => {
      active = false
      window.clearInterval(pollInterval)
      if (flashTimeoutRef.current) window.clearTimeout(flashTimeoutRef.current)
      supabase?.removeChannel(channel)
    }
  }, [refresh])

  const derived = useMemo(() => {
    if (!snapshot) {
      return {
        teams: [],
        settings: {
          id: 1,
          currency_label: 'Rs.',
          target_squad_size: null,
          min_bid_reserve: 0,
          now_bidding_player_id: null,
          updated_at: '',
        },
        enrichedPlayers: [],
        teamSummaries: [],
        soldPlayers: [],
        unsoldPlayers: [],
        pendingPlayers: [],
        nowBiddingPlayer: null,
      }
    }
    return {
      teams: snapshot.teams,
      settings: snapshot.settings,
      ...buildEnrichedAuctionData(snapshot),
    }
  }, [snapshot])

  return {
    ...derived,
    loading,
    error,
    liveState,
    flashSalePlayerId,
    refresh,
  }
}
