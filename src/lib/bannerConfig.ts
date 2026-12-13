/**
 * ============================================================================
 * MPL SEASON 4 – AUTO BANNER THEME & LAYOUT CONFIG
 * Change banner dimensions, colors, fonts, and watermark here in one place.
 * ============================================================================
 */

export type BannerSizeKey = 'post' | 'story'

export interface BannerDimensions {
  width: number
  height: number
  label: string
  ratioLabel: string
}

export const BANNER_SIZES: Record<BannerSizeKey, BannerDimensions> = {
  post: { width: 1080, height: 1350, label: 'Post', ratioLabel: '4:5 (1080×1350)' },
  story: { width: 1080, height: 1920, label: 'Story', ratioLabel: '9:16 (1080×1920)' },
}

export const BANNER_THEME_CONFIG = {
  fonts: {
    display: 'Barlow Condensed',
    body: 'Inter',
    displayFallback: 'Barlow Condensed, system-ui, sans-serif',
    bodyFallback: 'Inter, system-ui, -apple-system, sans-serif',
  },
  colors: {
    bgDark: '#0B1220',
    panelBg: '#111A2E',
    panelRaised: '#18233D',
    panelBorder: '#24304A',
    textPrimary: '#F3F6FC',
    textMuted: '#9AA7C0',
    primaryGreen: '#22C55E',
    onPrimary: '#04210F',
    trophyGold: '#F5B301',
    onGold: '#1A1200',
    liveRed: '#EF4444',
    fourBlue: '#3B82F6',
    sixPurple: '#A855F7',
  },
  layout: {
    outerPadding: 54,
    cardRadius: 34,
    pillRadius: 999,
    leftPanelWidthRatio: 0.53,
    panelGap: 28,
    headerHeight: 150,
    footerHeight: 120,
  },
  branding: {
    tournamentSubtitle: 'MUSLIM PREMIER LEAGUE • KODLIPETE',
    defaultSiteHost: 'mpl4.netlify.app',
  },
} as const

export function getPublicSiteHost(): string {
  if (typeof window !== 'undefined' && window.location?.host) {
    return window.location.host
  }
  return BANNER_THEME_CONFIG.branding.defaultSiteHost
}

export function updateDocumentOgMeta(meta: {
  title: string
  description: string
  url?: string
  image?: string
}) {
  if (typeof document === 'undefined') return
  document.title = meta.title

  const upsert = (attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector(`meta[${attr}="${key}"]`)
    if (!el) {
      el = document.createElement('meta')
      el.setAttribute(attr, key)
      document.head.appendChild(el)
    }
    el.setAttribute('content', content)
  }

  upsert('name', 'description', meta.description)
  upsert('property', 'og:title', meta.title)
  upsert('property', 'og:description', meta.description)
  upsert('property', 'og:type', 'website')
  if (meta.url) upsert('property', 'og:url', meta.url)
  if (meta.image) upsert('property', 'og:image', meta.image)
  upsert('name', 'twitter:card', 'summary_large_image')
  upsert('name', 'twitter:title', meta.title)
  upsert('name', 'twitter:description', meta.description)
}
