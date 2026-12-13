import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Footer } from './components/Footer'
import { Navbar } from './components/Navbar'
import { ThemeProvider } from './components/ui/ThemeProvider'
import { TournamentDataProvider } from './components/ui/TournamentDataProvider'
import { HomePage } from './pages/HomePage'
import { MatchCentrePage } from './pages/MatchCentrePage'
import { MatchProjectorPage } from './pages/MatchProjectorPage'
import { MatchesPage } from './pages/MatchesPage'
import { OrganiserAdminPage } from './pages/OrganiserAdminPage'
import { PlayerProfilePage } from './pages/PlayerProfilePage'
import { PointsPage } from './pages/PointsPage'
import { StatsPage } from './pages/StatsPage'
import { TeamDetailPage } from './pages/TeamDetailPage'
import { TeamManagerPage } from './pages/TeamManagerPage'
import { TeamsPage } from './pages/TeamsPage'

export function App() {
  return (
    <ThemeProvider>
      <TournamentDataProvider>
        <BrowserRouter>
          <div className="flex min-h-[100dvh] w-full flex-col bg-[var(--bg)] text-[var(--text)]">
            <Navbar />
            <main className="safe-main flex-1 w-full">
              <Routes>
                {/* Public 5-Tab Tournament Site (No Login, No Organiser Hints) */}
                <Route path="/" element={<HomePage />} />
                <Route path="/matches" element={<MatchesPage />} />
                <Route path="/matches/:fixtureId" element={<MatchCentrePage />} />
                <Route path="/matches/:fixtureId/projector" element={<MatchProjectorPage />} />
                <Route path="/teams" element={<TeamsPage />} />
                <Route path="/teams/:teamId" element={<TeamDetailPage />} />
                <Route path="/players/:playerId" element={<PlayerProfilePage />} />
                <Route path="/points" element={<PointsPage />} />
                <Route path="/stats" element={<StatsPage />} />

                {/* Private Team Manager Area (Long random per-team token) */}
                <Route path="/team-manage/:token" element={<TeamManagerPage />} />

                {/* Hidden Main Organiser Admin URL */}
                <Route path="/admin-mpl4-koldipete" element={<OrganiserAdminPage />} />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </TournamentDataProvider>
    </ThemeProvider>
  )
}

export default App
