import { Check, CheckCircle2, Copy, Gavel, Home, Sparkles, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { RegistrationConfirmation } from '../types/player'

interface RegistrationSuccessProps {
  confirmation: RegistrationConfirmation
  previewFallbackUrl?: string | null
  onBackHome: () => void
  onRegisterAnother: () => void
}

function TrophyBatIllustration() {
  return (
    <svg
      viewBox="0 0 160 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="mx-auto h-28 w-36 drop-shadow-[0_0_24px_rgba(245,183,0,0.4)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="trophyGold" x1="30" y1="10" x2="130" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF0A8" />
          <stop offset="45%" stopColor="#F5B700" />
          <stop offset="100%" stopColor="#B47600" />
        </linearGradient>
        <linearGradient id="batWood" x1="20" y1="20" x2="140" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#D99B00" />
        </linearGradient>
      </defs>

      {/* Crossed Cricket Bats Behind Trophy */}
      <g opacity="0.85">
        <rect
          x="28"
          y="40"
          width="11"
          height="58"
          rx="4"
          transform="rotate(-38 28 40)"
          fill="url(#batWood)"
          stroke="#0B1324"
          strokeWidth="2"
        />
        <rect
          x="121"
          y="33"
          width="11"
          height="58"
          rx="4"
          transform="rotate(38 121 33)"
          fill="url(#batWood)"
          stroke="#0B1324"
          strokeWidth="2"
        />
      </g>

      {/* Trophy Cup */}
      <path
        d="M54 24H106V46C106 62 94.5 74 80 74C65.5 74 54 62 54 46V24Z"
        fill="url(#trophyGold)"
        stroke="#070C18"
        strokeWidth="2.5"
      />
      {/* Trophy Handles */}
      <path
        d="M54 30H43C39 30 37 33 37 38C37 46 43 52 52 53"
        stroke="url(#trophyGold)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M106 30H117C121 30 123 33 123 38C123 46 117 52 108 53"
        stroke="url(#trophyGold)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Stem & Pedestal */}
      <rect x="74" y="73" width="12" height="16" fill="url(#trophyGold)" />
      <path d="M58 89H102L106 104H54L58 89Z" fill="url(#trophyGold)" stroke="#070C18" strokeWidth="2" />
      <rect x="64" y="93" width="32" height="6" rx="2" fill="#0B1324" />
      {/* Star on Cup */}
      <path
        d="M80 35L83 41.5L90 42.4L84.8 47.2L86.2 54L80 50.6L73.8 54L75.2 47.2L70 42.4L77 41.5L80 35Z"
        fill="#0B1324"
      />
      {/* Cricket Ball */}
      <circle cx="122" cy="86" r="10" fill="url(#trophyGold)" stroke="#070C18" strokeWidth="2" />
      <path d="M117 79C120 84 120 88 117 93M127 79C124 84 124 88 127 93" stroke="#0B1324" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

export function RegistrationSuccess({
  confirmation,
  previewFallbackUrl,
  onBackHome,
  onRegisterAnother,
}: RegistrationSuccessProps) {
  const [copied, setCopied] = useState(false)
  const displayPhoto = confirmation.photo_url || previewFallbackUrl || ''

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(confirmation.registration_id)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard may be unavailable on non-HTTPS contexts
    }
  }

  return (
    <div className="animate-celebrate-in relative overflow-hidden rounded-3xl border border-amber-400/45 bg-gradient-to-b from-[#111D3B] via-[#0B1324] to-[#060911] p-6 sm:p-10 shadow-2xl">
      {/* Dark Stadium Floodlights & Golden Sparkle Effects */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 h-72 w-[min(36rem,100vw)] -translate-x-1/2 rounded-full bg-amber-400/20 blur-[95px]" />
        <div className="absolute bottom-0 right-0 h-56 w-56 rounded-full bg-amber-500/10 blur-[80px]" />
        <span className="animate-sparkle absolute left-[10%] top-[12%] h-2 w-2 rounded-full bg-amber-300" />
        <span
          className="animate-sparkle absolute right-[12%] top-[15%] h-2.5 w-2.5 rounded-full bg-yellow-400"
          style={{ animationDelay: '0.6s' }}
        />
        <span
          className="animate-sparkle absolute left-[18%] top-[34%] h-1.5 w-1.5 rounded-full bg-amber-200"
          style={{ animationDelay: '1.1s' }}
        />
        <span
          className="animate-sparkle absolute right-[18%] top-[38%] h-2 w-2 rounded-full bg-amber-400"
          style={{ animationDelay: '0.3s' }}
        />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #F5B700 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
      </div>

      <div className="relative text-center">
        {/* Top Trophy & Cricket Bats Illustration */}
        <div className="animate-float-slow">
          <TrophyBatIllustration />
        </div>

        <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.18em] text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          <span>Official Auction Entry Confirmed</span>
        </div>

        {/* Main Message */}
        <p className="mt-4 font-display text-lg sm:text-xl font-bold tracking-[0.2em] text-amber-300 uppercase">
          🏏 MPL SEASON 4 – KODLIPETE
        </p>
        <p className="text-xs font-bold tracking-[0.22em] text-amber-200/80 uppercase">
          Muslim Premier League
        </p>

        <h2 className="mt-1 font-display fluid-page-title font-extrabold uppercase tracking-tight text-white">
          THANK YOU FOR REGISTERING!
        </h2>

        <p className="mt-2 text-base sm:text-lg font-bold text-amber-300">
          Your journey to MPL Season 4 starts here!
        </p>
        <p className="mt-1 text-sm text-slate-300">
          Your player registration has been successfully received.
        </p>

        {/* Player Details Auction Card */}
        <div className="mt-7 mx-auto max-w-lg rounded-2xl border border-amber-400/40 bg-gradient-to-br from-slate-950/95 via-[#0E172E]/95 to-slate-950/95 p-5 sm:p-6 shadow-xl text-left">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            {displayPhoto && (
              <div className="relative shrink-0">
                <img
                  src={displayPhoto}
                  alt={confirmation.full_name}
                  className="h-32 w-28 rounded-2xl object-cover border-2 border-amber-400 shadow-lg shadow-amber-500/20"
                />
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-950 shadow">
                  {confirmation.playing_role}
                </span>
              </div>
            )}

            <div className="flex-1 min-w-0 text-center sm:text-left space-y-2.5">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                  Player Name
                </p>
                <p className="font-display text-2xl sm:text-3xl font-extrabold uppercase text-white truncate">
                  {confirmation.full_name}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
                    Unique Registration ID
                  </p>
                  <div className="mt-0.5 flex items-center justify-center sm:justify-start gap-2">
                    <span className="font-display text-xl font-extrabold tracking-wider text-amber-300">
                      {confirmation.registration_id}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyId}
                      className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-lg border border-amber-400/30 bg-slate-900/90 text-amber-300 hover:bg-amber-400 hover:text-slate-950 active:scale-95 transition"
                      title="Copy Registration ID"
                      aria-label="Copy Registration ID"
                    >
                      {copied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Selected Playing Role
                  </p>
                  <p className="mt-0.5 font-display text-xl font-extrabold uppercase text-white">
                    {confirmation.playing_role}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Special Message */}
        <div className="mt-6 mx-auto max-w-xl rounded-2xl border border-slate-700/80 bg-slate-950/70 px-5 py-4 text-sm sm:text-base text-slate-200 leading-relaxed space-y-2">
          <p>&ldquo;Thank you for being part of MPL Season 4 – Kodlipete (Muslim Premier League).</p>
          <p>
            Your registration is successfully submitted. Get ready for the excitement, competition
            and the ultimate player auction!
          </p>
          <p className="font-semibold text-amber-300">
            We wish you all the best. See you at the auction!&rdquo;
          </p>
        </div>

        {/* Highlighted Auction Announcement */}
        <div className="mt-6 mx-auto max-w-xl rounded-2xl border border-amber-400/60 bg-gradient-to-r from-amber-500/20 via-yellow-400/15 to-amber-500/20 p-5 shadow-lg shadow-amber-500/10">
          <div className="inline-flex items-center gap-2 text-amber-300">
            <Gavel className="h-5 w-5" />
            <Sparkles className="h-4 w-4" />
          </div>
          <h3 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wider text-amber-300">
            THE AUCTION IS CALLING!
          </h3>
          <p className="mt-1 text-sm font-medium text-slate-100">
            &ldquo;Your next big cricket opportunity awaits. Stay tuned for auction updates!&rdquo;
          </p>
        </div>

        {/* Action Buttons */}
        <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5">
          <Link
            to="/"
            onClick={onBackHome}
            className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-7 py-3.5 text-sm font-extrabold uppercase tracking-wider text-slate-950 shadow-lg shadow-amber-500/25 hover:brightness-105 active:scale-[0.98] transition"
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>BACK TO HOME</span>
          </Link>

          <button
            type="button"
            onClick={onRegisterAnother}
            className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-slate-900/90 px-7 py-3.5 text-sm font-extrabold uppercase tracking-wider text-amber-300 hover:bg-slate-800 active:scale-[0.98] transition"
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            <span>REGISTER ANOTHER PLAYER</span>
          </button>
        </div>
      </div>
    </div>
  )
}
