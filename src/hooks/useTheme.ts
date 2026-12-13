import { useContext } from 'react'
import { ThemeContext, type ThemeContextValue } from './themeContext'

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    return {
      preference: 'dark',
      resolved: 'dark',
      setPreference: () => undefined,
      cyclePreference: () => undefined,
    }
  }
  return ctx
}
