import {
  AlertCircle,
  CheckCircle2,
  Database,
  History,
  Loader2,
  Save,
  Settings,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  adminClearDemoTournament,
  adminFetchAuditLog,
  adminLoadDemoTournament,
  adminUpdateTournamentSettings,
} from '../../lib/api'
import type { OrganiserAuditEntry, TournamentSettings } from '../../types/tournament'

interface SettingsDemoAuditPanelProps {
  settings: TournamentSettings
  hasDemoData: boolean
  onRefresh: () => Promise<void>
}

export function SettingsDemoAuditPanel({
  settings,
  hasDemoData,
  onRefresh,
}: SettingsDemoAuditPanelProps) {
  const [form, setForm] = useState({
    tournament_name: settings.tournament_name,
    overs_per_innings: String(settings.overs_per_innings),
    wide_runs: String(settings.wide_runs),
    noball_runs: String(settings.noball_runs),
    free_hit_on_noball: settings.free_hit_on_noball,
    max_overs_per_bowler:
      settings.max_overs_per_bowler !== null ? String(settings.max_overs_per_bowler) : '',
    points_win: String(settings.points_win),
    points_tie: String(settings.points_tie),
    points_nr: String(settings.points_nr),
    min_sr_balls: String(settings.min_sr_balls),
    min_econ_overs: String(settings.min_econ_overs),
  })

  const [saving, setSaving] = useState(false)
  const [demoBusy, setDemoBusy] = useState<'load' | 'clear' | null>(null)
  const [logs, setLogs] = useState<OrganiserAuditEntry[]>([])
  const [loadingLogs, setLoadingLogs] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true)
    try {
      const data = await adminFetchAuditLog(50)
      setLogs(data)
    } catch {
      // Ignore if audit log isn't created yet
    } finally {
      setLoadingLogs(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    adminFetchAuditLog(50)
      .then((data) => {
        if (active) setLogs(data)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  async function handleSaveSettings() {
    setSaving(true)
    setError(null)
    setSuccess(null)
    try {
      await adminUpdateTournamentSettings({
        tournament_name: form.tournament_name.trim() || 'MPL SEASON 4 – KODLIPETE',
        overs_per_innings: Math.max(1, Number(form.overs_per_innings) || 8),
        wide_runs: Math.max(0, Number(form.wide_runs) || 0),
        noball_runs: Math.max(0, Number(form.noball_runs) || 0),
        free_hit_on_noball: form.free_hit_on_noball,
        max_overs_per_bowler: form.max_overs_per_bowler.trim()
          ? Math.max(1, Number(form.max_overs_per_bowler))
          : null,
        points_win: Math.max(0, Number(form.points_win) || 2),
        points_tie: Math.max(0, Number(form.points_tie) || 1),
        points_nr: Math.max(0, Number(form.points_nr) || 1),
        min_sr_balls: Math.max(1, Number(form.min_sr_balls) || 10),
        min_econ_overs: Math.max(1, Number(form.min_econ_overs) || 2),
      })
      await onRefresh()
      setSuccess('Tournament rules & scoring settings saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.')
    } finally {
      setSaving(false)
    }
  }

  async function handleLoadDemo() {
    setDemoBusy('load')
    setError(null)
    setSuccess(null)
    try {
      await adminLoadDemoTournament()
      await Promise.all([onRefresh(), loadLogs()])
      setSuccess('Demo tournament loaded (demo players, completed match, live match & upcoming match).')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load demo tournament.')
    } finally {
      setDemoBusy(null)
    }
  }

  async function handleClearDemo() {
    setDemoBusy('clear')
    setError(null)
    setSuccess(null)
    try {
      await adminClearDemoTournament()
      await Promise.all([onRefresh(), loadLogs()])
      setSuccess('All demo tournament records cleared cleanly. Real teams & matches untouched.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear demo data.')
    } finally {
      setDemoBusy(null)
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          className="ds-card px-4 py-3 flex items-start gap-2 ds-small"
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
      {success && (
        <div
          className="ds-card px-4 py-3 flex items-start gap-2 ds-small"
          style={{
            borderColor: 'var(--primary)',
            backgroundColor: 'var(--primary-soft)',
            color: 'var(--primary)',
          }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {/* Demo Mode Box */}
      <section className="ds-card p-4 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
              <Database className="h-5 w-5" style={{ color: 'var(--accent)' }} />
              <span>Demo Tournament Sandbox</span>
            </h2>
            <p className="ds-small text-[var(--text-muted)]">
              Load realistic demo squads &amp; live matches for testing tonight. Clearing demo data
              never touches your real teams, players, or matches.
            </p>
          </div>
          {hasDemoData && (
            <span
              className="rounded-full border px-3 py-1 text-[11px] font-bold uppercase"
              style={{
                borderColor: 'var(--accent)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              Demo Active
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={demoBusy !== null}
            onClick={handleLoadDemo}
            className="ds-btn ds-btn-secondary uppercase"
          >
            {demoBusy === 'load' && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Load Demo Tournament</span>
          </button>

          <button
            type="button"
            disabled={demoBusy !== null}
            onClick={handleClearDemo}
            className="ds-btn ds-btn-danger uppercase"
          >
            {demoBusy === 'clear' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            <span>Clear Demo Data</span>
          </button>
        </div>
      </section>

      {/* Tournament Scoring Rules */}
      <section className="ds-card p-4 sm:p-6 space-y-4">
        <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
          <Settings className="h-5 w-5" style={{ color: 'var(--accent)' }} />
          <span>Tournament Rules &amp; Settings</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-3">
            <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
              Tournament Title
            </label>
            <input
              type="text"
              value={form.tournament_name}
              onChange={(e) => setForm((f) => ({ ...f, tournament_name: e.target.value }))}
              className="ds-input"
            />
          </div>
          {[
            ['Default Overs / Innings', 'overs_per_innings'],
            ['Wide Extra Runs', 'wide_runs'],
            ['No-Ball Extra Runs', 'noball_runs'],
            ['Max Overs / Bowler (blank = auto)', 'max_overs_per_bowler'],
            ['Win Points', 'points_win'],
            ['Tie Points', 'points_tie'],
            ['No Result Points', 'points_nr'],
            ['Min Balls for Best SR', 'min_sr_balls'],
            ['Min Overs for Best Econ', 'min_econ_overs'],
          ].map(([label, key]) => (
            <div key={key}>
              <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
                {label}
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={form[key as keyof typeof form] as string}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                className="ds-input tabular-nums"
              />
            </div>
          ))}
        </div>

        <label className="inline-flex items-center gap-2.5 text-base font-medium text-[var(--text)] cursor-pointer">
          <input
            type="checkbox"
            checked={form.free_hit_on_noball}
            onChange={(e) => setForm((f) => ({ ...f, free_hit_on_noball: e.target.checked }))}
            className="h-5 w-5"
            style={{ accentColor: 'var(--primary)' }}
          />
          <span>Award Free Hit after every No-Ball</span>
        </label>

        <div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveSettings}
            className="ds-btn ds-btn-primary w-full sm:w-auto uppercase"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>Save Rules</span>
          </button>
        </div>
      </section>

      {/* Organiser Audit Log */}
      <section className="ds-card p-4 sm:p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3
            className="ds-section-title flex items-center gap-2"
            style={{ color: 'var(--accent)' }}
          >
            <History className="h-5 w-5" />
            <span>Organiser Audit Log</span>
          </h3>
          <button
            type="button"
            onClick={loadLogs}
            className="ds-small font-bold hover:underline"
            style={{ color: 'var(--primary)' }}
          >
            {loadingLogs ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {logs.length === 0 ? (
          <p className="py-4 text-center ds-small text-[var(--text-muted)]">No audit entries yet.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border)] ds-small tabular-nums">
            {logs.map((l) => (
              <div key={l.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span
                    className="rounded px-2 py-0.5 font-mono text-[11px] font-bold mr-2"
                    style={{
                      backgroundColor: 'var(--surface-2)',
                      color: 'var(--accent)',
                    }}
                  >
                    {l.action}
                  </span>
                  <span className="text-[var(--text)] font-semibold">{l.entity_type}</span>
                  <span className="text-[var(--text-muted)] ml-2">by {l.actor}</span>
                </div>
                <span className="text-[var(--text-muted)]">
                  {new Date(l.created_at).toLocaleTimeString('en-IN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
