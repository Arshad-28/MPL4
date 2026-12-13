import { Crown, Shield, Star, UserCheck } from 'lucide-react'
import type { PlayerTag } from '../../types/tournament'

const TAG_CONFIG: Record<
  PlayerTag,
  { label: string; shortLabel: string; className: string; icon: typeof Crown }
> = {
  C: {
    label: 'Captain',
    shortLabel: 'C',
    className: 'border-amber-400/60 bg-amber-400/20 text-amber-300',
    icon: Crown,
  },
  VC: {
    label: 'Vice-Captain',
    shortLabel: 'VC',
    className: 'border-sky-400/55 bg-sky-500/20 text-sky-300',
    icon: Star,
  },
  Owner: {
    label: 'Owner',
    shortLabel: 'OWNER',
    className: 'border-purple-400/55 bg-purple-500/20 text-purple-200',
    icon: UserCheck,
  },
  WK: {
    label: 'Wicket-Keeper',
    shortLabel: 'WK',
    className: 'border-emerald-400/55 bg-emerald-500/20 text-emerald-300',
    icon: Shield,
  },
}

export function PlayerTagBadges({
  tags,
  compact = false,
}: {
  tags: PlayerTag[]
  compact?: boolean
}) {
  if (!tags || tags.length === 0) return null
  return (
    <div className="inline-flex flex-wrap items-center gap-1">
      {tags.map((tag) => {
        const cfg = TAG_CONFIG[tag]
        if (!cfg) return null
        const Icon = cfg.icon
        return (
          <span
            key={tag}
            title={cfg.label}
            className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${cfg.className}`}
          >
            <Icon className="h-3 w-3 shrink-0" />
            <span>{compact ? cfg.shortLabel : cfg.label}</span>
          </span>
        )
      })}
    </div>
  )
}
