import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { formatAuctionAmount } from './formatters'
import type { EnrichedAuctionPlayer, TeamSummary } from '../types/auction'

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '')
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function exportAuctionSquadsCsv(
  teamSummaries: TeamSummary[],
  unsoldPlayers: EnrichedAuctionPlayer[],
  currencyLabel: string
) {
  const headers = [
    'Team Name',
    'Short Code',
    'Sr No',
    'Player Name',
    'Playing Role',
    'Status',
    `Price (${currencyLabel})`,
  ]

  const rows: (string | number)[][] = []
  for (const summary of teamSummaries) {
    for (const p of summary.squad) {
      rows.push([
        summary.team.name,
        summary.team.short_code,
        p.sr_no,
        p.full_name,
        p.playing_role,
        'SOLD',
        p.price,
      ])
    }
  }
  for (const u of unsoldPlayers) {
    rows.push(['—', '—', u.sr_no, u.full_name, u.playing_role, 'UNSOLD', 0])
  }

  const csvContent =
    '\uFEFF' +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `mpl-season-4-auction-results-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function generateTeamWiseAuctionPdf(
  teamSummaries: TeamSummary[],
  unsoldPlayers: EnrichedAuctionPlayer[],
  currencyLabel: string
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const generatedLabel = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  const drawHeader = () => {
    doc.setFillColor(10, 18, 38)
    doc.rect(0, 0, pageWidth, 24, 'F')
    doc.setFillColor(245, 183, 0)
    doc.rect(0, 24, pageWidth, 1.2, 'F')

    doc.setTextColor(245, 183, 0)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text(
      'MPL SEASON 4 KODLIPETE – TEAM-WISE AUCTION SQUAD RESULTS',
      pageWidth / 2,
      10,
      { align: 'center' }
    )
    doc.setTextColor(203, 213, 225)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.text(`Muslim Premier League • Generated: ${generatedLabel}`, pageWidth / 2, 18, {
      align: 'center',
    })
  }

  let currentY = 31

  for (let i = 0; i < teamSummaries.length; i++) {
    const summary = teamSummaries[i]
    if (i > 0 && currentY > pageHeight - 55) {
      doc.addPage()
      currentY = 31
    }

    // Team Header Strip
    doc.setFillColor(16, 27, 51)
    doc.roundedRect(12, currentY, pageWidth - 24, 13, 1.5, 1.5, 'F')
    doc.setFillColor(245, 183, 0)
    doc.rect(12, currentY, 3, 13, 'F')

    const leadership = [
      summary.team.owner_name ? `Owner: ${summary.team.owner_name}` : '',
      summary.team.captain_name ? `Captain: ${summary.team.captain_name}` : '',
      summary.team.icon_player ? `Icon: ${summary.team.icon_player}` : '',
    ]
      .filter(Boolean)
      .join('  |  ')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(255, 255, 255)
    doc.text(
      `${summary.team.name} (${summary.team.short_code})${leadership ? `  •  ${leadership}` : ''}`,
      18,
      currentY + 5.5
    )

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(245, 183, 0)
    const purseText =
      summary.remainingPurse !== null
        ? `Players: ${summary.playersBought}  |  Spent: ${formatAuctionAmount(
            summary.totalSpent,
            currencyLabel
          )}  |  Remaining: ${formatAuctionAmount(summary.remainingPurse, currencyLabel)}`
        : `Players: ${summary.playersBought}  |  Total Spent: ${formatAuctionAmount(
            summary.totalSpent,
            currencyLabel
          )}`
    doc.text(purseText, 18, currentY + 10.5)

    currentY += 15

    const retainedRows: string[][] = []
    if (summary.team.captain_name) {
      retainedRows.push(['C', '—', summary.team.captain_name, 'Captain', 'Retained'])
    }
    if (summary.team.icon_player) {
      retainedRows.push(['I', '—', summary.team.icon_player, 'Icon Player', 'Retained'])
    }

    const boughtRows = summary.squad.map((p, idx) => [
      String(idx + 1),
      String(p.sr_no),
      p.full_name,
      p.playing_role,
      formatAuctionAmount(p.price, currencyLabel),
    ])

    const bodyRows =
      retainedRows.length + boughtRows.length > 0
        ? [...retainedRows, ...boughtRows]
        : [['—', '—', 'No players in squad yet', '—', '—']]

    autoTable(doc, {
      startY: currentY,
      margin: { top: 30, bottom: 15, left: 12, right: 12 },
      head: [['#', 'Sr No', 'Player Name', 'Playing Role', 'Sold Price']],
      body: bodyRows,
      theme: 'grid',
      rowPageBreak: 'avoid',
      styles: {
        font: 'helvetica',
        fontSize: 8.8,
        textColor: [15, 23, 42],
        cellPadding: 2.3,
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [245, 183, 0],
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 11, halign: 'center' },
        1: { cellWidth: 16, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 78, fontStyle: 'bold' },
        3: { cellWidth: 38 },
        4: { cellWidth: 43, halign: 'right', fontStyle: 'bold' },
      },
      didDrawPage: drawHeader,
    })

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY
    currentY = finalY ? finalY + 6 : pageHeight
  }

  if (unsoldPlayers.length > 0) {
    if (currentY > pageHeight - 50) {
      doc.addPage()
      currentY = 31
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(180, 30, 30)
    doc.text(`UNSOLD PLAYERS (${unsoldPlayers.length})`, 12, currentY + 4)
    currentY += 7

    autoTable(doc, {
      startY: currentY,
      margin: { top: 30, bottom: 15, left: 12, right: 12 },
      head: [['#', 'Sr No', 'Player Name', 'Playing Role', 'Status']],
      body: unsoldPlayers.map((p, idx) => [
        String(idx + 1),
        String(p.sr_no),
        p.full_name,
        p.playing_role,
        'UNSOLD',
      ]),
      theme: 'grid',
      rowPageBreak: 'avoid',
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 2 },
      headStyles: { fillColor: [127, 29, 29], textColor: [255, 255, 255] },
      didDrawPage: drawHeader,
    })
  }

  const totalPages = doc.getNumberOfPages()
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(71, 85, 105)
    doc.text('MPL SEASON 4 KODLIPETE – MUSLIM PREMIER LEAGUE', 12, pageHeight - 6)
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - 12, pageHeight - 6, {
      align: 'right',
    })
  }

  doc.save(`mpl-season-4-team-squads-${new Date().toISOString().slice(0, 10)}.pdf`)
}
