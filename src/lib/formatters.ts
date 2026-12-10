/**
 * Formats numbers using the Indian numbering system (e.g. 1,25,000)
 * with either a prefix currency (Rs. 1,25,000) or suffix points label (1,25,000 Pts).
 */
export function formatAuctionAmount(amount: number, currencyLabel = 'Rs.'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  const formatted = new Intl.NumberFormat('en-IN').format(safe)
  const label = (currencyLabel || 'Rs.').trim()

  const lower = label.toLowerCase()
  if (lower === 'pts' || lower === 'points' || lower === 'pt') {
    return `${formatted} ${label}`
  }
  return `${label} ${formatted}`
}
