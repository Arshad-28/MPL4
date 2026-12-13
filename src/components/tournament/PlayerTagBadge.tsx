import { Crown, Hand, Shield, Star } from 'lucide-react'
import type { PlayerTag } from '../../types/tournament'

const TAG_CONFIG: Record<
  PlayerTag,
  {
    label: string
    shortLabel: string
    style: { backgroundColor: string; color: string; borderColor: string }
    icon: typeof Crown
  }
> = {
  C: {
    label: 'Captain',
    shortLabel: 'C',
    style: {
      backgroundColor: 'var(--accent-soft)',
      color: 'var(--accent)',
      borderColor: 'var(--accent)',
    },
    icon: Shield,
  },
  VC: {
    label: 'Vice-Captain',
    shortLabel: 'VC',
    style: {
      backgroundColor: 'var(--accent-soft)',
      color: 'var(--accent)',
      borderColor: 'var(--accent)',
    },
    icon: Star,
  },
  Owner: {
    label: 'Owner',
    shortLabel: 'OWNER',
    style: {
      backgroundColor: 'var(--surface-2)',
      color: 'var(--text)',
      borderColor: 'var(--border)',
    },
    icon: Crown,
  },
  WK: {
    label: 'Wicket-Keeper',
    shortLabel: 'WK',
    style: {
      backgroundColor: 'var(--primary-soft)',
      color: 'var(--primary)',
      borderColor: 'var(--primary)',
    },
    icon: Hand,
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
    <div className="inline-flex flex-wrap items-center gap-1.5">
      {tags.map((tag) => {
        const cfg = TAG_CONFIG[tag]
        if (!cfg) return null
        const Icon = cfg.icon
        return (
          <span
            key={tag}
            title={cfg.label}
            style={cfg.style}
            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider"
          >
            <Icon className="h-3 w-3 shrink-0" />
            <span>{compact ? cfg.shortLabel : cfg.label}</span>
          </span>
        )
      })}
    </div>
  )
}
