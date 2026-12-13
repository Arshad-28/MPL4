import { Suspense, lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Footer } from './components/Footer'
import { Navbar } from './components/Navbar'
import { SkeletonCard } from './components/ui/DesignSystem'
import { ThemeProvider } from './components/ui/ThemeProvider'
import { TournamentDataProvider } from './components/ui/TournamentDataProvider'
import { HomePage } from './pages/HomePage'

const MatchesPage = lazy(() =>
  import('./pages/MatchesPage').then((m) => ({ default: m.MatchesPage }))
)
const MatchCentrePage = lazy(() =>
  import('./pages/MatchCentrePage').then((m) => ({ default: m.MatchCentrePage }))
)
const MatchProjectorPage = lazy(() =>
  import('./pages/MatchProjectorPage').then((m) => ({ default: m.MatchProjectorPage }))
)
const TeamsPage = lazy(() =>
  import('./pages/TeamsPage').then((m) => ({ default: m.TeamsPage }))
)
const TeamDetailPage = lazy(() =>
  import('./pages/TeamDetailPage').then((m) => ({ default: m.TeamDetailPage }))
)
const PlayerProfilePage = lazy(() =>
  import('./pages/PlayerProfilePage').then((m) => ({ default: m.PlayerProfilePage }))
)
const PointsPage = lazy(() =>
  import('./pages/PointsPage').then((m) => ({ default: m.PointsPage }))
)
const StatsPage = lazy(() =>
  import('./pages/StatsPage').then((m) => ({ default: m.StatsPage }))
)
const TeamManagerPage = lazy(() =>
  import('./pages/TeamManagerPage').then((m) => ({ default: m.TeamManagerPage }))
)
const OrganiserAdminPage = lazy(() =>
  import('./pages/OrganiserAdminPage').then((m) => ({ default: m.OrganiserAdminPage }))
)

function RouteFallback() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-4">
      <SkeletonCard className="h-36" />
      <SkeletonCard className="h-56" />
    </div>
  )
}

export function App() {
  return (
    <ThemeProvider>
      <TournamentDataProvider>
        <BrowserRouter>
          <div className="flex min-h-[100dvh] w-full flex-col bg-[var(--bg)] text-[var(--text)]">
            <Navbar />
            <main className="safe-main flex-1 w-full">
              <Suspense fallback={<RouteFallback />}>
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
              </Suspense>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </TournamentDataProvider>
    </ThemeProvider>
  )
}

export default App
