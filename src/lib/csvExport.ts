import type { Player } from '../types/player'

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '')
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportPlayersToCsv(players: Player[], filenamePrefix = 'mpl-season-4-players') {
  const headers = [
    'Registration ID',
    'Assigned Number',
    'Full Name',
    'Mobile Number',
    'Age',
    'Playing Role',
    'Batting Style',
    'Bowling Style',
    'Approval Status',
    'Photo URL',
    'Registered At',
  ]

  const rows = players.map((p) => [
    p.registration_id,
    p.assigned_number !== null ? `#${p.assigned_number}` : 'Unassigned',
    p.full_name,
    p.mobile_number ?? 'Not provided',
    p.age !== null ? p.age : '—',
    p.playing_role,
    p.batting_style,
    p.bowling_style,
    p.registration_status,
    p.photo_url,
    new Date(p.created_at).toLocaleString(),
  ])

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
