import {
  AlertCircle,
  Check,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Save,
  Settings,
  X,
} from 'lucide-react'
import { useState } from 'react'
import {
  applyFixedPurseToAllTeams,
  updateAuctionSettings,
  updateAuctionTeam,
} from '../../../lib/auctionApi'
import type { AuctionSettings, AuctionTeam } from '../../../types/auction'

interface TeamsSettingsPanelProps {
  teams: AuctionTeam[]
  settings: AuctionSettings
  onRefresh: () => Promise<void>
  onClose?: () => void
}

const PRESET_COLORS = [
  '#166534',
  '#CA8A04',
  '#16A34A',
  '#1D4ED8',
  '#E11D48',
  '#7C3AED',
  '#0891B2',
  '#EA580C',
]

export function TeamsSettingsPanel({
  teams,
  settings,
  onRefresh,
  onClose,
}: TeamsSettingsPanelProps) {
  const [teamDrafts, setTeamDrafts] = useState<
    Record<
      string,
      {
        name: string
        short_code: string
        color: string
        logo_url: string
        banner_url: string
        owner_name: string
        captain_name: string
        icon_player: string
        purse: string
      }
    >
  >({})

  const [currencyLabel, setCurrencyLabel] = useState(settings.currency_label || 'Rs.')
  const [targetSquadSize, setTargetSquadSize] = useState(
    settings.target_squad_size !== null ? String(settings.target_squad_size) : ''
  )
  const [minBidReserve, setMinBidReserve] = useState(String(settings.min_bid_reserve ?? 0))
  const [globalPurse, setGlobalPurse] = useState('3000')
  const [applyingGlobalPurse, setApplyingGlobalPurse] = useState(false)

  const [savingTeamId, setSavingTeamId] = useState<string | null>(null)
  const [confirmResetTeamId, setConfirmResetTeamId] = useState<string | null>(null)
  const [savingSettings, setSavingSettings] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function getTeamDraft(team: AuctionTeam) {
    return (
      teamDrafts[team.id] ?? {
        name: team.name,
        short_code: team.short_code,
        color: team.color,
        logo_url: team.logo_url ?? '',
        banner_url: team.banner_url ?? '',
        owner_name: team.owner_name ?? '',
        captain_name: team.captain_name ?? '',
        icon_player: team.icon_player ?? '',
        purse: team.purse !== null ? String(team.purse) : '',
      }
    )
  }

  function updateDraft(
    team: AuctionTeam,
    patch: Partial<{
      name: string
      short_code: string
      color: string
      logo_url: string
      banner_url: string
      owner_name: string
      captain_name: string
      icon_player: string
      purse: string
    }>
  ) {
    const current = getTeamDraft(team)
    setTeamDrafts((prev) => ({
      ...prev,
      [team.id]: { ...current, ...patch },
    }))
  }

  async function handleSaveTeam(team: AuctionTeam) {
    setError(null)
    setSuccess(null)
    const draft = getTeamDraft(team)

    if (draft.name.trim().length < 2) {
      setError('Team name must be at least 2 characters.')
      return
    }
    if (draft.short_code.trim().length < 1 || draft.short_code.trim().length > 6) {
      setError('Short code must be 1–6 characters (e.g. TT, 777, TF, AW).')
      return
    }

    const purseTrim = draft.purse.trim()
    let parsedPurse: number | null = null
    if (purseTrim !== '') {
      const n = Number(purseTrim)
      if (!Number.isFinite(n) || n < 0) {
        setError('Team purse must be 0 or greater (or leave blank to disable).')
        return
      }
      parsedPurse = Math.round(n)
    }

    setSavingTeamId(team.id)
    try {
      await updateAuctionTeam(team.id, {
        name: draft.name,
        short_code: draft.short_code,
        color: draft.color,
        logo_url: draft.logo_url,
        banner_url: draft.banner_url,
        owner_name: draft.owner_name,
        captain_name: draft.captain_name,
        icon_player: draft.icon_player,
        purse: parsedPurse,
      })
      await onRefresh()
      setSuccess(`Saved team "${draft.name.trim()}".`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save team.')
    } finally {
      setSavingTeamId(null)
    }
  }

  async function handleResetTeam(team: AuctionTeam) {
    setError(null)
    setSuccess(null)
    setSavingTeamId(team.id)
    try {
      await updateAuctionTeam(team.id, {
        name: `Team ${team.slot_number}`,
        short_code: `T${team.slot_number}`,
        color: team.color,
        logo_url: '',
        banner_url: '',
        owner_name: '',
        captain_name: '',
        icon_player: '',
        purse: null,
      })
      setTeamDrafts((prev) => {
        const next = { ...prev }
        delete next[team.id]
        return next
      })
      setConfirmResetTeamId(null)
      await onRefresh()
      setSuccess(`Reset Slot #${team.slot_number} back to default open slot.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset team slot.')
    } finally {
      setSavingTeamId(null)
    }
  }

  async function handleSaveSettings() {
    setError(null)
    setSuccess(null)
    const sqTrim = targetSquadSize.trim()
    let parsedSquad: number | null = null
    if (sqTrim !== '') {
      const n = Number(sqTrim)
      if (!Number.isInteger(n) || n < 1 || n > 30) {
        setError('Target squad size must be between 1 and 30 (or blank).')
        return
      }
      parsedSquad = n
    }

    const reserveNum = Number(minBidReserve || '0')
    if (!Number.isFinite(reserveNum) || reserveNum < 0) {
      setError('Min bid reserve must be 0 or greater.')
      return
    }

    setSavingSettings(true)
    try {
      await updateAuctionSettings({
        currency_label: currencyLabel || 'Rs.',
        target_squad_size: parsedSquad,
        min_bid_reserve: reserveNum,
      })
      await onRefresh()
      setSuccess('Auction settings saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save auction settings.')
    } finally {
      setSavingSettings(false)
    }
  }

  async function handleApplyGlobalPurse() {
    setError(null)
    setSuccess(null)
    const trimmed = globalPurse.trim()
    const parsed = trimmed === '' ? null : Number(trimmed)
    if (parsed !== null && (!Number.isFinite(parsed) || parsed < 0)) {
      setError('Fixed starting purse must be 0 or greater (or leave blank to clear).')
      return
    }
    setApplyingGlobalPurse(true)
    try {
      await applyFixedPurseToAllTeams(parsed)
      setTeamDrafts({})
      await onRefresh()
      setSuccess(
        parsed !== null
          ? `Applied fixed starting purse (${parsed.toLocaleString('en-IN')} ${currencyLabel}) to all teams.`
          : 'Cleared starting purse across all teams.'
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply purse to all teams.')
    } finally {
      setApplyingGlobalPurse(false)
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/45 bg-rose-950/45 px-4 py-3 text-xs sm:text-sm text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-4 py-3 text-xs sm:text-sm text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* Auction Global Settings */}
      <div className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-300 font-display text-xl font-bold uppercase">
            <Settings className="h-5 w-5" />
            <span>Team Details, Purse &amp; Currency</span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Team Editor"
              className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Currency / Points Label
            </label>
            <input
              type="text"
              value={currencyLabel}
              onChange={(e) => setCurrencyLabel(e.target.value)}
              placeholder="Rs. or Pts"
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Squad Size (Optional)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={30}
              value={targetSquadSize}
              onChange={(e) => setTargetSquadSize(e.target.value)}
              placeholder="e.g. 11"
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
              Min Reserve / Slot
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={minBidReserve}
              onChange={(e) => setMinBidReserve(e.target.value)}
              placeholder="0"
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
            />
          </div>

          <button
            type="button"
            disabled={savingSettings}
            onClick={handleSaveSettings}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            {savingSettings ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>Save Settings</span>
          </button>
        </div>

        {/* Apply Fixed Starting Purse to All Teams */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <label className="block text-[11px] font-bold uppercase text-amber-300 mb-1">
              Fixed Starting Purse for All Teams ({currencyLabel})
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={globalPurse}
              onChange={(e) => setGlobalPurse(e.target.value)}
              placeholder="Enter starting points (e.g. 3000) — spent deducts automatically"
              className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
            />
          </div>
          <button
            type="button"
            disabled={applyingGlobalPurse}
            onClick={handleApplyGlobalPurse}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {applyingGlobalPurse && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Apply Fixed Purse to All Teams</span>
          </button>
        </div>
      </div>

      {/* 8 Teams Editor */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {teams.map((team) => {
          const draft = getTeamDraft(team)
          const busy = savingTeamId === team.id
          return (
            <div
              key={team.id}
              className="rounded-2xl border border-slate-800 bg-[#080E1B] p-4 space-y-3"
              style={{ borderTopWidth: '4px', borderTopColor: draft.color }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-lg font-extrabold uppercase text-white">
                  Slot #{team.slot_number} •{' '}
                  <span style={{ color: draft.color }}>{draft.short_code}</span>
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => updateDraft(team, { color: c })}
                      className="h-6 w-6 rounded-full border border-white/25 transition-transform hover:scale-110"
                      style={{
                        backgroundColor: c,
                        outline: draft.color === c ? '2px solid #fff' : 'none',
                      }}
                      aria-label={`Select color ${c}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={draft.color}
                    onChange={(e) => updateDraft(team, { color: e.target.value })}
                    className="h-7 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                    title="Custom color"
                  />
                </div>
              </div>

              {draft.banner_url && (
                <img
                  src={draft.banner_url}
                  alt={draft.name}
                  className="h-32 w-full rounded-xl object-cover object-top border border-slate-700"
                />
              )}

              <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2.5">
                <div className="min-[360px]:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Team Name
                  </label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => updateDraft(team, { name: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Short Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={draft.short_code}
                    onChange={(e) => updateDraft(team, { short_code: e.target.value })}
                    className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base uppercase text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Owner
                  </label>
                  <input
                    type="text"
                    value={draft.owner_name}
                    onChange={(e) => updateDraft(team, { owner_name: e.target.value })}
                    placeholder="Owner name"
                    className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Captain
                  </label>
                  <input
                    type="text"
                    value={draft.captain_name}
                    onChange={(e) => updateDraft(team, { captain_name: e.target.value })}
                    placeholder="Captain name"
                    className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Icon Player
                  </label>
                  <input
                    type="text"
                    value={draft.icon_player}
                    onChange={(e) => updateDraft(team, { icon_player: e.target.value })}
                    placeholder="Icon player"
                    className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Starting Purse (Blank = off)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={draft.purse}
                    onChange={(e) => updateDraft(team, { purse: e.target.value })}
                    placeholder="Optional"
                    className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Poster Image URL
                  </label>
                  <input
                    type="text"
                    value={draft.banner_url}
                    onChange={(e) => updateDraft(team, { banner_url: e.target.value })}
                    placeholder="/teams/..."
                    className="w-full min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  type="url"
                  value={draft.logo_url}
                  onChange={(e) => updateDraft(team, { logo_url: e.target.value })}
                  placeholder="Optional Small Logo URL"
                  className="w-full sm:flex-1 min-w-0 min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white"
                />
                <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                  {confirmResetTeamId === team.id ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleResetTeam(team)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-extrabold uppercase text-white hover:bg-rose-500 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Confirm Clear</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmResetTeamId(team.id)}
                      title="Clear team details back to Open Slot"
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/20"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Clear</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSaveTeam(team)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold uppercase text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    <span>Save Team</span>
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
