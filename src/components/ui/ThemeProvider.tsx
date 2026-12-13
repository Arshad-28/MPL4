import { type ReactNode, useEffect, useMemo, useState } from 'react'
import {
  type ResolvedTheme,
  ThemeContext,
  type ThemeContextValue,
  type ThemePreference,
} from '../../hooks/themeContext'

const THEME_STORAGE_KEY = 'mpl4-theme-pref'

function readInitialPreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    if (raw === 'dark' || raw === 'light' || raw === 'system') return raw
  } catch {
    // Ignore storage read failures
  }
  return 'dark'
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark'
  }
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readInitialPreference)
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const onChange = () => setSystemTheme(mq.matches ? 'light' : 'dark')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const resolved: ResolvedTheme = preference === 'system' ? systemTheme : preference

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', resolved)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', resolved === 'light' ? '#F5F7FB' : '#0B1220')
    }
  }, [resolved])

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolved,
      setPreference: (pref) => {
        setPreferenceState(pref)
        try {
          localStorage.setItem(THEME_STORAGE_KEY, pref)
        } catch {
          // Ignore storage write failures
        }
      },
      cyclePreference: () => {
        const next: ThemePreference =
          preference === 'dark' ? 'light' : preference === 'light' ? 'system' : 'dark'
        setPreferenceState(next)
        try {
          localStorage.setItem(THEME_STORAGE_KEY, next)
        } catch {
          // Ignore storage write failures
        }
      },
    }),
    [preference, resolved]
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
