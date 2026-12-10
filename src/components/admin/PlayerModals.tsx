import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  Loader2,
  Phone,
  Plus,
  Trash2,
  User,
  X,
  XCircle,
} from 'lucide-react'
import { type ChangeEvent, type FormEvent, useRef, useState } from 'react'
import { compressPlayerPhoto, validatePhotoFile } from '../../lib/imageUtils'
import {
  BATTING_STYLES,
  BOWLING_STYLES,
  type BattingStyle,
  type BowlingStyle,
  PLAYING_ROLES,
  type Player,
  type PlayingRole,
  REGISTRATION_STATUSES,
  type RegistrationStatus,
} from '../../types/player'
import { PlayerAvatar } from './PlayerAvatar'

interface ViewPlayerModalProps {
  player: Player
  onClose: () => void
  onEdit: () => void
  onStatusChange: (status: RegistrationStatus) => Promise<void>
}

export function ViewPlayerModal({
  player,
  onClose,
  onEdit,
  onStatusChange,
}: ViewPlayerModalProps) {
  const [updating, setUpdating] = useState(false)

  async function handleStatus(status: RegistrationStatus) {
    setUpdating(true)
    try {
      await onStatusChange(status)
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-3xl border border-amber-400/30 bg-[#0B1324] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-400 hover:text-white active:scale-95"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex flex-col sm:flex-row items-center gap-5">
          <PlayerAvatar
            name={player.full_name}
            photoUrl={player.photo_url}
            className="h-36 w-32 rounded-2xl text-4xl border-2 shadow-lg"
          />
          <div className="text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="inline-block rounded-md bg-amber-400/15 border border-amber-400/35 px-2.5 py-0.5 text-xs font-extrabold tracking-wider text-amber-300">
                {player.registration_id}
              </span>
              <span
                className={`inline-block rounded-md border px-2.5 py-0.5 text-xs font-extrabold tracking-wider ${
                  player.assigned_number !== null
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {player.assigned_number !== null
                  ? `Number #${player.assigned_number}`
                  : 'Unassigned'}
              </span>
            </div>
            <h3 className="mt-2 font-display text-3xl font-extrabold uppercase text-white">
              {player.full_name}
            </h3>
            <p className="text-sm font-semibold text-amber-300">{player.playing_role}</p>
            <div className="mt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1">
                <Phone className="h-3.5 w-3.5 text-amber-400" />
                {player.mobile_number ?? 'Not provided'}
              </span>
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-amber-400" />
                Age: {player.age ?? '—'}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-sm">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Batting Style</p>
            <p className="font-semibold text-white mt-0.5">{player.batting_style}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Bowling Style</p>
            <p className="font-semibold text-white mt-0.5">{player.bowling_style}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Approval Status</p>
            <p className="font-bold text-amber-300 mt-0.5">{player.registration_status}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Registered On</p>
            <p className="font-medium text-slate-200 mt-0.5 inline-flex items-center gap-1 text-xs">
              <Calendar className="h-3 w-3 text-slate-400" />
              {new Date(player.created_at).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={updating || player.registration_status === 'Approved'}
              onClick={() => handleStatus('Approved')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold uppercase text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition"
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve
            </button>
            <button
              type="button"
              disabled={updating || player.registration_status === 'Rejected'}
              onClick={() => handleStatus('Rejected')}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 px-4 py-2 text-xs font-extrabold uppercase text-rose-200 hover:bg-rose-500/30 disabled:opacity-40 transition"
            >
              <XCircle className="h-4 w-4" />
              Reject
            </button>
          </div>

          <button
            type="button"
            onClick={onEdit}
            className="min-h-[44px] rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold uppercase tracking-wider text-amber-300 hover:bg-amber-400/20 transition"
          >
            Edit Details / Photo
          </button>
        </div>
      </div>
    </div>
  )
}

interface EditPlayerModalProps {
  player: Player
  onClose: () => void
  onSaveDetails: (
    player: Player,
    updates: {
      full_name: string
      mobile_number: string | null
      age: number | null
      playing_role: PlayingRole
      batting_style: BattingStyle | 'Not Specified'
      bowling_style: BowlingStyle | 'Not Specified'
      registration_status: RegistrationStatus
      assigned_number: number | null
    }
  ) => Promise<void>
  onReplacePhoto: (player: Player, blob: Blob) => Promise<Player>
}

export function EditPlayerModal({
  player,
  onClose,
  onSaveDetails,
  onReplacePhoto,
}: EditPlayerModalProps) {
  const [fullName, setFullName] = useState(player.full_name)
  const [mobileNumber, setMobileNumber] = useState(player.mobile_number ?? '')
  const [age, setAge] = useState(player.age !== null ? String(player.age) : '')
  const [assignedNumberInput, setAssignedNumberInput] = useState(
    player.assigned_number !== null ? String(player.assigned_number) : ''
  )
  const [playingRole, setPlayingRole] = useState<PlayingRole>(player.playing_role)
  const [battingStyle, setBattingStyle] = useState<BattingStyle | 'Not Specified'>(
    player.batting_style
  )
  const [bowlingStyle, setBowlingStyle] = useState<BowlingStyle | 'Not Specified'>(
    player.bowling_style
  )
  const [status, setStatus] = useState<RegistrationStatus>(player.registration_status)
  const [currentPhotoUrl, setCurrentPhotoUrl] = useState(player.photo_url)

  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement | null>(null)

  async function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const errMsg = validatePhotoFile(file)
    if (errMsg) {
      setError(errMsg)
      return
    }

    setError(null)
    setUploadingPhoto(true)
    try {
      const { blob } = await compressPlayerPhoto(file)
      const updated = await onReplacePhoto(player, blob)
      setCurrentPhotoUrl(updated.photo_url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to replace photo.')
    } finally {
      setUploadingPhoto(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    const trimmedAge = age.trim()
    let parsedAge: number | null = null
    if (trimmedAge !== '') {
      parsedAge = Number(trimmedAge)
      if (!Number.isInteger(parsedAge) || parsedAge < 8 || parsedAge > 75) {
        setError('Age must be between 8 and 75 (or leave blank).')
        return
      }
    }
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }

    const trimmedNum = assignedNumberInput.trim()
    let parsedAssignedNumber: number | null = null
    if (trimmedNum !== '') {
      if (!/^\d+$/.test(trimmedNum)) {
        setError('Assigned number must be a positive whole number.')
        return
      }
      parsedAssignedNumber = Number(trimmedNum)
      if (!Number.isInteger(parsedAssignedNumber) || parsedAssignedNumber < 1 || parsedAssignedNumber > 99999) {
        setError('Assigned number must be between 1 and 99999.')
        return
      }
    }

    setSaving(true)
    try {
      await onSaveDetails(player, {
        full_name: fullName.trim(),
        mobile_number: mobileNumber.trim() || null,
        age: parsedAge,
        playing_role: playingRole,
        batting_style: battingStyle,
        bowling_style: bowlingStyle,
        registration_status: status,
        assigned_number: parsedAssignedNumber,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-xl rounded-3xl border border-amber-400/30 bg-[#0B1324] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-400 hover:text-white active:scale-95"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
          Edit Player • <span className="text-amber-400">{player.registration_id}</span>
        </h3>

        {/* Photo Replacement Row */}
        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-slate-800 bg-slate-950/70 p-4">
          <PlayerAvatar
            name={player.full_name}
            photoUrl={currentPhotoUrl}
            className="h-20 w-20 rounded-xl text-2xl"
          />
          <div>
            <p className="text-xs font-semibold text-slate-300">Player Photograph</p>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png"
              onChange={handlePhotoChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileRef.current?.click()}
              className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-amber-400/20 disabled:opacity-50"
            >
              {uploadingPhoto ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Camera className="h-3.5 w-3.5" />
                  <span>Replace Photo</span>
                </>
              )}
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Mobile Number (Optional)
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder="Not provided"
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Age (Optional)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={8}
                max={75}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="—"
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Playing Role
              </label>
              <select
                value={playingRole}
                onChange={(e) => setPlayingRole(e.target.value as PlayingRole)}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
              >
                {PLAYING_ROLES.map((r) => (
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
                onChange={(e) => setBattingStyle(e.target.value as BattingStyle | 'Not Specified')}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="Not Specified">Not Specified</option>
                {BATTING_STYLES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Bowling Style
              </label>
              <select
                value={bowlingStyle}
                onChange={(e) => setBowlingStyle(e.target.value as BowlingStyle | 'Not Specified')}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="Not Specified">Not Specified</option>
                {BOWLING_STYLES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Approval Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as RegistrationStatus)}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
              >
                {REGISTRATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
              Assigned Player Number (Leave blank for Unassigned)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={99999}
              value={assignedNumberInput}
              onChange={(e) => setAssignedNumberInput(e.target.value)}
              placeholder="Unassigned"
              className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

interface DeletePlayerModalProps {
  player: Player
  onClose: () => void
  onConfirmDelete: (player: Player) => Promise<void>
}

export function DeletePlayerModal({
  player,
  onClose,
  onConfirmDelete,
}: DeletePlayerModalProps) {
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleConfirm() {
    setDeleting(true)
    setError(null)
    try {
      await onConfirmDelete(player)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete player.')
      setDeleting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-rose-500/40 bg-[#0B1324] p-6 shadow-2xl">
        <div className="flex items-center gap-3 text-rose-400">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/30">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-display text-2xl font-extrabold uppercase text-white">
              Delete Registration?
            </h3>
            <p className="text-xs text-slate-400">{player.registration_id}</p>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-300 leading-relaxed">
          Are you sure you want to permanently remove{' '}
          <strong className="text-white">{player.full_name}</strong> ({player.playing_role}) from
          MPL Season 4? This action cannot be undone.
        </p>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-300 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={handleConfirm}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-rose-500 disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            <span>Delete Player</span>
          </button>
        </div>
      </div>
    </div>
  )
}

interface AddPlayerModalProps {
  onClose: () => void
  onCreate: (input: {
    full_name: string
    playing_role: PlayingRole
    assigned_number: number | null
    mobile_number: string | null
    age: number | null
    batting_style: BattingStyle | 'Not Specified'
    bowling_style: BowlingStyle | 'Not Specified'
    registration_status: RegistrationStatus
  }) => Promise<void>
}

export function AddPlayerModal({ onClose, onCreate }: AddPlayerModalProps) {
  const [fullName, setFullName] = useState('')
  const [playingRole, setPlayingRole] = useState<PlayingRole>('Batsman')
  const [srNo, setSrNo] = useState('')
  const [mobile, setMobile] = useState('')
  const [age, setAge] = useState('')
  const [battingStyle, setBattingStyle] = useState<BattingStyle | 'Not Specified'>('Right Handed')
  const [bowlingStyle, setBowlingStyle] = useState<BowlingStyle | 'Not Specified'>('Not Specified')
  const [status, setStatus] = useState<RegistrationStatus>('Approved')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.')
      return
    }

    let parsedSr: number | null = null
    if (srNo.trim() !== '') {
      if (!/^\d+$/.test(srNo.trim())) {
        setError('Assigned Sr No must be a positive whole number.')
        return
      }
      parsedSr = Number(srNo.trim())
      if (!Number.isInteger(parsedSr) || parsedSr < 1 || parsedSr > 99999) {
        setError('Assigned Sr No must be between 1 and 99999.')
        return
      }
    }

    let parsedAge: number | null = null
    if (age.trim() !== '') {
      parsedAge = Number(age.trim())
      if (!Number.isInteger(parsedAge) || parsedAge < 8 || parsedAge > 75) {
        setError('Age must be between 8 and 75 (or leave blank).')
        return
      }
    }

    setSaving(true)
    try {
      await onCreate({
        full_name: fullName.trim(),
        playing_role: playingRole,
        assigned_number: parsedSr,
        mobile_number: mobile.trim() || null,
        age: parsedAge,
        batting_style: battingStyle,
        bowling_style: bowlingStyle,
        registration_status: status,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add player.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-xl rounded-3xl border border-amber-400/30 bg-[#0B1324] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-400 hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 className="font-display text-2xl font-extrabold uppercase tracking-wide text-white">
          Add New Player
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">
          Add a player directly to the roster and auction pool.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter player name"
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Sr No (Auto if blank)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                value={srNo}
                onChange={(e) => setSrNo(e.target.value)}
                placeholder="Auto"
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Playing Role *
              </label>
              <select
                value={playingRole}
                onChange={(e) => setPlayingRole(e.target.value as PlayingRole)}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white"
              >
                {PLAYING_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Approval Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as RegistrationStatus)}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white"
              >
                {REGISTRATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Mobile Number (Optional)
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="Optional"
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Age (Optional)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={8}
                max={75}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Optional"
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Batting Style
              </label>
              <select
                value={battingStyle}
                onChange={(e) => setBattingStyle(e.target.value as BattingStyle | 'Not Specified')}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white"
              >
                {BATTING_STYLES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
                <option value="Not Specified">Not Specified</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-300 mb-1">
                Bowling Style
              </label>
              <select
                value={bowlingStyle}
                onChange={(e) => setBowlingStyle(e.target.value as BowlingStyle | 'Not Specified')}
                className="w-full min-h-[46px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-base text-white"
              >
                <option value="Not Specified">Not Specified</option>
                {BOWLING_STYLES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>Add Player</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
