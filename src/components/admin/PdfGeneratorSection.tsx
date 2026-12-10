import { Download, FileText, Loader2, Users } from 'lucide-react'
import { useState } from 'react'
import {
  type PdfCategoryOption,
  type PdfInclusionScope,
  filterPlayersForPdf,
  generateAuctionCataloguePdf,
} from '../../lib/pdfGenerator'
import type { Player } from '../../types/player'

interface PdfGeneratorSectionProps {
  players: Player[]
  onRefreshLatest: () => Promise<Player[]>
}

const DOWNLOAD_OPTIONS: {
  category: PdfCategoryOption
  label: string
  highlight?: boolean
}[] = [
  { category: 'Batsman', label: 'DOWNLOAD BATSMEN LIST' },
  { category: 'Bowler', label: 'DOWNLOAD BOWLERS LIST' },
  { category: 'All-Rounder', label: 'DOWNLOAD ALL-ROUNDERS LIST' },
  { category: 'Wicketkeeper', label: 'DOWNLOAD WICKETKEEPERS LIST' },
  { category: 'ALL', label: 'DOWNLOAD COMPLETE PLAYERS LIST', highlight: true },
]

export function PdfGeneratorSection({
  players,
  onRefreshLatest,
}: PdfGeneratorSectionProps) {
  const [scope, setScope] = useState<PdfInclusionScope>('approved')
  const [generatingCategory, setGeneratingCategory] = useState<PdfCategoryOption | null>(null)
  const [progressText, setProgressText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleDownload(category: PdfCategoryOption) {
    setError(null)
    setGeneratingCategory(category)
    setProgressText('Fetching latest player records...')

    try {
      const latestPlayers = await onRefreshLatest()
      const matched = filterPlayersForPdf(latestPlayers, category, scope)
      if (matched.length === 0) {
        setError(
          `No ${scope === 'approved' ? 'approved ' : ''}players found for ${
            category === 'ALL' ? 'Complete List' : category
          }.`
        )
        return
      }

      setProgressText(`Loading photos (0/${matched.length})...`)
      await generateAuctionCataloguePdf({
        players: latestPlayers,
        category,
        scope,
        onProgress: (loaded, total) => {
          setProgressText(`Preparing auction catalogue (${loaded}/${total} photos)...`)
        },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF generation failed.')
    } finally {
      setGeneratingCategory(null)
      setProgressText(null)
    }
  }

  return (
    <section className="rounded-3xl border border-amber-400/35 bg-gradient-to-br from-[#101C38] via-[#0B1324] to-[#080D1A] p-5 sm:p-7 shadow-2xl">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-400/15 border border-amber-400/30 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-amber-300">
            <FileText className="h-3.5 w-3.5" />
            <span>Official Auction Catalogue</span>
          </div>
          <h2 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white">
            PLAYER AUCTION PDF GENERATOR
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-slate-300">
            Generates alphabetical, print-ready auction catalogues with player photographs,
            category separation, and page numbers.
          </p>
        </div>

        {/* Scope Selector: Approved Only vs All Registered */}
        <div className="flex flex-col sm:items-end gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Include in PDF
          </span>
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:inline-flex rounded-xl border border-slate-700 bg-slate-950/90 p-1 gap-1">
            <button
              type="button"
              onClick={() => setScope('approved')}
              className={`min-h-[44px] rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                scope === 'approved'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Approved Players Only
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`min-h-[44px] rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                scope === 'all'
                  ? 'bg-amber-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              All Registered Players
            </button>
          </div>
        </div>
      </div>

      {/* Download Buttons Grid */}
      <div className="mt-5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-5">
        {DOWNLOAD_OPTIONS.map((opt) => {
          const count = filterPlayersForPdf(players, opt.category, scope).length
          const isBusy = generatingCategory === opt.category
          const disabled = generatingCategory !== null || count === 0

          return (
            <button
              key={opt.category}
              type="button"
              disabled={disabled}
              onClick={() => handleDownload(opt.category)}
              className={`group flex min-h-[88px] flex-col justify-between rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                opt.highlight
                  ? 'border-amber-400/60 bg-gradient-to-b from-amber-400/20 to-amber-500/5 hover:border-amber-300 hover:bg-amber-400/25'
                  : 'border-slate-700/80 bg-slate-950/75 hover:border-amber-400/50 hover:bg-slate-900'
              } disabled:cursor-not-allowed disabled:opacity-45`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-900/90 border border-slate-700 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                  <Users className="h-3 w-3" />
                  {count} {count === 1 ? 'Player' : 'Players'}
                </span>
                {isBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
                ) : (
                  <Download className="h-4 w-4 text-amber-400 transition-transform group-hover:translate-y-0.5" />
                )}
              </div>

              <p className="mt-3 font-display text-base font-extrabold uppercase tracking-wide text-white leading-snug">
                {opt.label}
              </p>
            </button>
          )
        })}
      </div>

      {progressText && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs font-semibold text-amber-200">
          <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
          <span>{progressText}</span>
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs font-semibold text-rose-200">
          {error}
        </div>
      )}
    </section>
  )
}
