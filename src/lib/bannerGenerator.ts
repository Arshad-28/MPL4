import { BANNER_SIZES, BANNER_THEME_CONFIG, type BannerSizeKey, getPublicSiteHost } from './bannerConfig'
import { computeInningsSummary } from './cricketEngine'
import { getContrastTextColor, getTeamAccentColor } from './themeColors'

type InningsSummaryData = ReturnType<typeof computeInningsSummary>
type BattingScoreRow = InningsSummaryData['batting'][number]
type BowlingScoreRow = InningsSummaryData['bowling'][number]
import type {
  TournamentBall,
  TournamentFixture,
  TournamentInnings,
  TournamentMatch,
  TournamentPlayer,
  TournamentTeam,
} from '../types/tournament'

export type BannerKind = 'result' | 'batting' | 'bowling' | 'potm'

export interface BannerInput {
  kind: BannerKind
  size: BannerSizeKey
  tournamentName: string
  fixture: TournamentFixture
  match: TournamentMatch
  innings: TournamentInnings[]
  balls: TournamentBall[]
  teams: TournamentTeam[]
  players: TournamentPlayer[]
  selectedPlayerId?: string | null
}

export interface GeneratedBanner {
  cacheKey: string
  blob: Blob
  dataUrl: string
  fileName: string
  caption: string
  matchUrl: string
  width: number
  height: number
}

const bannerCache = new Map<string, GeneratedBanner>()

export function clearBannerCache() {
  for (const item of bannerCache.values()) {
    URL.revokeObjectURL(item.dataUrl)
  }
  bannerCache.clear()
}

function buildCacheKey(input: BannerInput, sig: string): string {
  return [
    input.fixture.id,
    input.kind,
    input.size,
    input.selectedPlayerId ?? 'auto',
    sig,
  ].join('|')
}

async function waitForBannerFonts() {
  if (typeof document === 'undefined' || !('fonts' in document)) return
  const { display, body } = BANNER_THEME_CONFIG.fonts
  await Promise.allSettled([
    document.fonts.load(`700 80px "${display}"`),
    document.fonts.load(`600 40px "${display}"`),
    document.fonts.load(`700 28px "${body}"`),
    document.fonts.load(`500 24px "${body}"`),
    document.fonts.ready,
  ])
}

async function loadImageSafe(url?: string | null): Promise<CanvasImageSource | null> {
  if (!url) return null
  // 1. Direct CORS-enabled HTMLImageElement
  const imgResult = await new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const timer = window.setTimeout(() => resolve(null), 5000)
    img.onload = () => {
      window.clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      resolve(null)
    }
    img.src = url
  })
  if (imgResult) return imgResult

  // 2. Fallback via fetch(..., { mode: 'cors' }) -> createImageBitmap
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok) return null
    const blob = await res.blob()
    if (typeof createImageBitmap === 'function') {
      return await createImageBitmap(blob)
    }
  } catch {
    return null
  }
  return null
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  weight: number,
  family: string,
  maxPx: number,
  minPx: number,
  maxWidth: number
): number {
  let size = maxPx
  while (size > minPx) {
    ctx.font = `${weight} ${size}px ${family}`
    if (ctx.measureText(text).width <= maxWidth) return size
    size -= 2
  }
  return minPx
}

function drawClippedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign = 'left'
) {
  ctx.textAlign = align
  let out = text
  while (out.length > 3 && ctx.measureText(out).width > maxWidth) {
    out = `${out.slice(0, -4)}...`
  }
  ctx.fillText(out, x, y, maxWidth)
}

function drawMplCrest(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const gold = BANNER_THEME_CONFIG.colors.trophyGold
  const navy = BANNER_THEME_CONFIG.colors.bgDark
  const s = size / 120
  ctx.save()
  ctx.translate(cx - size / 2, cy - size / 2)
  ctx.scale(s, s)

  // Shield path
  ctx.beginPath()
  ctx.moveTo(60, 6)
  ctx.lineTo(106, 22)
  ctx.lineTo(106, 56)
  ctx.bezierCurveTo(106, 84, 86, 104, 60, 114)
  ctx.bezierCurveTo(34, 104, 14, 84, 14, 56)
  ctx.lineTo(14, 22)
  ctx.closePath()
  ctx.fillStyle = navy
  ctx.fill()
  ctx.lineWidth = 4.5
  ctx.strokeStyle = gold
  ctx.stroke()

  // Crossed bats
  ctx.lineCap = 'round'
  ctx.lineWidth = 5
  ctx.strokeStyle = gold
  ctx.beginPath()
  ctx.moveTo(35, 82)
  ctx.lineTo(80, 33)
  ctx.moveTo(85, 82)
  ctx.lineTo(40, 33)
  ctx.stroke()

  // Cricket ball
  ctx.beginPath()
  ctx.arc(60, 54, 14, 0, Math.PI * 2)
  ctx.fillStyle = gold
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = navy
  ctx.stroke()

  ctx.restore()
}

function drawSilhouetteAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  accentColor: string,
  initials: string
) {
  ctx.save()
  drawRoundedRect(ctx, x, y, w, h, 28)
  ctx.clip()

  const grad = ctx.createLinearGradient(x, y, x + w, y + h)
  grad.addColorStop(0, `${accentColor}44`)
  grad.addColorStop(1, BANNER_THEME_CONFIG.colors.panelBg)
  ctx.fillStyle = grad
  ctx.fillRect(x, y, w, h)

  // Subtle radial highlight behind silhouette
  const cx = x + w * 0.5
  const cy = y + h * 0.42
  const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, w * 0.55)
  glow.addColorStop(0, `${accentColor}66`)
  glow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = glow
  ctx.fillRect(x, y, w, h)

  // Head & shoulders clean sports silhouette
  ctx.fillStyle = `${BANNER_THEME_CONFIG.colors.textPrimary}22`
  ctx.beginPath()
  ctx.arc(cx, y + h * 0.36, w * 0.19, 0, Math.PI * 2)
  ctx.fill()

  ctx.beginPath()
  ctx.ellipse(cx, y + h * 0.85, w * 0.36, h * 0.34, 0, Math.PI, Math.PI * 2)
  ctx.fill()

  // Crisp centered monogram crest on chest
  ctx.font = `700 84px ${BANNER_THEME_CONFIG.fonts.displayFallback}`
  ctx.fillStyle = `${BANNER_THEME_CONFIG.colors.textPrimary}CC`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(initials, cx, y + h * 0.36)
  ctx.restore()
}

function drawCoveredPhoto(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  x: number,
  y: number,
  w: number,
  h: number,
  accentColor: string
) {
  const srcW =
    img instanceof HTMLImageElement
      ? img.naturalWidth
      : typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap
        ? img.width
        : 0
  const srcH =
    img instanceof HTMLImageElement
      ? img.naturalHeight
      : typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap
        ? img.height
        : 0

  if (!srcW || !srcH) return

  ctx.save()
  drawRoundedRect(ctx, x, y, w, h, 28)
  ctx.clip()

  const scale = Math.max(w / srcW, h / srcH)
  const drawW = srcW * scale
  const drawH = srcH * scale
  const drawX = x + (w - drawW) / 2
  const drawY = y + (h - drawH) * 0.25 // Preserve head framing cleanly

  ctx.drawImage(img, drawX, drawY, drawW, drawH)

  // Bottom + left gradient fade into team accent / dark backdrop
  const fadeBottom = ctx.createLinearGradient(0, y + h * 0.52, 0, y + h)
  fadeBottom.addColorStop(0, 'rgba(11,18,32,0)')
  fadeBottom.addColorStop(0.6, `${accentColor}AA`)
  fadeBottom.addColorStop(1, BANNER_THEME_CONFIG.colors.bgDark)
  ctx.fillStyle = fadeBottom
  ctx.fillRect(x, y, w, h)

  const fadeLeft = ctx.createLinearGradient(x, 0, x + w * 0.34, 0)
  fadeLeft.addColorStop(0, `${BANNER_THEME_CONFIG.colors.bgDark}DD`)
  fadeLeft.addColorStop(1, 'rgba(11,18,32,0)')
  ctx.fillStyle = fadeLeft
  ctx.fillRect(x, y, w, h)

  ctx.restore()
}

function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  bgColor: string,
  fgColor: string,
  fontSize = 24,
  padX = 24,
  height = 46
): number {
  ctx.font = `700 ${fontSize}px ${BANNER_THEME_CONFIG.fonts.displayFallback}`
  const textW = ctx.measureText(text).width
  const pillW = Math.ceil(textW + padX * 2)
  drawRoundedRect(ctx, x, y, pillW, height, height / 2)
  ctx.fillStyle = bgColor
  ctx.fill()

  ctx.fillStyle = fgColor
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + pillW / 2, y + height / 2 + 1)
  return pillW
}

function getPlayerInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export async function generateTournamentBanner(input: BannerInput): Promise<GeneratedBanner> {
  const { width, height } = BANNER_SIZES[input.size]
  const cfg = BANNER_THEME_CONFIG
  const teamMap = new Map(input.teams.map((t) => [t.id, t]))
  const playerMap = new Map(input.players.map((p) => [p.id, p]))

  const teamA = teamMap.get(input.fixture.team_a_id)
  const teamB = teamMap.get(input.fixture.team_b_id)

  const matchInnings = input.innings
    .filter((i) => i.match_id === input.match.id && !i.is_super_over)
    .sort((a, b) => a.innings_no - b.innings_no)

  const summaries = matchInnings.map((inn) => {
    const innBalls = input.balls.filter((b) => b.innings_id === inn.id)
    return {
      inn,
      summary: computeInningsSummary(inn, innBalls, input.players, input.match),
    }
  })

  const totalBallsSig = summaries.reduce((acc, s) => acc + s.summary.totalRuns + s.summary.wickets + s.summary.legalBalls, 0)
  const cacheSig = `${input.match.updated_at}_${input.match.result_summary}_${totalBallsSig}_${input.balls.length}`
  const cacheKey = buildCacheKey(input, cacheSig)
  const existing = bannerCache.get(cacheKey)
  if (existing) return existing

  // Flatten batting and bowling performances across innings for lookup
  const allBatting: (BattingScoreRow & { battingTeamId: string; bowlingTeamId: string })[] = []
  const allBowling: (BowlingScoreRow & { battingTeamId: string; bowlingTeamId: string })[] = []

  for (const s of summaries) {
    for (const b of s.summary.batting) {
      allBatting.push({
        ...b,
        battingTeamId: s.inn.batting_team_id,
        bowlingTeamId: s.inn.bowling_team_id,
      })
    }
    for (const bw of s.summary.bowling) {
      allBowling.push({
        ...bw,
        battingTeamId: s.inn.batting_team_id,
        bowlingTeamId: s.inn.bowling_team_id,
      })
    }
  }

  // Pick spotlight player & metrics per kind
  const potmId =
    input.match.player_of_match_id ??
    [...allBatting].sort((a, b) => b.runs - a.runs)[0]?.playerId ??
    [...allBowling].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0]?.playerId ??
    null

  let spotlightPlayerId = input.selectedPlayerId ?? potmId
  if (input.kind === 'batting' && !spotlightPlayerId) {
    spotlightPlayerId = [...allBatting].sort((a, b) => b.runs - a.runs)[0]?.playerId ?? null
  } else if (input.kind === 'bowling' && !spotlightPlayerId) {
    spotlightPlayerId =
      [...allBowling].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0]
        ?.playerId ?? null
  } else if (input.kind === 'result') {
    spotlightPlayerId = potmId
  }

  const spotlightPlayer = spotlightPlayerId ? playerMap.get(spotlightPlayerId) ?? null : null
  const batRow =
    spotlightPlayerId
      ? allBatting.find((b) => b.playerId === spotlightPlayerId) ?? null
      : null
  const bowlRow =
    spotlightPlayerId
      ? allBowling.find((bw) => bw.playerId === spotlightPlayerId) ?? null
      : null

  // Winning / spotlight team accent color
  const winnerTeam = input.match.winner_team_id
    ? teamMap.get(input.match.winner_team_id) ?? null
    : null
  const spotlightTeam =
    (spotlightPlayer ? teamMap.get(spotlightPlayer.team_id) : null) ??
    winnerTeam ??
    teamA ??
    null
  const accentColor = getTeamAccentColor(
    (input.kind === 'result' ? winnerTeam?.color : spotlightTeam?.color) ?? spotlightTeam?.color,
    (input.kind === 'result' ? winnerTeam?.slot_number : spotlightTeam?.slot_number) ?? 1
  )

  await waitForBannerFonts()
  const playerPhoto = await loadImageSafe(spotlightPlayer?.photo_url)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Unable to initialize canvas graphics context.')

  // -------------------------------------------------------------------------
  // 1. Background + Geometric Sports Texture & Winning Team Glow
  // -------------------------------------------------------------------------
  const bgGrad = ctx.createLinearGradient(0, 0, width, height)
  bgGrad.addColorStop(0, cfg.colors.bgDark)
  bgGrad.addColorStop(0.55, '#0F182D')
  bgGrad.addColorStop(1, cfg.colors.bgDark)
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  const teamGlow = ctx.createRadialGradient(width * 0.78, height * 0.42, 40, width * 0.78, height * 0.42, width * 0.85)
  teamGlow.addColorStop(0, `${accentColor}4D`)
  teamGlow.addColorStop(0.55, `${accentColor}1A`)
  teamGlow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = teamGlow
  ctx.fillRect(0, 0, width, height)

  // Subtle geometric diagonal stripes
  ctx.save()
  ctx.strokeStyle = `${accentColor}22`
  ctx.lineWidth = 2
  for (let i = -height; i < width + height; i += 96) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i - height * 0.45, height)
    ctx.stroke()
  }
  ctx.restore()

  // Top & Bottom Accent Stripes
  ctx.fillStyle = accentColor
  ctx.fillRect(0, 0, width, 10)
  ctx.fillStyle = cfg.colors.trophyGold
  ctx.fillRect(0, height - 10, width, 10)

  const pad = cfg.layout.outerPadding

  // -------------------------------------------------------------------------
  // 2. Top Line: Crest + TEAM A VS TEAM B + Match Tag
  // -------------------------------------------------------------------------
  drawMplCrest(ctx, pad + 34, pad + 42, 68)

  const teamATitle = (teamA?.name ?? 'TEAM A').toUpperCase()
  const teamBTitle = (teamB?.name ?? 'TEAM B').toUpperCase()
  const matchupText = `${teamATitle} VS ${teamBTitle}`

  const headerTextX = pad + 88
  const headerMaxW = width - headerTextX - pad
  const matchupPx = fitFontSize(ctx, matchupText, 700, cfg.fonts.displayFallback, 44, 24, headerMaxW)

  ctx.textBaseline = 'top'
  ctx.font = `700 ${matchupPx}px ${cfg.fonts.displayFallback}`
  ctx.fillStyle = cfg.colors.textPrimary
  drawClippedText(ctx, matchupText, headerTextX, pad + 12, headerMaxW, 'left')

  ctx.font = `600 21px ${cfg.fonts.bodyFallback}`
  ctx.fillStyle = cfg.colors.trophyGold
  const matchTag = `MATCH #${input.fixture.match_no} • ${input.fixture.stage.replace('_', ' ').toUpperCase()}`
  drawClippedText(ctx, matchTag, headerTextX, pad + 18 + matchupPx, headerMaxW, 'left')

  // Content area bounds
  const contentTop = pad + (input.size === 'story' ? 160 : 126)
  const contentBottom = height - pad - 110
  const contentH = contentBottom - contentTop

  // Portrait 4:5 vs Tall 9:16 layout proportions
  const leftW = Math.round((width - pad * 2 - cfg.layout.panelGap) * cfg.layout.leftPanelWidthRatio)
  const rightX = pad + leftW + cfg.layout.panelGap
  const rightW = width - pad - rightX

  // Right side height keeps clean framing on both 4:5 and 9:16
  const photoTop = contentTop
  const photoH = input.size === 'story' ? Math.round(contentH * 0.56) : contentH
  const leftH = input.size === 'story' ? Math.round(contentH * 0.56) : contentH

  // -------------------------------------------------------------------------
  // 3. Right Side: Player Photo / Clean Silhouette with Team Gradient Fade
  // -------------------------------------------------------------------------
  if (playerPhoto) {
    drawCoveredPhoto(ctx, playerPhoto, rightX, photoTop, rightW, photoH, accentColor)
  } else {
    const initials = getPlayerInitials(spotlightPlayer?.name ?? teamA?.short_code ?? 'MPL')
    drawSilhouetteAvatar(ctx, rightX, photoTop, rightW, photoH, accentColor, initials)
  }

  // Player nameplate overlay at bottom-right of photo container
  if (spotlightPlayer) {
    ctx.save()
    drawRoundedRect(ctx, rightX, photoTop, rightW, photoH, 28)
    ctx.clip()

    const plateY = photoTop + photoH - 122
    const nameFont = fitFontSize(
      ctx,
      spotlightPlayer.name.toUpperCase(),
      700,
      cfg.fonts.displayFallback,
      44,
      26,
      rightW - 36
    )
    ctx.font = `700 ${nameFont}px ${cfg.fonts.displayFallback}`
    ctx.fillStyle = cfg.colors.textPrimary
    ctx.textBaseline = 'top'
    drawClippedText(
      ctx,
      spotlightPlayer.name.toUpperCase(),
      rightX + 20,
      plateY + 20,
      rightW - 40,
      'left'
    )

    const teamLabel = spotlightTeam?.name ?? spotlightPlayer.role
    ctx.font = `600 22px ${cfg.fonts.bodyFallback}`
    ctx.fillStyle = cfg.colors.trophyGold
    drawClippedText(
      ctx,
      `${teamLabel} • ${spotlightPlayer.role}`.toUpperCase(),
      rightX + 20,
      plateY + 26 + nameFont,
      rightW - 40,
      'left'
    )
    ctx.restore()
  }

  // Border around photo card
  ctx.save()
  drawRoundedRect(ctx, rightX, photoTop, rightW, photoH, 28)
  ctx.strokeStyle = `${accentColor}88`
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.restore()

  // -------------------------------------------------------------------------
  // 4. Left Rounded Dark Panel (Main Score / Stats Content)
  // -------------------------------------------------------------------------
  drawRoundedRect(ctx, pad, contentTop, leftW, leftH, cfg.layout.cardRadius)
  ctx.fillStyle = cfg.colors.panelBg
  ctx.fill()
  ctx.strokeStyle = cfg.colors.panelBorder
  ctx.lineWidth = 2
  ctx.stroke()

  const innerX = pad + 34
  const innerW = leftW - 68

  if (input.kind === 'result') {
    const isLive = input.match.status !== 'completed'
    const pillBg = isLive ? cfg.colors.liveRed : cfg.colors.trophyGold
    const pillFg = isLive ? '#FFFFFF' : cfg.colors.onGold
    const badgeLabel = isLive ? 'LIVE MATCH' : 'RESULT'

    // Innings 1 Block
    const s1 = summaries[0]
    const t1 = s1 ? teamMap.get(s1.inn.batting_team_id) : teamA
    const t1Color = getTeamAccentColor(t1?.color, t1?.slot_number ?? 1)
    const s2 = summaries[1]
    const t2 = s2 ? teamMap.get(s2.inn.batting_team_id) : teamB
    const t2Color = getTeamAccentColor(t2?.color, t2?.slot_number ?? 2)

    let cursorY = contentTop + 38

    // Helper for score block
    const drawTeamScoreBlock = (
      teamObj: TournamentTeam | undefined,
      tColor: string,
      sumData: (typeof summaries)[number] | undefined,
      yPos: number
    ) => {
      // Team pill chip
      drawPill(
        ctx,
        teamObj?.short_code ?? 'TM',
        innerX,
        yPos,
        tColor,
        getContrastTextColor(tColor),
        22,
        16,
        36
      )
      const tNameFont = fitFontSize(
        ctx,
        (teamObj?.name ?? 'TEAM').toUpperCase(),
        700,
        cfg.fonts.displayFallback,
        32,
        20,
        innerW - 96
      )
      ctx.font = `700 ${tNameFont}px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = cfg.colors.textPrimary
      ctx.textBaseline = 'middle'
      drawClippedText(
        ctx,
        (teamObj?.name ?? 'TEAM').toUpperCase(),
        innerX + 86,
        yPos + 18,
        innerW - 88,
        'left'
      )

      const runsText = sumData ? `${sumData.summary.totalRuns}` : '—'
      const wktsText = sumData ? `/${sumData.summary.wickets}` : ''
      const ovText = sumData ? `${sumData.summary.oversDisplay} OVERS` : 'YET TO BAT'

      ctx.textBaseline = 'alphabetic'
      ctx.font = `700 112px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = cfg.colors.textPrimary
      ctx.textAlign = 'left'
      ctx.fillText(runsText, innerX, yPos + 140)
      const runsW = ctx.measureText(runsText).width

      if (wktsText) {
        ctx.font = `700 58px ${cfg.fonts.displayFallback}`
        ctx.fillStyle = cfg.colors.textMuted
        ctx.fillText(wktsText, innerX + runsW + 4, yPos + 132)
      }

      ctx.textBaseline = 'top'
      ctx.font = `600 22px ${cfg.fonts.bodyFallback}`
      ctx.fillStyle = cfg.colors.textMuted
      ctx.fillText(ovText, innerX, yPos + 150)
    }

    drawTeamScoreBlock(t1, t1Color, s1, cursorY)
    cursorY += 206

    // Middle Divider + RESULT / LIVE Pill
    ctx.strokeStyle = cfg.colors.panelBorder
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(innerX, cursorY + 23)
    ctx.lineTo(innerX + innerW, cursorY + 23)
    ctx.stroke()

    ctx.font = `700 26px ${cfg.fonts.displayFallback}`
    const pTextW = ctx.measureText(badgeLabel).width + 44
    drawPill(ctx, badgeLabel, innerX + (innerW - pTextW) / 2, cursorY, pillBg, pillFg, 26, 22, 46)
    cursorY += 74

    drawTeamScoreBlock(t2, t2Color, s2, cursorY)

    // Summary Result Strip at bottom of left panel
    const resultText = (
      input.match.result_summary ||
      (isLive ? 'MATCH IN PROGRESS' : 'MATCH COMPLETED')
    ).toUpperCase()
    const summaryY = contentTop + leftH - 122
    drawRoundedRect(ctx, innerX, summaryY, innerW, 92, 20)
    ctx.fillStyle = isLive ? `${cfg.colors.liveRed}26` : `${cfg.colors.primaryGreen}24`
    ctx.fill()
    ctx.strokeStyle = isLive ? cfg.colors.liveRed : cfg.colors.primaryGreen
    ctx.lineWidth = 2
    ctx.stroke()

    const resPx = fitFontSize(ctx, resultText, 700, cfg.fonts.displayFallback, 34, 20, innerW - 28)
    ctx.font = `700 ${resPx}px ${cfg.fonts.displayFallback}`
    ctx.fillStyle = isLive ? '#FFFFFF' : cfg.colors.primaryGreen
    ctx.textBaseline = 'middle'
    drawClippedText(ctx, resultText, innerX + innerW / 2, summaryY + 46, innerW - 28, 'center')
  } else if (input.kind === 'batting') {
    let cursorY = contentTop + 36
    const b = batRow
    const oppId = b ? b.bowlingTeamId : teamB?.id
    const oppTeam = oppId ? teamMap.get(oppId) : teamB

    drawPill(
      ctx,
      'BATTING PERFORMANCE',
      innerX,
      cursorY,
      cfg.colors.fourBlue,
      '#FFFFFF',
      22,
      20,
      40
    )
    cursorY += 56

    if (b && b.runs >= 100) {
      drawPill(ctx, 'CENTURY 100+', innerX, cursorY, cfg.colors.trophyGold, cfg.colors.onGold, 22, 18, 38)
      cursorY += 52
    } else if (b && b.runs >= 50) {
      drawPill(ctx, 'FIFTY 50+', innerX, cursorY, cfg.colors.trophyGold, cfg.colors.onGold, 22, 18, 38)
      cursorY += 52
    }

    // Hero Runs Figure
    const runsVal = b ? `${b.runs}` : '0'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `700 164px ${cfg.fonts.displayFallback}`
    ctx.fillStyle = cfg.colors.textPrimary
    ctx.textAlign = 'left'
    ctx.fillText(runsVal, innerX, cursorY + 150)
    const rWidth = ctx.measureText(runsVal).width

    if (b && !b.isOut) {
      ctx.font = `700 84px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = cfg.colors.trophyGold
      ctx.fillText('*', innerX + rWidth + 6, cursorY + 115)
      drawPill(
        ctx,
        'NOT OUT',
        innerX,
        cursorY + 168,
        cfg.colors.primaryGreen,
        cfg.colors.onPrimary,
        22,
        18,
        36
      )
      cursorY += 222
    } else {
      ctx.font = `600 22px ${cfg.fonts.bodyFallback}`
      ctx.fillStyle = cfg.colors.textMuted
      ctx.textBaseline = 'top'
      drawClippedText(ctx, b?.dismissalText ?? 'Batted', innerX, cursorY + 166, innerW, 'left')
      cursorY += 208
    }

    ctx.textBaseline = 'top'
    ctx.font = `600 21px ${cfg.fonts.bodyFallback}`
    ctx.fillStyle = cfg.colors.textMuted
    drawClippedText(
      ctx,
      `VS ${(oppTeam?.name ?? 'OPPONENT').toUpperCase()}`,
      innerX,
      cursorY,
      innerW,
      'left'
    )
    cursorY += 42

    // 2x2 Batting Stat Grid
    const statCells = [
      ['BALLS', b ? `${b.balls}` : '0'],
      ['FOURS (4s)', b ? `${b.fours}` : '0'],
      ['SIXES (6s)', b ? `${b.sixes}` : '0'],
      ['STRIKE RATE', b ? b.strikeRate.toFixed(1) : '0.0'],
    ]
    const cellW = (innerW - 16) / 2
    const cellH = 98
    statCells.forEach(([lbl, val], idx) => {
      const col = idx % 2
      const row = Math.floor(idx / 2)
      const cx = innerX + col * (cellW + 16)
      const cy = cursorY + row * (cellH + 14)
      drawRoundedRect(ctx, cx, cy, cellW, cellH, 18)
      ctx.fillStyle = cfg.colors.panelRaised
      ctx.fill()
      ctx.strokeStyle = cfg.colors.panelBorder
      ctx.lineWidth = 1.5
      ctx.stroke()

      ctx.textBaseline = 'top'
      ctx.font = `600 17px ${cfg.fonts.bodyFallback}`
      ctx.fillStyle = cfg.colors.textMuted
      ctx.textAlign = 'left'
      ctx.fillText(lbl, cx + 16, cy + 14)

      ctx.font = `700 44px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = idx === 3 ? cfg.colors.trophyGold : cfg.colors.textPrimary
      ctx.fillText(val, cx + 16, cy + 40)
    })
  } else if (input.kind === 'bowling') {
    let cursorY = contentTop + 36
    const bw = bowlRow
    const oppId = bw ? bw.battingTeamId : teamA?.id
    const oppTeam = oppId ? teamMap.get(oppId) : teamA

    drawPill(
      ctx,
      'BOWLING SPELL',
      innerX,
      cursorY,
      cfg.colors.sixPurple,
      '#FFFFFF',
      22,
      20,
      40
    )
    cursorY += 56

    if (bw && bw.wickets >= 5) {
      drawPill(
        ctx,
        '5-WICKET HAUL',
        innerX,
        cursorY,
        cfg.colors.trophyGold,
        cfg.colors.onGold,
        22,
        18,
        38
      )
      cursorY += 52
    }

    const figures = bw ? `${bw.wickets}/${bw.runsConceded}` : '0/0'
    ctx.textBaseline = 'alphabetic'
    ctx.font = `700 156px ${cfg.fonts.displayFallback}`
    ctx.fillStyle = cfg.colors.textPrimary
    ctx.textAlign = 'left'
    ctx.fillText(figures, innerX, cursorY + 148)
    cursorY += 172

    ctx.textBaseline = 'top'
    ctx.font = `600 22px ${cfg.fonts.bodyFallback}`
    ctx.fillStyle = cfg.colors.trophyGold
    drawClippedText(
      ctx,
      `VS ${(oppTeam?.name ?? 'OPPONENT').toUpperCase()}`,
      innerX,
      cursorY,
      innerW,
      'left'
    )
    cursorY += 46

    const statCells = [
      ['OVERS', bw ? bw.oversDisplay : '0.0'],
      ['MAIDENS', bw ? `${bw.maidens}` : '0'],
      ['RUNS', bw ? `${bw.runsConceded}` : '0'],
      ['ECONOMY', bw ? bw.economy.toFixed(2) : '0.00'],
    ]
    const cellW = (innerW - 16) / 2
    const cellH = 98
    statCells.forEach(([lbl, val], idx) => {
      const col = idx % 2
      const row = Math.floor(idx / 2)
      const cx = innerX + col * (cellW + 16)
      const cy = cursorY + row * (cellH + 14)
      drawRoundedRect(ctx, cx, cy, cellW, cellH, 18)
      ctx.fillStyle = cfg.colors.panelRaised
      ctx.fill()
      ctx.strokeStyle = cfg.colors.panelBorder
      ctx.lineWidth = 1.5
      ctx.stroke()

      ctx.textBaseline = 'top'
      ctx.font = `600 17px ${cfg.fonts.bodyFallback}`
      ctx.fillStyle = cfg.colors.textMuted
      ctx.textAlign = 'left'
      ctx.fillText(lbl, cx + 16, cy + 14)

      ctx.font = `700 44px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = idx === 3 ? cfg.colors.primaryGreen : cfg.colors.textPrimary
      ctx.fillText(val, cx + 16, cy + 40)
    })
  } else {
    // Player of the Match Banner
    let cursorY = contentTop + 36
    drawPill(
      ctx,
      'PLAYER OF THE MATCH',
      innerX,
      cursorY,
      cfg.colors.trophyGold,
      cfg.colors.onGold,
      24,
      22,
      44
    )
    cursorY += 72

    const pName = (spotlightPlayer?.name ?? 'STAR PERFORMER').toUpperCase()
    const pFont = fitFontSize(ctx, pName, 700, cfg.fonts.displayFallback, 64, 34, innerW)
    ctx.font = `700 ${pFont}px ${cfg.fonts.displayFallback}`
    ctx.fillStyle = cfg.colors.textPrimary
    ctx.textBaseline = 'top'
    drawClippedText(ctx, pName, innerX, cursorY, innerW, 'left')
    cursorY += pFont + 10

    ctx.font = `600 22px ${cfg.fonts.bodyFallback}`
    ctx.fillStyle = cfg.colors.primaryGreen
    drawClippedText(
      ctx,
      (input.match.result_summary || 'MATCH STANDOUT').toUpperCase(),
      innerX,
      cursorY,
      innerW,
      'left'
    )
    cursorY += 56

    // Key Batting Card if batted
    if (batRow) {
      drawRoundedRect(ctx, innerX, cursorY, innerW, 138, 22)
      ctx.fillStyle = cfg.colors.panelRaised
      ctx.fill()
      ctx.strokeStyle = cfg.colors.fourBlue
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.font = `700 20px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = cfg.colors.fourBlue
      ctx.fillText('BATTING', innerX + 22, cursorY + 18)

      ctx.font = `700 66px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = cfg.colors.textPrimary
      ctx.fillText(`${batRow.runs}${batRow.isOut ? '' : '*'} (${batRow.balls})`, innerX + 22, cursorY + 48)

      ctx.font = `600 20px ${cfg.fonts.bodyFallback}`
      ctx.fillStyle = cfg.colors.textMuted
      ctx.fillText(
        `${batRow.fours}×4  •  ${batRow.sixes}×6  •  SR ${batRow.strikeRate.toFixed(1)}`,
        innerX + 22,
        cursorY + 112
      )
      cursorY += 156
    }

    // Key Bowling Card if bowled
    if (bowlRow) {
      drawRoundedRect(ctx, innerX, cursorY, innerW, 138, 22)
      ctx.fillStyle = cfg.colors.panelRaised
      ctx.fill()
      ctx.strokeStyle = cfg.colors.sixPurple
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.font = `700 20px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = cfg.colors.sixPurple
      ctx.fillText('BOWLING', innerX + 22, cursorY + 18)

      ctx.font = `700 66px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = cfg.colors.textPrimary
      ctx.fillText(
        `${bowlRow.wickets}/${bowlRow.runsConceded} (${bowlRow.oversDisplay} OV)`,
        innerX + 22,
        cursorY + 48
      )

      ctx.font = `600 20px ${cfg.fonts.bodyFallback}`
      ctx.fillStyle = cfg.colors.textMuted
      ctx.fillText(
        `${bowlRow.maidens} Maidens  •  Econ ${bowlRow.economy.toFixed(2)}`,
        innerX + 22,
        cursorY + 112
      )
    }
  }

  // Story format bottom match banner card fills extra vertical breathing room cleanly
  if (input.size === 'story') {
    const storyExtraY = contentTop + leftH + 34
    const storyExtraH = contentBottom - storyExtraY
    drawRoundedRect(ctx, pad, storyExtraY, width - pad * 2, storyExtraH, 28)
    ctx.fillStyle = cfg.colors.panelBg
    ctx.fill()
    ctx.strokeStyle = cfg.colors.panelBorder
    ctx.lineWidth = 2
    ctx.stroke()

    ctx.textBaseline = 'top'
    ctx.font = `700 28px ${cfg.fonts.displayFallback}`
    ctx.fillStyle = cfg.colors.trophyGold
    ctx.textAlign = 'left'
    ctx.fillText('OFFICIAL MATCH SUMMARY', pad + 34, storyExtraY + 34)

    const summaryLine =
      input.match.result_summary ||
      `${teamATitle} vs ${teamBTitle} • Match #${input.fixture.match_no}`
    const sFont = fitFontSize(ctx, summaryLine.toUpperCase(), 700, cfg.fonts.displayFallback, 52, 28, width - pad * 2 - 68)
    ctx.font = `700 ${sFont}px ${cfg.fonts.displayFallback}`
    ctx.fillStyle = cfg.colors.textPrimary
    drawClippedText(ctx, summaryLine.toUpperCase(), pad + 34, storyExtraY + 80, width - pad * 2 - 68, 'left')

    // Team vs Team score strip inside Story summary box
    const stripY = storyExtraY + 158
    const boxW = (width - pad * 2 - 92) / 2
    summaries.slice(0, 2).forEach((s, idx) => {
      const tm = teamMap.get(s.inn.batting_team_id)
      const tCol = getTeamAccentColor(tm?.color, tm?.slot_number ?? idx + 1)
      const bx = pad + 34 + idx * (boxW + 24)
      drawRoundedRect(ctx, bx, stripY, boxW, 130, 22)
      ctx.fillStyle = cfg.colors.panelRaised
      ctx.fill()
      ctx.strokeStyle = tCol
      ctx.lineWidth = 2
      ctx.stroke()

      ctx.font = `700 24px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = cfg.colors.trophyGold
      drawClippedText(ctx, (tm?.name ?? `TEAM ${idx + 1}`).toUpperCase(), bx + 22, stripY + 20, boxW - 44, 'left')

      ctx.font = `700 54px ${cfg.fonts.displayFallback}`
      ctx.fillStyle = cfg.colors.textPrimary
      ctx.fillText(`${s.summary.totalRuns}/${s.summary.wickets} (${s.summary.oversDisplay} OV)`, bx + 22, stripY + 54)
    })

    const subDetails = [
      input.fixture.match_date || 'Date TBA',
      input.fixture.venue || 'Kodlipete Ground',
      `${input.match.overs_per_innings} Overs/Innings`,
    ].join('  •  ')
    ctx.font = `500 24px ${cfg.fonts.bodyFallback}`
    ctx.fillStyle = cfg.colors.textMuted
    drawClippedText(ctx, subDetails, pad + 34, storyExtraY + storyExtraH - 58, width - pad * 2 - 68, 'left')
  }

  // -------------------------------------------------------------------------
  // 5. Footer: Tournament Branding, Match Date & Website Watermark
  // -------------------------------------------------------------------------
  const footerY = height - pad - 82
  ctx.strokeStyle = cfg.colors.panelBorder
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(pad, footerY)
  ctx.lineTo(width - pad, footerY)
  ctx.stroke()

  ctx.textBaseline = 'top'
  ctx.font = `700 28px ${cfg.fonts.displayFallback}`
  ctx.fillStyle = cfg.colors.trophyGold
  ctx.textAlign = 'left'
  drawClippedText(
    ctx,
    (input.tournamentName || 'MPL SEASON 4 – KODLIPETE').toUpperCase(),
    pad,
    footerY + 18,
    width - pad * 2 - 280,
    'left'
  )

  ctx.font = `500 20px ${cfg.fonts.bodyFallback}`
  ctx.fillStyle = cfg.colors.textMuted
  drawClippedText(
    ctx,
    `${input.fixture.match_date || 'Tournament Match'} • ${input.fixture.venue || 'Kodlipete'}`,
    pad,
    footerY + 52,
    width - pad * 2 - 280,
    'left'
  )

  const siteHost = getPublicSiteHost()
  ctx.textAlign = 'right'
  ctx.font = `700 24px ${cfg.fonts.bodyFallback}`
  ctx.fillStyle = cfg.colors.primaryGreen
  ctx.fillText(siteHost, width - pad, footerY + 28)

  // Export PNG Blob
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b)
        else reject(new Error('Failed to render PNG banner blob.'))
      },
      'image/png',
      1.0
    )
  })

  const dataUrl = URL.createObjectURL(blob)
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : `https://${siteHost}`
  const matchUrl = `${origin}/matches/${input.fixture.id}`

  let captionText = `${teamA?.name ?? 'Team A'} vs ${teamB?.name ?? 'Team B'}`
  if (input.kind === 'result' && input.match.result_summary) {
    captionText = `${input.match.result_summary}!`
  } else if (input.kind === 'batting' && spotlightPlayer && batRow) {
    captionText = `${spotlightPlayer.name} scored ${batRow.runs}${batRow.isOut ? '' : '*'} (${batRow.balls}b)!`
  } else if (input.kind === 'bowling' && spotlightPlayer && bowlRow) {
    captionText = `${spotlightPlayer.name} took ${bowlRow.wickets}/${bowlRow.runsConceded} (${bowlRow.oversDisplay} ov)!`
  } else if (input.kind === 'potm' && spotlightPlayer) {
    captionText = `Player of the Match: ${spotlightPlayer.name}!`
  }

  const result: GeneratedBanner = {
    cacheKey,
    blob,
    dataUrl,
    fileName: `mpl4-match-${input.fixture.match_no}-${input.kind}-${input.size}.png`,
    caption: `${captionText} Full scorecard: ${matchUrl}`,
    matchUrl,
    width,
    height,
  }

  bannerCache.set(cacheKey, result)
  return result
}
