import {
  AlertCircle,
  Camera,
  ImagePlus,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
  Trophy,
  UserCheck,
} from 'lucide-react'
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { RegistrationSuccess } from '../components/RegistrationSuccess'
import { SupabaseSetupNotice } from '../components/SupabaseSetupNotice'
import { fetchPublicTournamentInfo, registerPlayerWithPhoto } from '../lib/api'
import { compressPlayerPhoto, validatePhotoFile } from '../lib/imageUtils'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  BATTING_STYLES,
  BOWLING_STYLES,
  type BattingStyle,
  type BowlingStyle,
  PLAYING_ROLES,
  type PlayingRole,
  type RegistrationConfirmation,
  normalizeMobileNumber,
} from '../types/player'

const RECEIPT_STORAGE_KEY = 'mpl4_registration_receipt'

function loadSavedReceipt(): RegistrationConfirmation | null {
  try {
    const raw = sessionStorage.getItem(RECEIPT_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as RegistrationConfirmation
    if (parsed && parsed.registration_id && parsed.full_name) {
      return parsed
    }
    return null
  } catch {
    return null
  }
}

export function RegisterPage() {
  const [checkingStatus, setCheckingStatus] = useState<boolean>(isSupabaseConfigured)
  const [registrationOpen, setRegistrationOpen] = useState<boolean>(true)
  const [statusError, setStatusError] = useState<string | null>(null)

  // Form fields
  const [fullName, setFullName] = useState('')
  const [mobileNumber, setMobileNumber] = useState('')
  const [age, setAge] = useState('')
  const [playingRole, setPlayingRole] = useState<PlayingRole | ''>('')
  const [battingStyle, setBattingStyle] = useState<BattingStyle>('Right Handed')
  const [bowlingStyle, setBowlingStyle] = useState<BowlingStyle>('Right Arm Medium')

  // Photo state
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null)
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null)
  const [photoStats, setPhotoStats] = useState<string | null>(null)
  const [compressingPhoto, setCompressingPhoto] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)

  const galleryInputRef = useRef<HTMLInputElement | null>(null)
  const cameraInputRef = useRef<HTMLInputElement | null>(null)

  // Submission & confirmation state (read-only receipt preserved across refresh so refresh never resubmits)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<RegistrationConfirmation | null>(() =>
    loadSavedReceipt()
  )
  const [submittedPhotoUrl, setSubmittedPhotoUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return
    }
    let mounted = true
    fetchPublicTournamentInfo()
      .then((info) => {
        if (mounted) {
          setRegistrationOpen(info.registration_open)
          setStatusError(null)
        }
      })
      .catch((err) => {
        if (mounted) {
          setStatusError(
            err instanceof Error ? err.message : 'Could not verify registration status.'
          )
        }
      })
      .finally(() => {
        if (mounted) setCheckingStatus(false)
      })
    return () => {
      mounted = false
    }
  }, [])

  // Cleanup preview object URL
  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl)
      }
    }
  }, [photoPreviewUrl])

  async function handlePhotoSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setPhotoError(null)
    const validationErr = validatePhotoFile(file)
    if (validationErr) {
      setPhotoError(validationErr)
      return
    }

    setCompressingPhoto(true)
    try {
      const originalKb = Math.max(1, Math.round(file.size / 1024))
      const result = await compressPlayerPhoto(file)
      const compressedKb = Math.max(1, Math.round(result.blob.size / 1024))

      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl)
      }
      setPhotoBlob(result.blob)
      setPhotoPreviewUrl(result.previewUrl)
      setPhotoStats(
        `Ready (${result.width}×${result.height}px • ${originalKb} KB → ${compressedKb} KB)`
      )
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Failed to process selected image.')
    } finally {
      setCompressingPhoto(false)
    }
  }

  function clearReceiptStorage() {
    try {
      sessionStorage.removeItem(RECEIPT_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  function resetFormForAnother() {
    clearReceiptStorage()
    setFullName('')
    setMobileNumber('')
    setAge('')
    setPlayingRole('')
    setBattingStyle('Right Handed')
    setBowlingStyle('Right Arm Medium')
    setPhotoBlob(null)
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl)
    setPhotoPreviewUrl(null)
    setPhotoStats(null)
    setPhotoError(null)
    setSubmitError(null)
    setConfirmation(null)
    setSubmittedPhotoUrl(null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (submitting) return
    setSubmitError(null)

    if (!isSupabaseConfigured) {
      setSubmitError('Supabase is not configured. Please connect Supabase before registering.')
      return
    }

    const trimmedName = fullName.trim()
    if (trimmedName.length < 2) {
      setSubmitError('Please enter your full name (at least 2 characters).')
      return
    }

    const normalizedMobile = normalizeMobileNumber(mobileNumber)
    if (normalizedMobile.length < 10 || normalizedMobile.length > 15) {
      setSubmitError('Please enter a valid 10-digit mobile number.')
      return
    }

    const parsedAge = Number(age)
    if (!Number.isInteger(parsedAge) || parsedAge < 8 || parsedAge > 75) {
      setSubmitError('Please enter a valid age between 8 and 75.')
      return
    }

    if (!playingRole) {
      setSubmitError('Please select your Playing Role.')
      return
    }

    if (!photoBlob) {
      setSubmitError('Please upload or capture a clear player photograph.')
      return
    }

    setSubmitting(true)
    try {
      const result = await registerPlayerWithPhoto({
        fullName: trimmedName,
        mobileNumber: normalizedMobile,
        age: parsedAge,
        playingRole,
        battingStyle,
        bowlingStyle,
        photoBlob,
      })

      // Persist read-only confirmation receipt so refreshing never resubmits
      try {
        sessionStorage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(result))
      } catch {
        // Ignore storage quota errors
      }

      // Clear form inputs immediately after confirmed DB save
      setFullName('')
      setMobileNumber('')
      setAge('')
      setPlayingRole('')
      setPhotoBlob(null)
      setPhotoStats(null)

      setSubmittedPhotoUrl(photoPreviewUrl)
      setConfirmation(result)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Registration failed. Please try again.'
      setSubmitError(message)
      if (message.includes('CURRENTLY CLOSED')) {
        setRegistrationOpen(false)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      {/* Page Title (hidden when showing confirmation hero so confirmation takes center stage) */}
      {!confirmation && (
        <div className="text-center mb-6 min-[480px]:mb-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
            <Trophy className="h-3.5 w-3.5 shrink-0" />
            MPL Season 4 – Kodlipete (Muslim Premier League)
          </span>
          <h1 className="mt-3 font-display fluid-page-title font-extrabold uppercase tracking-wide text-white">
            Player Registration
          </h1>
          <p className="mt-2 text-base text-slate-400">
            Fill in your accurate details and upload a clear photo for the official auction
            catalogue.
          </p>
        </div>
      )}

      {!isSupabaseConfigured && !confirmation && (
        <div className="mb-6">
          <SupabaseSetupNotice />
        </div>
      )}

      {confirmation ? (
        <RegistrationSuccess
          confirmation={confirmation}
          previewFallbackUrl={submittedPhotoUrl}
          onBackHome={clearReceiptStorage}
          onRegisterAnother={resetFormForAnother}
        />
      ) : checkingStatus ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-10 text-center">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-400" />
          <p className="mt-3 text-sm text-slate-300">Checking registration portal status...</p>
        </div>
      ) : statusError ? (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-6 text-center text-rose-200">
          <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
          <p className="mt-2 font-semibold">{statusError}</p>
        </div>
      ) : isSupabaseConfigured && !registrationOpen ? (
        /* Closed Screen */
        <div className="rounded-3xl border border-rose-500/40 bg-gradient-to-b from-rose-950/50 to-[#0B1324] p-8 sm:p-10 text-center shadow-2xl">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-500/20 border border-rose-400/30 text-rose-300">
            <Lock className="h-8 w-8" />
          </div>
          <h2 className="mt-5 font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white">
            PLAYER REGISTRATION IS CURRENTLY CLOSED. THANK YOU FOR YOUR INTEREST IN MPL SEASON 4.
          </h2>
          <p className="mt-3 text-sm text-slate-300 max-w-md mx-auto">
            New player submissions are paused by the tournament organizer. Please check back or
            contact the MPL Season 4 Kodlipete committee for updates.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-slate-800 px-6 py-3 text-sm font-bold text-slate-200 hover:bg-slate-700 transition"
          >
            Back to Homepage
          </Link>
        </div>
      ) : (
        /* Registration Form */
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-amber-500/20 bg-[#0B1324]/95 p-5 sm:p-8 shadow-2xl space-y-8"
          noValidate
        >
          {/* Section 1: Personal Information */}
          <section className="space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-amber-300">
                1. Personal Information
              </h2>
              <p className="text-xs text-slate-400">All fields in this section are required.</p>
            </div>

            <div>
              <label htmlFor="fullName" className="block text-sm font-semibold text-slate-200 mb-1.5">
                Full Name <span className="text-rose-400">*</span>
              </label>
              <input
                id="fullName"
                type="text"
                required
                maxLength={100}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name (as for auction list)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="mobileNumber"
                  className="block text-sm font-semibold text-slate-200 mb-1.5"
                >
                  Mobile Number <span className="text-rose-400">*</span>
                </label>
                <input
                  id="mobileNumber"
                  type="tel"
                  inputMode="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Duplicate mobile numbers are automatically blocked.
                </p>
              </div>

              <div>
                <label htmlFor="age" className="block text-sm font-semibold text-slate-200 mb-1.5">
                  Age <span className="text-rose-400">*</span>
                </label>
                <input
                  id="age"
                  type="number"
                  inputMode="numeric"
                  min={8}
                  max={75}
                  required
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 24"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Cricket Information */}
          <section className="space-y-5">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-amber-300">
                2. Cricket Information
              </h2>
              <p className="text-xs text-slate-400">
                Select your playing category and styles for the MPL auction catalogue.
              </p>
            </div>

            {/* Playing Role */}
            <div>
              <span className="block text-sm font-semibold text-slate-200 mb-2">
                Playing Role <span className="text-rose-400">*</span>
              </span>
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 sm:grid-cols-4">
                {PLAYING_ROLES.map((role) => {
                  const selected = playingRole === role
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setPlayingRole(role)}
                      className={`min-h-[48px] rounded-xl border px-3 py-3 text-center text-sm font-bold transition-all active:scale-[0.98] ${
                        selected
                          ? 'border-amber-400 bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                          : 'border-slate-700 bg-slate-950/70 text-slate-200 hover:border-amber-400/50'
                      }`}
                    >
                      {role}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Batting Style */}
            <div>
              <span className="block text-sm font-semibold text-slate-200 mb-2">
                Batting Style
              </span>
              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                {BATTING_STYLES.map((style) => {
                  const selected = battingStyle === style
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setBattingStyle(style)}
                      className={`min-h-[48px] rounded-xl border px-4 py-3 text-sm font-semibold transition-all active:scale-[0.98] ${
                        selected
                          ? 'border-amber-400 bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/50'
                          : 'border-slate-700 bg-slate-950/70 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {style}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Bowling Style */}
            <div>
              <label
                htmlFor="bowlingStyle"
                className="block text-sm font-semibold text-slate-200 mb-2"
              >
                Bowling Style
              </label>
              <select
                id="bowlingStyle"
                value={bowlingStyle}
                onChange={(e) => setBowlingStyle(e.target.value as BowlingStyle)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-base text-white focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/25"
              >
                {BOWLING_STYLES.map((style) => (
                  <option key={style} value={style} className="bg-slate-950 text-white">
                    {style}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {/* Section 3: Player Photograph */}
          <section className="space-y-4">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="font-display text-2xl font-bold uppercase tracking-wide text-amber-300">
                3. Player Photograph <span className="text-rose-400">*</span>
              </h2>
              <p className="text-xs text-slate-400">
                Upload a clear front-facing photo (JPG, JPEG, or PNG). Large photos are
                automatically compressed.
              </p>
            </div>

            {/* Hidden inputs for Gallery & Camera */}
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png"
              onChange={handlePhotoSelected}
              className="hidden"
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png"
              capture="user"
              onChange={handlePhotoSelected}
              className="hidden"
            />

            {!photoPreviewUrl ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-700 bg-slate-950/50 p-6 text-center">
                {compressingPhoto ? (
                  <div className="py-6">
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-400" />
                    <p className="mt-2 text-sm text-slate-300">Optimizing photograph...</p>
                  </div>
                ) : (
                  <>
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400/10 border border-amber-400/25 text-amber-300">
                      <Camera className="h-7 w-7" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-200">
                      Select a photo from your phone or take one now
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Supported formats: JPG, JPEG, PNG
                    </p>

                    <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 active:scale-[0.98] transition"
                      >
                        <ImagePlus className="h-4 w-4 shrink-0" />
                        <span>Choose from Gallery</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-slate-900 px-5 py-3 text-sm font-bold text-amber-300 hover:bg-slate-800 active:scale-[0.98] transition"
                      >
                        <Camera className="h-4 w-4 shrink-0" />
                        <span>Take Camera Photo</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-400/35 bg-slate-950/70 p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
                <img
                  src={photoPreviewUrl}
                  alt="Player preview"
                  className="h-40 w-36 rounded-xl object-cover border-2 border-amber-400/50 shadow-lg shrink-0"
                />
                <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-xs font-bold text-emerald-300">
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Photo Preview Ready</span>
                  </div>
                  {photoStats && <p className="text-xs text-slate-400 break-words">{photoStats}</p>}
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-2">
                    <button
                      type="button"
                      disabled={compressingPhoto}
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400 active:scale-[0.98] transition"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Change Photo</span>
                    </button>
                    <button
                      type="button"
                      disabled={compressingPhoto}
                      onClick={() => cameraInputRef.current?.click()}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-amber-300 hover:border-amber-400 active:scale-[0.98] transition"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Retake with Camera</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {photoError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{photoError}</span>
              </div>
            )}
          </section>

          {/* Submission Error */}
          {submitError && (
            <div className="flex items-start gap-3 rounded-xl border border-rose-500/50 bg-rose-950/50 px-4 py-3.5 text-sm text-rose-200">
              <ShieldAlert className="h-5 w-5 shrink-0 text-rose-400 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || compressingPhoto || !isSupabaseConfigured}
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 px-6 py-4 text-base sm:text-lg font-extrabold uppercase tracking-wider text-slate-950 shadow-xl shadow-amber-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Uploading Photo &amp; Saving Registration...</span>
                </>
              ) : (
                <span>SUBMIT PLAYER REGISTRATION</span>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
