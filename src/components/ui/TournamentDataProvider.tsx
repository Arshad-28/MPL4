import type { ReactNode } from 'react'
import { TournamentDataContext, useStandaloneTournamentData } from '../../hooks/useTournamentData'

export function TournamentDataProvider({ children }: { children: ReactNode }) {
  const value = useStandaloneTournamentData()
  return (
    <TournamentDataContext.Provider value={value}>{children}</TournamentDataContext.Provider>
  )
}
