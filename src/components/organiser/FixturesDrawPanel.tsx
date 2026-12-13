import {
  AlertCircle,
  Check,
  CheckCircle2,
  Dices,
  Loader2,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  adminAddKnockoutFixture,
  adminDeleteFixture,
  adminSaveLeagueFixtures,
  adminUpdateFixtureDetails,
} from '../../lib/api'
import { type PointsTableRow } from '../../lib/cricketEngine'
import { type GeneratedFixtureDraft, drawRandomFixtures } from '../../lib/fixtureDraw'
import type {
  FixtureStage,
  TournamentFixture,
  TournamentSettings,
  TournamentTeam,
} from '../../types/tournament'

interface FixturesDrawPanelProps {
  teams: TournamentTeam[]
  fixtures: TournamentFixture[]
  settings: TournamentSettings
  pointsTable: PointsTableRow[]
  onRefresh: () => Promise<void>
}

export function FixturesDrawPanel({
  teams,
  fixtures,
  settings,
  pointsTable,
  onRefresh,
}: FixturesDrawPanelProps) {
  const realTeams = useMemo(() => teams.filter((t) => !t.is_demo), [teams])
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams])

  const [drawMode, setDrawMode] = useState<'single' | 'double'>('single')
  const [defaultDate, setDefaultDate] = useState('')
  const [defaultTime, setDefaultTime] = useState('')
  const [defaultVenue, setDefaultVenue] = useState('Kodlipete Main Ground')

  const [drafts, setDrafts] = useState<
    (GeneratedFixtureDraft & { match_date: string; match_time: string; venue: string })[]
  >([])
  const [rollingDice, setRollingDice] = useState(false)
  const [revealedCount, setRevealedCount] = useState(0)
  const [savingDraw, setSavingDraw] = useState(false)

  // Knockout creator
  const [koStage, setKoStage] = useState<FixtureStage>('semi_final')
  const [koTeamA, setKoTeamA] = useState('')
  const [koTeamB, setKoTeamB] = useState('')
  const [koDate, setKoDate] = useState('')
  const [koTime, setKoTime] = useState('')
  const [koVenue, setKoVenue] = useState('Kodlipete Main Ground')
  const [addingKo, setAddingKo] = useState(false)

  const [editingFixtureId, setEditingFixtureId] = useState<string | null>(null)
  const [editDate, setEditDate] = useState('')
  const [editTime, setEditTime] = useState('')
  const [editVenue, setEditVenue] = useState('')

  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  function handleRollDice() {
    setError(null)
    setSuccess(null)
    if (settings.fixtures_locked) {
      setError('Fixtures are locked because the first match has already started.')
      return
    }
    if (realTeams.length < 2) {
      setError('At least 2 teams are needed to draw fixtures.')
      return
    }

    setRollingDice(true)
    setRevealedCount(0)

    const generated = drawRandomFixtures(realTeams, drawMode).map((d) => ({
      ...d,
      match_date: defaultDate,
      match_time: defaultTime,
      venue: defaultVenue.trim() || 'Kodlipete Main Ground',
    }))

    setDrafts(generated)

    // Animated match-by-match dice reveal
    window.setTimeout(() => {
      setRollingDice(false)
      let count = 0
      const interval = window.setInterval(() => {
        count += 1
        setRevealedCount(count)
        if (count >= generated.length) {
          window.clearInterval(interval)
        }
      }, 90)
    }, 650)
  }

  async function handleSaveDraw() {
    if (drafts.length === 0) return
    setSavingDraw(true)
    setError(null)
    setSuccess(null)
    try {
      await adminSaveLeagueFixtures(drafts)
      await onRefresh()
      setDrafts([])
      setSuccess(`Saved ${drafts.length} randomized fixtures to tournament schedule!`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save drawn fixtures.')
    } finally {
      setSavingDraw(false)
    }
  }

  async function handleAddKnockout() {
    setError(null)
    setSuccess(null)
    if (!koTeamA || !koTeamB || koTeamA === koTeamB) {
      setError('Pick two different teams for the knockout match.')
      return
    }
    setAddingKo(true)
    try {
      const nextNo =
        fixtures.length > 0 ? Math.max(...fixtures.map((f) => f.match_no)) + 1 : 1
      await adminAddKnockoutFixture({
        match_no: nextNo,
        stage: koStage,
        team_a_id: koTeamA,
        team_b_id: koTeamB,
        match_date: koDate,
        match_time: koTime,
        venue: koVenue.trim() || 'Kodlipete Main Ground',
      })
      await onRefresh()
      setSuccess(`Added ${koStage.replace('_', ' ')} Match #${nextNo}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add knockout match.')
    } finally {
      setAddingKo(false)
    }
  }

  async function handleSaveFixtureMeta(fixtureId: string) {
    setError(null)
    try {
      await adminUpdateFixtureDetails(fixtureId, {
        match_date: editDate,
        match_time: editTime,
        venue: editVenue,
      })
      setEditingFixtureId(null)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update fixture.')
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

      {/* Random Dice Draw Box */}
      <section className="ds-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="ds-section-title text-[var(--text)] flex items-center gap-2">
              <Dices
                className={`h-6 w-6 ${rollingDice ? 'animate-spin' : ''}`}
                style={{ color: 'var(--accent)' }}
              />
              <span>Random Fixture Dice Draw</span>
            </h2>
            <p className="ds-small text-[var(--text-muted)]">
              No repetition, avoids back-to-back matches. Locks automatically once Match #1 starts.
            </p>
          </div>
          {settings.fixtures_locked && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase"
              style={{
                borderColor: 'var(--live)',
                backgroundColor: 'var(--live-soft)',
                color: 'var(--live)',
              }}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>League Draw Locked</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
              Format
            </label>
            <select
              value={drawMode}
              disabled={settings.fixtures_locked}
              onChange={(e) => setDrawMode(e.target.value as 'single' | 'double')}
              className="ds-input"
            >
              <option value="single">Single Round-Robin</option>
              <option value="double">Double Round-Robin</option>
            </select>
          </div>
          <div>
            <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
              Default Date
            </label>
            <input
              type="text"
              value={defaultDate}
              onChange={(e) => setDefaultDate(e.target.value)}
              placeholder="e.g. Sunday"
              className="ds-input"
            />
          </div>
          <div>
            <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
              Start Time
            </label>
            <input
              type="text"
              value={defaultTime}
              onChange={(e) => setDefaultTime(e.target.value)}
              placeholder="e.g. 09:00 AM"
              className="ds-input"
            />
          </div>
          <div>
            <label className="block ds-small font-semibold uppercase text-[var(--text-muted)] mb-1">
              Venue
            </label>
            <input
              type="text"
              value={defaultVenue}
              onChange={(e) => setDefaultVenue(e.target.value)}
              className="ds-input"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={rollingDice || settings.fixtures_locked}
            onClick={handleRollDice}
            className="ds-btn ds-btn-primary w-full sm:w-auto uppercase"
          >
            <Dices className={`h-4 w-4 ${rollingDice ? 'animate-spin' : ''}`} />
            <span>
              {rollingDice
                ? 'Rolling Dice...'
                : drafts.length > 0
                  ? 'Re-Roll Draw'
                  : 'Roll Dice & Draw Fixtures'}
            </span>
          </button>

          {drafts.length > 0 && !rollingDice && (
            <button
              type="button"
              disabled={savingDraw}
              onClick={handleSaveDraw}
              className="ds-btn w-full sm:w-auto uppercase"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--on-accent)' }}
            >
              {savingDraw ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              <span>Save {drafts.length} Fixtures</span>
            </button>
          )}
        </div>

        {/* Animated Reveal Preview */}
        {drafts.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-[var(--border)]">
            <p className="ds-small font-bold uppercase" style={{ color: 'var(--accent)' }}>
              Drawn Preview ({Math.min(revealedCount, drafts.length)}/{drafts.length})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto pr-1 tabular-nums">
              {drafts.slice(0, revealedCount).map((d) => {
                const tA = teamMap.get(d.team_a_id)
                const tB = teamMap.get(d.team_b_id)
                return (
                  <div
                    key={d.match_no}
                    className="animate-celebrate-in ds-card-raised px-3.5 py-2.5 flex items-center justify-between gap-2 ds-small"
                  >
                    <span className="font-mono font-bold" style={{ color: 'var(--accent)' }}>
                      #{d.match_no}
                    </span>
                    <span className="font-semibold text-[var(--text)] truncate">
                      {tA?.name} <span className="text-[var(--text-muted)]">vs</span> {tB?.name}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                      Rd {d.round_no}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {/* Add Knockout Matches */}
      <section className="ds-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="ds-section-title text-[var(--text)]">
              Add Knockout Match (Semi-Final / Final)
            </h3>
            <p className="ds-small text-[var(--text-muted)]">
              Pick qualifiers directly or prefill Top 1 vs 4 / Top 2 vs 3 from Points Table.
            </p>
          </div>
          {pointsTable.length >= 4 && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setKoStage('semi_final')
                  setKoTeamA(pointsTable[0].team.id)
                  setKoTeamB(pointsTable[3].team.id)
                }}
                className="ds-btn ds-btn-secondary min-h-[40px] px-3 ds-small"
                style={{ color: 'var(--accent)' }}
              >
                #1 vs #4
              </button>
              <button
                type="button"
                onClick={() => {
                  setKoStage('semi_final')
                  setKoTeamA(pointsTable[1].team.id)
                  setKoTeamB(pointsTable[2].team.id)
                }}
                className="ds-btn ds-btn-secondary min-h-[40px] px-3 ds-small"
                style={{ color: 'var(--accent)' }}
              >
                #2 vs #3
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={koStage}
            onChange={(e) => setKoStage(e.target.value as FixtureStage)}
            className="ds-input"
          >
            <option value="semi_final">Semi-Final</option>
            <option value="final">Final</option>
            <option value="eliminator">Eliminator</option>
            <option value="quarter_final">Quarter-Final</option>
          </select>

          <select
            value={koTeamA}
            onChange={(e) => setKoTeamA(e.target.value)}
            className="ds-input"
          >
            <option value="">Select Team A...</option>
            {realTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={koTeamB}
            onChange={(e) => setKoTeamB(e.target.value)}
            className="ds-input"
          >
            <option value="">Select Team B...</option>
            {realTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            value={koDate}
            onChange={(e) => setKoDate(e.target.value)}
            placeholder="Date"
            className="ds-input"
          />
          <input
            type="text"
            value={koTime}
            onChange={(e) => setKoTime(e.target.value)}
            placeholder="Time"
            className="ds-input"
          />
          <input
            type="text"
            value={koVenue}
            onChange={(e) => setKoVenue(e.target.value)}
            placeholder="Venue"
            className="ds-input"
          />
          <button
            type="button"
            disabled={addingKo}
            onClick={handleAddKnockout}
            className="ds-btn ds-btn-primary uppercase"
          >
            <Plus className="h-4 w-4" />
            <span>Add Knockout</span>
          </button>
        </div>
      </section>

      {/* Saved Fixtures List (Editable Date/Time/Venue) */}
      <section className="ds-card p-4 sm:p-6 space-y-3">
        <h3 className="ds-section-title text-[var(--text)]">
          Saved Fixtures ({fixtures.length})
        </h3>
        {fixtures.length === 0 ? (
          <p className="py-6 text-center ds-small text-[var(--text-muted)]">
            No fixtures saved yet. Roll the dice above to generate matches.
          </p>
        ) : (
          <div className="space-y-2.5 tabular-nums">
            {fixtures.map((f) => {
              const tA = teamMap.get(f.team_a_id)
              const tB = teamMap.get(f.team_b_id)
              const isEditing = editingFixtureId === f.id
              return (
                <div key={f.id} className="ds-card-raised p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span
                        className="text-xs font-bold uppercase mr-2"
                        style={{ color: 'var(--accent)' }}
                      >
                        #{f.match_no} • {f.stage.replace('_', ' ')} {f.is_demo ? '• DEMO' : ''}
                      </span>
                      <p className="font-semibold text-base text-[var(--text)]">
                        {tA?.name} <span className="text-[var(--text-muted)]">vs</span> {tB?.name}
                      </p>
                      <p className="ds-small text-[var(--text-muted)]">
                        {f.match_date || 'Date TBA'} {f.match_time} • {f.venue} •{' '}
                        <strong className="uppercase">{f.status}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditing) {
                            setEditingFixtureId(null)
                          } else {
                            setEditingFixtureId(f.id)
                            setEditDate(f.match_date)
                            setEditTime(f.match_time)
                            setEditVenue(f.venue)
                          }
                        }}
                        className="ds-btn ds-btn-secondary min-h-[44px] px-3 ds-small"
                        style={{ color: 'var(--accent)' }}
                      >
                        {isEditing ? 'Cancel' : 'Edit Slot'}
                      </button>
                      {f.status === 'scheduled' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await adminDeleteFixture(f.id)
                            await onRefresh()
                          }}
                          className="ds-btn ds-btn-secondary min-h-[44px] min-w-[44px] px-0"
                          style={{ color: 'var(--live)' }}
                          aria-label="Delete fixture"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border)]">
                      <input
                        type="text"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        placeholder="Date"
                        className="ds-input"
                      />
                      <input
                        type="text"
                        value={editTime}
                        onChange={(e) => setEditTime(e.target.value)}
                        placeholder="Time"
                        className="ds-input"
                      />
                      <input
                        type="text"
                        value={editVenue}
                        onChange={(e) => setEditVenue(e.target.value)}
                        placeholder="Venue"
                        className="ds-input"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveFixtureMeta(f.id)}
                        className="ds-btn ds-btn-primary uppercase"
                      >
                        Save Details
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
