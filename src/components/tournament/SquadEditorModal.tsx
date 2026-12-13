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

  const completeness = getPlayerCompleteness({
    name,
    photo_url: previewUrl || photoUrl,
    role,
    batting_style: battingStyle,
    bowling_style: bowlingStyle,
  })

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm">
      <div className="w-full sm:max-w-lg max-h-[92dvh] flex flex-col overflow-hidden rounded-t-[20px] sm:rounded-[20px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-5 py-3.5 shrink-0">
          <div>
            <p className="ds-small font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
              {teamName}
            </p>
            <h2 className="ds-section-title text-[var(--text)]">
              {player ? 'Edit Player' : 'Add Squad Player'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="ds-btn ds-btn-secondary min-h-[48px] min-w-[48px] px-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Single-Column Form */}
        <form id="squad-editor-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 1. Photo Upload Tile at Top */}
          <div className="ds-card-raised p-4 flex items-center gap-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center">
              {compressing ? (
                <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'var(--accent)' }} />
              ) : previewUrl ? (
                <img src={previewUrl} alt="Player preview" className="h-full w-full object-cover" />
              ) : (
                <span className="font-display text-2xl font-bold text-[var(--text-muted)]">
                  {name.trim() ? name.trim().slice(0, 2).toUpperCase() : 'IMG'}
                </span>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <p className="ds-small font-semibold text-[var(--text)]">
                Player Photo (1:1 Square &amp; Compressed)
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => cameraRef.current?.click()}
                  className="ds-btn ds-btn-secondary min-h-[48px] px-3.5 ds-small"
                >
                  <Camera className="h-4 w-4" style={{ color: 'var(--primary)' }} />
                  <span>Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  className="ds-btn ds-btn-secondary min-h-[48px] px-3.5 ds-small"
                >
                  <ImagePlus className="h-4 w-4" style={{ color: 'var(--accent)' }} />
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

          {/* 2. Large Single-Column Inputs */}
          <div>
            <label
              htmlFor="playerName"
              className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1.5"
            >
              Player Name *
            </label>
            <input
              id="playerName"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              className="ds-input"
            />
          </div>

          <div>
            <label
              htmlFor="playerMobile"
              className="flex items-center gap-1.5 ds-small font-semibold uppercase text-[var(--text-muted)] mb-1.5"
            >
              <Lock className="h-3.5 w-3.5" style={{ color: 'var(--primary)' }} />
              <span>Mobile (Private — Hidden Publicly)</span>
            </label>
            <input
              id="playerMobile"
              type="tel"
              inputMode="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="10-digit mobile number"
              className="ds-input"
            />
          </div>

          {/* 3. Role Chips */}
          <div>
            <p className="ds-small font-semibold uppercase text-[var(--text-muted)] mb-1.5">
              Playing Role
            </p>
            <div className="flex flex-wrap gap-2">
              {PLAYER_ROLES.map((r) => {
                const active = role === r
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className="min-h-[44px] rounded-full border px-3.5 ds-small font-semibold transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--primary)',
                            color: 'var(--on-primary)',
                            borderColor: 'transparent',
                          }
                        : {
                            backgroundColor: 'var(--surface-2)',
                            color: 'var(--text)',
                            borderColor: 'var(--border)',
                          }
                    }
                  >
                    {r}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 4. Batting Style Chips */}
          <div>
            <p className="ds-small font-semibold uppercase text-[var(--text-muted)] mb-1.5">
              Batting Style
            </p>
            <div className="flex flex-wrap gap-2">
              {BATTING_STYLES.map((b) => {
                const active = battingStyle === b
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBattingStyle(b)}
                    className="min-h-[44px] rounded-full border px-3.5 ds-small font-semibold transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--primary)',
                            color: 'var(--on-primary)',
                            borderColor: 'transparent',
                          }
                        : {
                            backgroundColor: 'var(--surface-2)',
                            color: 'var(--text)',
                            borderColor: 'var(--border)',
                          }
                    }
                  >
                    {b}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 5. Bowling Style Chips */}
          <div>
            <p className="ds-small font-semibold uppercase text-[var(--text-muted)] mb-1.5">
              Bowling Style
            </p>
            <div className="flex flex-wrap gap-2">
              {BOWLING_STYLES.map((b) => {
                const active = bowlingStyle === b
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBowlingStyle(b)}
                    className="min-h-[44px] rounded-full border px-3.5 ds-small font-semibold transition-colors"
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--primary)',
                            color: 'var(--on-primary)',
                            borderColor: 'transparent',
                          }
                        : {
                            backgroundColor: 'var(--surface-2)',
                            color: 'var(--text)',
                            borderColor: 'var(--border)',
                          }
                    }
                  >
                    {b}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 6. Toggle Tags (Captain, Vice-captain, Owner, WK) */}
          <div>
            <p className="ds-small font-semibold uppercase text-[var(--text-muted)] mb-1.5">
              Team Tags (Only 1 Captain per team)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {PLAYER_TAGS.map((t) => {
                const active = tags.includes(t)
                const label =
                  t === 'C'
                    ? 'Captain (C)'
                    : t === 'VC'
                      ? 'Vice-Captain (VC)'
                      : t === 'WK'
                        ? 'Wicket-Keeper (WK)'
                        : 'Owner'
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTag(t)}
                    className="min-h-[48px] rounded-[var(--radius-control)] border px-3 ds-small font-bold transition-colors"
                    style={
                      active
                        ? {
                            borderColor: 'var(--accent)',
                            backgroundColor: 'var(--accent)',
                            color: 'var(--on-accent)',
                          }
                        : {
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--surface-2)',
                            color: 'var(--text)',
                          }
                    }
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Profile Completeness Status */}
          <div
            className="rounded-[var(--radius-control)] border px-3.5 py-2.5 ds-small flex items-center gap-2"
            style={
              completeness.complete
                ? {
                    borderColor: 'var(--primary)',
                    backgroundColor: 'var(--primary-soft)',
                    color: 'var(--primary)',
                  }
                : {
                    borderColor: 'var(--warning)',
                    backgroundColor: 'var(--warning-soft)',
                    color: 'var(--warning)',
                  }
            }
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              {completeness.complete
                ? 'Profile complete! Ready for match & public team cards.'
                : `Profile incomplete — Missing: ${completeness.missing.join(', ')}`}
            </span>
          </div>

          {error && (
            <div
              className="flex items-start gap-2 rounded-[var(--radius-control)] border px-3.5 py-2.5 ds-small"
              style={{
                borderColor: 'var(--live)',
                backgroundColor: 'var(--live-soft)',
                color: 'var(--live)',
              }}
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </form>

        {/* Sticky Bottom Action Bar (One big Save button) */}
        <div className="border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3 flex items-center gap-2.5 shrink-0">
          <button type="button" onClick={onClose} className="ds-btn ds-btn-secondary">
            Cancel
          </button>
          <button
            type="submit"
            form="squad-editor-form"
            disabled={saving || compressing}
            className="ds-btn ds-btn-primary flex-1 uppercase"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{player ? 'Save Player' : 'Save Player'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
