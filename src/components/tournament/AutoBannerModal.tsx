import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  MessageCircle,
  RefreshCw,
  Share2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { BANNER_SIZES, type BannerSizeKey } from '../../lib/bannerConfig'
import {
  type BannerKind,
  type GeneratedBanner,
  generateTournamentBanner,
} from '../../lib/bannerGenerator'
import { computeInningsSummary } from '../../lib/cricketEngine'
import type {
  TournamentBall,
  TournamentFixture,
  TournamentInnings,
  TournamentMatch,
  TournamentPlayer,
  TournamentTeam,
} from '../../types/tournament'
import { SkeletonCard } from '../ui/DesignSystem'

interface AutoBannerModalProps {
  tournamentName: string
  fixture: TournamentFixture
  match: TournamentMatch
  innings: TournamentInnings[]
  balls: TournamentBall[]
  teams: TournamentTeam[]
  players: TournamentPlayer[]
  initialKind?: BannerKind
  initialPlayerId?: string | null
  onClose: () => void
}

export function AutoBannerModal({
  tournamentName,
  fixture,
  match,
  innings,
  balls,
  teams,
  players,
  initialKind = 'result',
  initialPlayerId = null,
  onClose,
}: AutoBannerModalProps) {
  const [kind, setKind] = useState<BannerKind>(initialKind)
  const [size, setSize] = useState<BannerSizeKey>('post')
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(initialPlayerId ?? '')
  const [retryNonce, setRetryNonce] = useState(0)
  const [resultState, setResultState] = useState<{
    reqKey: string
    banner: GeneratedBanner | null
    error: string | null
  }>({ reqKey: '', banner: null, error: null })
  const [shareNote, setShareNote] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // Compute batters and bowlers who participated in this match for dropdown picker
  const { batterOptions, bowlerOptions } = useMemo(() => {
    const matchInns = innings
      .filter((i) => i.match_id === match.id && !i.is_super_over)
      .sort((a, b) => a.innings_no - b.innings_no)
    const batters: { id: string; label: string }[] = []
    const bowlers: { id: string; label: string }[] = []

    for (const inn of matchInns) {
      const sum = computeInningsSummary(
        inn,
        balls.filter((b) => b.innings_id === inn.id),
        players,
        match
      )
      for (const b of sum.batting) {
        if (!batters.some((x) => x.id === b.playerId)) {
          batters.push({
            id: b.playerId,
            label: `${b.name} — ${b.runs}${b.isOut ? '' : '*'} (${b.balls}b)`,
          })
        }
      }
      for (const bw of sum.bowling) {
        if (!bowlers.some((x) => x.id === bw.playerId)) {
          bowlers.push({
            id: bw.playerId,
            label: `${bw.name} — ${bw.wickets}/${bw.runsConceded} (${bw.oversDisplay} ov)`,
          })
        }
      }
    }
    return { batterOptions: batters, bowlerOptions: bowlers }
  }, [innings, balls, players, match])

  const effectivePlayerId = useMemo(() => {
    if (kind === 'batting') {
      if (selectedPlayerId && batterOptions.some((b) => b.id === selectedPlayerId)) {
        return selectedPlayerId
      }
      return batterOptions[0]?.id ?? null
    }
    if (kind === 'bowling') {
      if (selectedPlayerId && bowlerOptions.some((b) => b.id === selectedPlayerId)) {
        return selectedPlayerId
      }
      return bowlerOptions[0]?.id ?? null
    }
    return selectedPlayerId || match.player_of_match_id || null
  }, [kind, selectedPlayerId, batterOptions, bowlerOptions, match.player_of_match_id])

  const reqKey = `${fixture.id}|${kind}|${size}|${effectivePlayerId ?? 'auto'}|${balls.length}|${match.updated_at}|${retryNonce}`

  useEffect(() => {
    let active = true
    generateTournamentBanner({
      kind,
      size,
      tournamentName,
      fixture,
      match,
      innings,
      balls,
      teams,
      players,
      selectedPlayerId: effectivePlayerId,
    })
      .then((res) => {
        if (!active) return
        setResultState({ reqKey, banner: res, error: null })
      })
      .catch((err) => {
        if (!active) return
        setResultState({
          reqKey,
          banner: null,
          error: err instanceof Error ? err.message : 'Unable to generate banner preview.',
        })
      })
    return () => {
      active = false
    }
  }, [
    reqKey,
    kind,
    size,
    tournamentName,
    fixture,
    match,
    innings,
    balls,
    teams,
    players,
    effectivePlayerId,
  ])

  const generating = resultState.reqKey !== reqKey
  const banner = resultState.banner
  const error = generating ? null : resultState.error

  const handleRetry = useCallback(() => {
    setRetryNonce((n) => n + 1)
  }, [])

  function triggerDownload(item: GeneratedBanner) {
    const a = document.createElement('a')
    a.href = item.dataUrl
    a.download = item.fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  async function handleShare() {
    if (!banner) return
    setShareNote(null)
    try {
      const file = new File([banner.blob], banner.fileName, { type: 'image/png' })
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: tournamentName,
          text: banner.caption,
        })
        return
      }
    } catch (err) {
      // If user dismissed native share sheet cleanly, stop without triggering download
      if (err instanceof Error && err.name === 'AbortError') return
    }

    // Fallback: download PNG and instruct WhatsApp / Copy Link below
    triggerDownload(banner)
    setShareNote(
      'Image downloaded! Your browser does not support direct file sharing — tap WhatsApp or Copy Link below to share.'
    )
  }

  async function handleCopyLink() {
    if (!banner) return
    await navigator.clipboard.writeText(banner.matchUrl).catch(() => undefined)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const currentOptions =
    kind === 'batting' ? batterOptions : kind === 'bowling' ? bowlerOptions : []

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Auto Banner Generator"
    >
      <div className="w-full sm:max-w-lg max-h-[94dvh] flex flex-col overflow-hidden rounded-t-[20px] sm:rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ImageIcon className="h-5 w-5 shrink-0" style={{ color: 'var(--accent)' }} />
            <div className="min-w-0">
              <h2 className="ds-section-title text-[var(--text)] truncate">Auto Match Banner</h2>
              <p className="text-xs text-[var(--text-muted)] truncate">
                Match #{fixture.match_no} • One-tap poster &amp; WhatsApp share
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close banner generator"
            className="ds-btn ds-btn-secondary min-h-[48px] min-w-[48px] px-0 shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Type Selector (4 pills) */}
          <div className="ds-segmented grid grid-cols-4 gap-1">
            {(
              [
                ['result', 'Result'],
                ['batting', 'Batting'],
                ['bowling', 'Bowling'],
                ['potm', 'POTM'],
              ] as [BannerKind, string][]
            ).map(([k, lbl]) => {
              const active = kind === k
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className="min-h-[44px] rounded-[var(--radius-control)] px-1 text-xs font-bold uppercase whitespace-nowrap transition-colors"
                  style={
                    active
                      ? { backgroundColor: 'var(--primary)', color: 'var(--on-primary)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  {lbl}
                </button>
              )
            })}
          </div>

          {/* Size Toggle (Post 4:5 vs Story 9:16) */}
          <div className="ds-segmented grid grid-cols-2 gap-1">
            {(['post', 'story'] as BannerSizeKey[]).map((sz) => {
              const active = size === sz
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSize(sz)}
                  className="min-h-[44px] rounded-[var(--radius-control)] px-2 text-xs font-semibold transition-colors"
                  style={
                    active
                      ? { backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  {BANNER_SIZES[sz].label} ({BANNER_SIZES[sz].ratioLabel})
                </button>
              )
            })}
          </div>

          {/* Player Dropdown for Batting / Bowling */}
          {currentOptions.length > 0 && (
            <div>
              <label
                htmlFor="bannerPlayerSelect"
                className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1"
              >
                Select {kind === 'batting' ? 'Batter' : 'Bowler'}
              </label>
              <select
                id="bannerPlayerSelect"
                value={effectivePlayerId ?? ''}
                onChange={(e) => setSelectedPlayerId(e.target.value)}
                className="ds-input"
              >
                {currentOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Banner Preview */}
          <div className="ds-card-raised p-3 flex flex-col items-center justify-center min-h-[260px]">
            {generating ? (
              <div className="w-full space-y-2 text-center">
                <SkeletonCard className="h-[280px] w-full max-w-[240px] mx-auto" />
                <p className="ds-small text-[var(--text-muted)]">Rendering poster...</p>
              </div>
            ) : error ? (
              <div className="text-center space-y-3 py-6 px-3">
                <AlertCircle className="h-8 w-8 mx-auto" style={{ color: 'var(--live)' }} />
                <p className="ds-small font-medium" style={{ color: 'var(--live)' }}>
                  {error}
                </p>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="ds-btn ds-btn-secondary"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Retry</span>
                </button>
              </div>
            ) : banner ? (
              <img
                src={banner.dataUrl}
                alt={`${kind} banner preview`}
                className="max-h-[340px] w-auto max-w-full rounded-xl border border-[var(--border)] object-contain"
              />
            ) : null}
          </div>

          {shareNote && (
            <p
              className="rounded-[var(--radius-control)] border px-3 py-2 ds-small"
              style={{
                borderColor: 'var(--primary)',
                backgroundColor: 'var(--primary-soft)',
                color: 'var(--text)',
              }}
            >
              {shareNote}
            </p>
          )}

          {/* Primary Share & Download Actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={generating || !banner}
              onClick={handleShare}
              className="ds-btn ds-btn-primary w-full uppercase"
            >
              <Share2 className="h-4 w-4" />
              <span>Share</span>
            </button>

            <button
              type="button"
              disabled={generating || !banner}
              onClick={() => banner && triggerDownload(banner)}
              className="ds-btn ds-btn-secondary w-full uppercase"
            >
              <Download className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              <span>Download</span>
            </button>
          </div>

          {/* Fallback Actions: WhatsApp Caption Link & Copy Match Link */}
          {banner && (
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(banner.caption)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ds-btn ds-btn-secondary w-full ds-small"
              >
                <MessageCircle className="h-4 w-4" style={{ color: 'var(--primary)' }} />
                <span>WhatsApp</span>
              </a>

              <button
                type="button"
                onClick={handleCopyLink}
                className="ds-btn ds-btn-secondary w-full ds-small"
              >
                {copied ? (
                  <Check className="h-4 w-4" style={{ color: 'var(--primary)' }} />
                ) : (
                  <Copy className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                )}
                <span>{copied ? 'Link Copied' : 'Copy Match Link'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
