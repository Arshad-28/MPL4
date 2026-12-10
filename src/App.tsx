import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Footer } from './components/Footer'
import { Navbar } from './components/Navbar'
import { AdminPage } from './pages/AdminPage'
import { AuctionHomePage } from './pages/auction/AuctionHomePage'
import { AuctionPlayersPage } from './pages/auction/AuctionPlayersPage'
import { AuctionProjectorPage } from './pages/auction/AuctionProjectorPage'
import { AuctionTeamDetailPage } from './pages/auction/AuctionTeamDetailPage'
import { AuctionTeamsPage } from './pages/auction/AuctionTeamsPage'
import { HomePage } from './pages/HomePage'
import { RegisterPage } from './pages/RegisterPage'

export function App() {
  return (
    <BrowserRouter>
      <div className="flex min-h-[100dvh] w-full flex-col bg-[#060911] text-slate-100">
        <Navbar />
        <main className="safe-main flex-1 w-full">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/auction" element={<AuctionHomePage />} />
            <Route path="/auction/teams" element={<AuctionTeamsPage />} />
            <Route path="/auction/team/:teamId" element={<AuctionTeamDetailPage />} />
            <Route path="/auction/players" element={<AuctionPlayersPage />} />
            <Route path="/auction/projector" element={<AuctionProjectorPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  )
}

export default App
