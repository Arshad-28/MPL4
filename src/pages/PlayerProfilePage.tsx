import { ArrowLeft, Image as ImageIcon, User } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PlayerAvatar } from '../components/admin/PlayerAvatar'
import { AutoBannerModal } from '../components/tournament/AutoBannerModal'
import { PlayerTagBadges } from '../components/tournament/PlayerTagBadge'
import { EmptyState, SkeletonCard, TeamChip } from '../components/ui/DesignSystem'
import { useTournamentData } from '../hooks/useTournamentData'
import { updateDocumentOgMeta } from '../lib/bannerConfig'
import type { BannerKind } from '../lib/bannerGenerator'
import { computeInningsSummary } from '../lib/cricketEngine'
import { getTeamAccentColor } from '../lib/themeColors'
import type { TournamentFixture, TournamentMatch } from '../types/tournament'

export function PlayerProfilePage() {
  const { playerId } = useParams<{ playerId: string }>()
  const { snapshot, leaderboards, loading } = useTournamentData()
  const [bannerTarget, setBannerTarget] = useState<{
    fixture: TournamentFixture
    match: TournamentMatch
    kind: BannerKind
  } | null>(null)

  const playerStats = useMemo(
    () => leaderboards.playerStats.find((s) => s.player.id === playerId) ?? null,
    [leaderboards.playerStats, playerId]
  )

  useEffect(() => {
    if (!playerStats) return
    updateDocumentOgMeta({
      title: `${playerStats.player.name} • ${playerStats.team?.name ?? 'MPL Season 4'}`,
      description: `${playerStats.player.role} • ${playerStats.runs} runs, ${playerStats.wickets} wickets in MPL Season 4 Kodlipete.`,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      image: playerStats.player.photo_url || undefined,
    })
  }, [playerStats])

  const matchPerformances = useMemo(() => {
    if (!playerStats) return []
    const teamMap = new Map(snapshot.teams.map((t) => [t.id, t]))
    const fixtureMap = new Map(snapshot.fixtures.map((f) => [f.id, f]))
    const list: {
      fixture: TournamentFixture
      match: TournamentMatch
      fixtureId: string
      matchNo: number
      opponentName: string
      battingText: string | null
      bowlingText: string | null
      defaultKind: BannerKind
    }[] = []

    for (const m of snapshot.matches) {
      const f = fixtureMap.get(m.fixture_id)
      if (!f) continue
      const matchInnings = snapshot.innings.filter(
        (i) => i.match_id === m.id && !i.is_super_over
      )
      let battingText: string | null = null
      let bowlingText: string | null = null

      for (const inn of matchInnings) {
        const innBalls = snapshot.balls.filter((b) => b.innings_id === inn.id)
        const summary = computeInningsSummary(inn, innBalls, snapshot.players, m)
        const bat = summary.batting.find((b) => b.playerId === playerStats.player.id)
        if (bat) {
          battingText = `${bat.runs}${bat.isOut ? '' : '*'} (${bat.balls}b)`
        }
        const bowl = summary.bowling.find((bw) => bw.playerId === playerStats.player.id)
        if (bowl) {
          bowlingText = `${bowl.wickets}/${bowl.runsConceded} (${bowl.oversDisplay} ov)`
        }
      }

      if (battingText || bowlingText) {
        const oppId =
          f.team_a_id === playerStats.player.team_id ? f.team_b_id : f.team_a_id
        list.push({
          fixture: f,
          match: m,
          fixtureId: f.id,
          matchNo: f.match_no,
          opponentName: teamMap.get(oppId)?.name ?? 'Opponent',
          battingText,
          bowlingText,
          defaultKind: battingText ? 'batting' : 'bowling',
        })
      }
    }

    return list
  }, [playerStats, snapshot])

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6 space-y-4">
        <SkeletonCard className="h-44" />
        <SkeletonCard className="h-56" />
      </div>
    )
  }

  if (!playerStats) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <EmptyState
          icon={User}
          title="Player profile not found"
          action={
            <Link to="/teams" className="ds-btn ds-btn-primary">
              Back to Teams
            </Link>
          }
        />
      </div>
    )
  }

  const { player, team } = playerStats
  const accent = getTeamAccentColor(team?.color, team?.slot_number)

  return (
    <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 sm:py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link to={team ? `/teams/${team.id}` : '/teams'} className="ds-btn ds-btn-secondary">
          <ArrowLeft className="h-4 w-4" />
          <span>{team ? team.name : 'Teams'}</span>
        </Link>

        {matchPerformances.length > 0 && (
          <button
            type="button"
            onClick={() =>
              setBannerTarget({
                fixture: matchPerformances[0].fixture,
                match: matchPerformances[0].match,
                kind: matchPerformances[0].defaultKind,
              })
            }
            className="ds-btn ds-btn-primary"
          >
            <ImageIcon className="h-4 w-4" />
            <span>Share Banner</span>
          </button>
        )}
      </div>

      {/* Player Header */}
      <section
        className="ds-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5"
        style={{
          borderTopWidth: '5px',
          borderTopColor: accent,
          background: `linear-gradient(180deg, ${accent}18 0%, var(--surface) 50%)`,
        }}
      >
        <PlayerAvatar
          name={player.name}
          photoUrl={player.photo_url}
          className="h-24 w-24 rounded-2xl text-3xl"
        />
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="ds-page-title text-[var(--text)]">{player.name}</h1>
            <PlayerTagBadges tags={player.tags} />
          </div>
          {team && (
            <Link to={`/teams/${team.id}`} className="inline-block">
              <TeamChip
                code={team.short_code}
                name={team.name}
                color={team.color}
                slotNumber={team.slot_number}
                solid
              />
            </Link>
          )}
          <p className="ds-small text-[var(--text-muted)]">
            <strong style={{ color: 'var(--accent)' }}>{player.role}</strong> •{' '}
            {player.batting_style} bat •{' '}
            {player.bowling_style === 'None' ? 'Does not bowl' : player.bowling_style}
          </p>
        </div>
      </section>

      {/* Batting & Bowling Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="ds-card p-4 space-y-3 tabular-nums">
          <h2 className="ds-section-title" style={{ color: 'var(--accent)' }}>
            Batting Stats
          </h2>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            {[
              ['Matches', playerStats.matchesPlayed],
              ['Innings', playerStats.inningsBatted],
              ['Runs', playerStats.runs],
              [
                'High Score',
                `${playerStats.highestScore}${playerStats.highestNotOut ? '*' : ''}`,
              ],
              ['Average', playerStats.battingAvg !== null ? playerStats.battingAvg.toFixed(2) : '—'],
              ['Strike Rate', playerStats.strikeRate.toFixed(1)],
              ['4s / 6s', `${playerStats.fours} / ${playerStats.sixes}`],
              ['Fifties', playerStats.fifties],
              ['Not Outs', playerStats.notOuts],
            ].map(([label, val]) => (
              <div key={String(label)} className="ds-card-raised p-2.5">
                <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">{label}</p>
                <p className="font-display text-2xl font-bold text-[var(--text)]">{val}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="ds-card p-4 space-y-3 tabular-nums">
          <h2 className="ds-section-title" style={{ color: 'var(--primary)' }}>
            Bowling &amp; Fielding
          </h2>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            {[
              ['Overs', playerStats.oversBowledDisplay],
              ['Wickets', playerStats.wickets],
              [
                'Best',
                playerStats.inningsBowled > 0
                  ? `${playerStats.bestBowlingWickets}/${playerStats.bestBowlingRuns}`
                  : '—',
              ],
              ['Economy', playerStats.economy !== null ? playerStats.economy.toFixed(2) : '—'],
              [
                'Bowl Avg',
                playerStats.bowlingAvg !== null ? playerStats.bowlingAvg.toFixed(2) : '—',
              ],
              [
                'Bowl SR',
                playerStats.bowlingStrikeRate !== null
                  ? playerStats.bowlingStrikeRate.toFixed(1)
                  : '—',
              ],
              ['Maidens', playerStats.maidens],
              ['Catches', playerStats.catches],
              ['Stumpings', playerStats.stumpings],
            ].map(([label, val]) => (
              <div key={String(label)} className="ds-card-raised p-2.5">
                <p className="text-[11px] font-bold uppercase text-[var(--text-muted)]">{label}</p>
                <p className="font-display text-2xl font-bold text-[var(--text)]">{val}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Match-by-match performance */}
      <section className="ds-card p-4 space-y-3">
        <h2 className="ds-section-title text-[var(--text)]">Match-by-Match Performance</h2>
        {matchPerformances.length === 0 ? (
          <p className="py-6 text-center ds-small text-[var(--text-muted)]">
            No match appearances recorded yet.
          </p>
        ) : (
          <div className="space-y-2 tabular-nums">
            {matchPerformances.map((mp) => (
              <div
                key={mp.fixtureId}
                className="flex flex-wrap items-center justify-between gap-2 ds-card-raised px-3.5 py-2.5 ds-small"
              >
                <Link
                  to={`/matches/${mp.fixtureId}`}
                  className="font-semibold text-[var(--text)] hover:text-[var(--primary)]"
                >
                  Match #{mp.matchNo} vs {mp.opponentName}
                </Link>
                <div className="flex items-center gap-3 font-semibold">
                  {mp.battingText && (
                    <span style={{ color: 'var(--accent)' }}>Bat: {mp.battingText}</span>
                  )}
                  {mp.bowlingText && (
                    <span style={{ color: 'var(--primary)' }}>Bowl: {mp.bowlingText}</span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setBannerTarget({
                        fixture: mp.fixture,
                        match: mp.match,
                        kind: mp.defaultKind,
                      })
                    }
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                    <span>Banner</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {bannerTarget && (
        <AutoBannerModal
          tournamentName={snapshot.settings.tournament_name || 'MPL SEASON 4 – KODLIPETE'}
          fixture={bannerTarget.fixture}
          match={bannerTarget.match}
          innings={snapshot.innings.filter((i) => i.match_id === bannerTarget.match.id)}
          balls={snapshot.balls}
          teams={snapshot.teams}
          players={snapshot.players}
          initialKind={bannerTarget.kind}
          initialPlayerId={player.id}
          onClose={() => setBannerTarget(null)}
        />
      )}
    </div>
  )
}
