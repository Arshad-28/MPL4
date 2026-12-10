import { ArrowLeft, Check, Share2, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { PlayerAvatar } from '../../components/admin/PlayerAvatar'
import { AuctionSubNav } from '../../components/auction/AuctionSubNav'
import { useLiveAuction } from '../../hooks/useLiveAuction'
import { formatAuctionAmount } from '../../lib/formatters'

export function AuctionTeamDetailPage() {
  const { teamId } = useParams<{ teamId: string }>()
  const { teamSummaries, settings, loading, error, liveState, refresh } = useLiveAuction()
  const [copied, setCopied] = useState(false)

  const summary = teamSummaries.find((s) => s.team.id === teamId) ?? null

  async function handleShare() {
    const url = window.location.href
    try {
      if (navigator.share && summary) {
        await navigator.share({
          title: `${summary.team.name} – MPL Season 4 Squad`,
          url,
        })
        return
      }
    } catch {
      // Fallback to clipboard copy
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Ignore if clipboard blocked
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-3.5 py-6 min-[480px]:px-5 sm:px-6 space-y-6">
      <AuctionSubNav liveState={liveState} onRefresh={refresh} loading={loading} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/auction/teams"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All 8 Teams</span>
        </Link>

        {summary && (
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold uppercase text-slate-950 hover:bg-amber-300"
          >
            {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            <span>{copied ? 'Link Copied!' : 'Share Team Link'}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-3xl bg-slate-900/70 animate-pulse border border-slate-800" />
      ) : !summary ? (
        <div className="rounded-3xl border border-slate-800 bg-[#0B1324] p-10 text-center">
          <p className="text-base font-bold text-slate-300">Team not found.</p>
          <Link
            to="/auction/teams"
            className="mt-4 inline-block rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-extrabold uppercase text-slate-950"
          >
            Back to Teams
          </Link>
        </div>
      ) : (
        <>
          {/* Team Banner */}
          <section
            className="overflow-hidden rounded-3xl border border-slate-800 bg-[#0B1324] shadow-2xl"
            style={{
              borderTopWidth: '8px',
              borderTopColor: summary.team.color,
            }}
          >
            {summary.team.banner_url && (
              <div className="max-h-[420px] w-full overflow-hidden bg-slate-950 border-b border-slate-800">
                <img
                  src={summary.team.banner_url}
                  alt={summary.team.name}
                  className="w-full h-full max-h-[420px] object-contain mx-auto"
                />
              </div>
            )}

            <div className="p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {summary.team.logo_url ? (
                  <img
                    src={summary.team.logo_url}
                    alt={summary.team.name}
                    className="h-16 w-16 rounded-2xl object-cover border border-white/25"
                  />
                ) : (
                  <span
                    className="inline-flex h-16 min-w-[64px] items-center justify-center rounded-2xl px-3 font-display text-2xl font-extrabold text-white shadow-lg"
                    style={{ backgroundColor: summary.team.color }}
                  >
                    {summary.team.short_code}
                  </span>
                )}
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase text-white">
                    {summary.team.name}
                  </h1>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-300">
                    <span>
                      Owner:{' '}
                      <strong className="text-white">
                        {summary.team.owner_name || 'TBA'}
                      </strong>
                    </span>
                    <span>
                      Captain:{' '}
                      <strong className="text-amber-300">
                        {summary.team.captain_name || 'TBA'}
                      </strong>
                    </span>
                    <span>
                      Icon:{' '}
                      <strong className="text-emerald-300">
                        {summary.team.icon_player || 'TBA'}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Players Bought</p>
                  <p className="font-display text-2xl font-extrabold text-white flex items-center gap-1.5">
                    <Users className="h-4 w-4 text-amber-400" />
                    {summary.playersBought}
                  </p>
                </div>
                {summary.team.purse !== null && (
                  <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-2.5">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Starting Purse</p>
                    <p className="font-display text-2xl font-extrabold text-slate-200">
                      {formatAuctionAmount(summary.team.purse, settings.currency_label)}
                    </p>
                  </div>
                )}
                <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Total Spent</p>
                  <p className="font-display text-2xl font-extrabold text-amber-300">
                    {formatAuctionAmount(summary.totalSpent, settings.currency_label)}
                  </p>
                </div>
                {summary.remainingPurse !== null && (
                  <div
                    className={`rounded-2xl border px-4 py-2.5 ${
                      summary.remainingPurse < 0
                        ? 'border-rose-500/40 bg-rose-500/15'
                        : 'border-emerald-500/35 bg-emerald-500/10'
                    }`}
                  >
                    <p
                      className={`text-[10px] font-bold uppercase ${
                        summary.remainingPurse < 0 ? 'text-rose-300' : 'text-emerald-300'
                      }`}
                    >
                      Purse Left
                    </p>
                    <p className="font-display text-2xl font-extrabold text-white">
                      {formatAuctionAmount(summary.remainingPurse, settings.currency_label)}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Squad List (Captain + Icon + Auction Bought Players) */}
          {(() => {
            const retainedMembers = [
              summary.team.captain_name
                ? {
                    key: 'captain',
                    roleBadge: 'CAPTAIN',
                    name: summary.team.captain_name,
                    badgeClass:
                      'border-amber-400/50 bg-amber-400/15 text-amber-300',
                  }
                : null,
              summary.team.icon_player
                ? {
                    key: 'icon',
                    roleBadge: 'ICON PLAYER',
                    name: summary.team.icon_player,
                    badgeClass:
                      'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
                  }
                : null,
            ].filter(Boolean) as {
              key: string
              roleBadge: string
              name: string
              badgeClass: string
            }[]

            const totalSquadCount = retainedMembers.length + summary.squad.length

            return (
              <section className="rounded-3xl border border-slate-800 bg-[#0B1324] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-extrabold uppercase text-white">
                    Team Squad ({totalSquadCount})
                  </h2>
                  {retainedMembers.length > 0 && (
                    <span className="text-xs text-slate-400">
                      {retainedMembers.length} Retained (Captain / Icon) •{' '}
                      {summary.squad.length} Bought in Auction
                    </span>
                  )}
                </div>

                {totalSquadCount === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-950/50 py-12 text-center text-sm text-slate-400">
                    No players in {summary.team.name}&apos;s squad yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {retainedMembers.map((member) => (
                      <div
                        key={member.key}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-[#0D1830] p-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar
                            name={member.name}
                            photoUrl=""
                            className="h-12 w-12 rounded-xl text-base"
                          />
                          <div className="min-w-0">
                            <span
                              className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${member.badgeClass}`}
                            >
                              {member.roleBadge}
                            </span>
                            <p className="mt-0.5 font-bold text-white truncate">
                              {member.name}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-400 shrink-0">
                          Retained
                        </span>
                      </div>
                    ))}

                    {summary.squad.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#080E1B] p-3.5"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar
                            name={p.full_name}
                            photoUrl={p.photo_url}
                            className="h-12 w-12 rounded-xl text-base"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-amber-300">
                              SR #{p.sr_no} • {p.playing_role}
                            </p>
                            <p className="font-bold text-white truncate">{p.full_name}</p>
                          </div>
                        </div>
                        <span className="font-display text-xl font-extrabold text-emerald-300 shrink-0">
                          {formatAuctionAmount(p.price, settings.currency_label)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )
          })()}
        </>
      )}
    </div>
  )
}
