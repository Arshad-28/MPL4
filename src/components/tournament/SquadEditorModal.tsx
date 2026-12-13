import { AlertCircle, Camera, CheckCircle2, ImagePlus, Loader2, Lock, X } from 'lucide-react'
import { type ChangeEvent, type FormEvent, useRef, useState } from 'react'
import { uploadSquadPlayerPhoto } from '../../lib/api'
import { getPlayerCompleteness } from '../../lib/cricketEngine'
import { compressPlayerPhoto, validatePhotoFile } from '../../lib/imageUtils'
import {
  BATTING_STYLES,
  BOWLING_STYLES,
  type BattingStyle,
  type BowlingStyle,
  PLAYER_ROLES,
  PLAYER_TAGS,
  type PlayerRole,
  type PlayerTag,
  type TournamentPlayer,
} from '../../types/tournament'

interface SquadEditorModalProps {
  teamId: string
  teamName: string
  player: TournamentPlayer | null
  onClose: () => void
  onSave: (payload: {
    id?: string | null
    name: string
    mobile: string
    photo_url: string
    batting_style: BattingStyle
    bowling_style: BowlingStyle
    role: PlayerRole
    tags: PlayerTag[]
  }) => Promise<void>
}

export function SquadEditorModal({
  teamId,
  teamName,
  player,
  onClose,
  onSave,
}: SquadEditorModalProps) {
  const [name, setName] = useState(player?.name ?? '')
  const [mobile, setMobile] = useState(player?.mobile ?? '')
  const [role, setRole] = useState<PlayerRole>(player?.role ?? 'Batsman')
  const [battingStyle, setBattingStyle] = useState<BattingStyle>(
    player?.batting_style ?? 'Right-hand'
  )
  const [bowlingStyle, setBowlingStyle] = useState<BowlingStyle>(
    player?.bowling_style ?? 'None'
  )
  const [tags, setTags] = useState<PlayerTag[]>(player?.tags ?? [])
  const [photoUrl, setPhotoUrl] = useState(player?.photo_url ?? '')
  const [previewUrl, setPreviewUrl] = useState(player?.photo_url ?? '')
  const [pendingBlob, setPendingBlob] = useState<Blob | null>(null)
  const [compressing, setCompressing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cameraRef = useRef<HTMLInputElement | null>(null)
  const galleryRef = useRef<HTMLInputElement | null>(null)

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const err = validatePhotoFile(file)
    if (err) {
      setError(err)
      return
    }

    setError(null)
    setCompressing(true)
    try {
      const res = await compressPlayerPhoto(file, 640, 200 * 1024, true)
      setPendingBlob(res.blob)
      setPreviewUrl(res.previewUrl)
    } catch (cErr) {
      setError(cErr instanceof Error ? cErr.message : 'Failed to process photo.')
    } finally {
      setCompressing(false)
    }
  }

  function toggleTag(t: PlayerTag) {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (name.trim().length < 2) {
      setError('Enter player name (at least 2 characters).')
      return
    }

    setSaving(true)
    try {
      let finalPhotoUrl = photoUrl
      if (pendingBlob) {
        finalPhotoUrl = await uploadSquadPlayerPhoto(teamId, pendingBlob)
        setPhotoUrl(finalPhotoUrl)
      }

      await onSave({
        id: player?.id ?? null,
        name: name.trim(),
        mobile: mobile.trim(),
        photo_url: finalPhotoUrl,
        batting_style: battingStyle,
        bowling_style: bowlingStyle,
        role,
        tags,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save player.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-amber-400/35 bg-[#0B1324] p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {teamName}
            </p>
            <h2 className="font-display text-2xl font-extrabold uppercase text-white">
              {player ? 'Edit Player' : 'Add Squad Player'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Photo Picker (Camera & Gallery, Auto-Compressed) */}
          <div className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-[#080E1B] p-3.5">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 flex items-center justify-center">
              {compressing ? (
                <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
              ) : previewUrl ? (
                <img src={previewUrl} alt="Player preview" className="h-full w-full object-cover" />
              ) : (
                <span className="font-display text-2xl font-extrabold text-slate-600">
                  {name.trim() ? name.trim().slice(0, 2).toUpperCase() : 'IMG'}
                </span>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <p className="text-xs font-bold text-slate-300">
                Player Photo (Auto square-cropped &amp; compressed)
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => cameraRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 px-3 py-1.5 text-xs font-bold text-amber-300 active:scale-95"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 active:scale-95"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>Gallery</span>
                </button>
              </div>
              <input
                ref={cameraRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png"
                capture="user"
                onChange={handleFileSelect}
                className="hidden"
              />
              <input
                ref={galleryRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Player Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="flex items-center gap-1 text-xs font-bold uppercase text-slate-300 mb-1">
                <Lock className="h-3 w-3 text-amber-400" />
                <span>Mobile (Private)</span>
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit phone (hidden publicly)"
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-base text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as PlayerRole)}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white focus:border-amber-400 focus:outline-none"
              >
                {PLAYER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Batting Style
              </label>
              <select
                value={battingStyle}
                onChange={(e) => setBattingStyle(e.target.value as BattingStyle)}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white focus:border-amber-400 focus:outline-none"
              >
                {BATTING_STYLES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Bowling Style
              </label>
              <select
                value={bowlingStyle}
                onChange={(e) => setBowlingStyle(e.target.value as BowlingStyle)}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white focus:border-amber-400 focus:outline-none"
              >
                {BOWLING_STYLES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tags (C, VC, Owner, WK) */}
          <div>
            <p className="text-xs font-bold uppercase text-slate-300 mb-1.5">
              Team Tags (Only 1 Captain per team)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PLAYER_TAGS.map((t) => {
                const active = tags.includes(t)
                const label =
                  t === 'C'
                    ? 'Captain (C)'
                    : t === 'VC'
                      ? 'Vice-Cap (VC)'
                      : t === 'WK'
                        ? 'Keeper (WK)'
                        : 'Owner'
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTag(t)}
                    className={`min-h-[42px] rounded-xl border px-2.5 py-2 text-xs font-extrabold transition ${
                      active
                        ? 'border-amber-400 bg-amber-400 text-slate-950'
                        : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Profile Complete Check */}
          {(() => {
            const check = getPlayerCompleteness({
              name,
              photo_url: previewUrl || photoUrl,
              role,
              batting_style: battingStyle,
              bowling_style: bowlingStyle,
            })
            return (
              <div
                className={`rounded-xl border px-3 py-2 text-xs flex items-center gap-2 ${
                  check.complete
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-400/40 bg-amber-400/10 text-amber-200'
                }`}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {check.complete
                    ? 'Profile complete! Ready for match & public team cards.'
                    : `Profile incomplete — Missing: ${check.missing.join(', ')}`}
                </span>
              </div>
            )
          })()}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] rounded-xl border border-slate-700 bg-slate-900 px-4 text-xs font-bold text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || compressing}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-6 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{player ? 'Save Player' : 'Add Player'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
