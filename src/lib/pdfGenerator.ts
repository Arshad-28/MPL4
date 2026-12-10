import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { PLAYING_ROLES, type Player, type PlayingRole } from '../types/player'
import { fetchPhotoAsPdfDataUrl } from './imageUtils'

export type PdfCategoryOption = PlayingRole | 'ALL'
export type PdfInclusionScope = 'approved' | 'all'

export interface GeneratePdfOptions {
  players: Player[]
  category: PdfCategoryOption
  scope: PdfInclusionScope
  onProgress?: (loaded: number, total: number) => void
}

const ROLE_TITLES: Record<PdfCategoryOption, string> = {
  Batsman: 'BATSMEN LIST',
  Bowler: 'BOWLERS LIST',
  'All-Rounder': 'ALL-ROUNDERS LIST',
  Wicketkeeper: 'WICKETKEEPERS LIST',
  ALL: 'COMPLETE PLAYERS LIST',
}

const ROLE_SECTION_LABELS: Record<PlayingRole, string> = {
  Batsman: 'CATEGORY: BATSMEN',
  Bowler: 'CATEGORY: BOWLERS',
  'All-Rounder': 'CATEGORY: ALL-ROUNDERS',
  Wicketkeeper: 'CATEGORY: WICKETKEEPERS',
}

export function filterPlayersForPdf(
  players: Player[],
  category: PdfCategoryOption,
  scope: PdfInclusionScope
): Player[] {
  return players
    .filter((p) => (scope === 'approved' ? p.registration_status === 'Approved' : true))
    .filter((p) => (category === 'ALL' ? true : p.playing_role === category))
    .sort((a, b) => a.full_name.localeCompare(b.full_name, undefined, { sensitivity: 'base' }))
}

function drawPageHeaderAndFooter(
  doc: jsPDF,
  categoryTitle: string,
  scopeLabel: string,
  totalCount: number,
  generatedLabel: string
) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()

  // Top Navy Header Banner
  doc.setFillColor(10, 18, 38) // #0A1226
  doc.rect(0, 0, pageWidth, 29, 'F')

  // Gold Accent Strip
  doc.setFillColor(245, 183, 0) // #F5B700
  doc.rect(0, 29, pageWidth, 1.4, 'F')

  // Header Title
  doc.setTextColor(245, 183, 0)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(
    'MPL SEASON 4 KODLIPETE – MUSLIM PREMIER LEAGUE OFFICIAL PLAYER AUCTION CATALOGUE',
    pageWidth / 2,
    10.5,
    { align: 'center' }
  )

  // Sub-banner info row
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(10)
  doc.text(categoryTitle, 12, 20.5)

  doc.setTextColor(203, 213, 225)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text(
    `${scopeLabel}  |  Total Players: ${totalCount}  |  Generated: ${generatedLabel}`,
    pageWidth - 12,
    20.5,
    { align: 'right' }
  )

  // Bottom Footer Line
  doc.setDrawColor(215, 222, 232)
  doc.setLineWidth(0.3)
  doc.line(12, pageHeight - 12, pageWidth - 12, pageHeight - 12)

  doc.setTextColor(71, 85, 105)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.text('MPL SEASON 4 KODLIPETE – MUSLIM PREMIER LEAGUE', 12, pageHeight - 6.8)
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export async function generateAuctionCataloguePdf({
  players,
  category,
  scope,
  onProgress,
}: GeneratePdfOptions): Promise<void> {
  const filtered = filterPlayersForPdf(players, category, scope)
  if (filtered.length === 0) {
    throw new Error('No players match the selected category and approval filter.')
  }

  // Preload and normalize all player photos in batches so PDF layout never stalls
  const photoMap = new Map<string, string | null>()
  const batchSize = 6
  let loaded = 0

  for (let i = 0; i < filtered.length; i += batchSize) {
    const batch = filtered.slice(i, i + batchSize)
    const results = await Promise.all(
      batch.map(async (player) => {
        const dataUrl = player.photo_url
          ? await fetchPhotoAsPdfDataUrl(player.photo_url, 220, 240)
          : null
        return { id: player.id, dataUrl }
      })
    )
    for (const r of results) {
      photoMap.set(r.id, r.dataUrl)
    }
    loaded += batch.length
    onProgress?.(Math.min(loaded, filtered.length), filtered.length)
  }

  // Landscape A4 gives ample room for all 9 columns + crisp photos without squeezing
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  })

  const categoryTitle = ROLE_TITLES[category]
  const scopeLabel =
    scope === 'approved' ? 'Approved Players Only' : 'All Registered Players'
  const generatedLabel = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()

  // Group by category so categories are NEVER mixed
  const sections: { role: PlayingRole; list: Player[] }[] =
    category === 'ALL'
      ? PLAYING_ROLES.map((role) => ({
          role,
          list: filtered.filter((p) => p.playing_role === role),
        })).filter((s) => s.list.length > 0)
      : [{ role: category, list: filtered }]

  let currentY = 36

  for (let sectionIdx = 0; sectionIdx < sections.length; sectionIdx++) {
    const section = sections[sectionIdx]

    // When exporting Complete List, start each new category cleanly if near bottom or separate visually
    if (sectionIdx > 0) {
      if (currentY > pageHeight - 55) {
        doc.addPage()
        currentY = 36
      } else {
        currentY += 7
      }
    }

    // Section Banner when exporting Complete List (or single category sub-banner)
    if (category === 'ALL') {
      doc.setFillColor(22, 36, 66) // #162442
      doc.roundedRect(12, currentY, pageWidth - 24, 9, 1.5, 1.5, 'F')
      doc.setFillColor(245, 183, 0)
      doc.rect(12, currentY, 3, 9, 'F')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.setTextColor(255, 225, 125)
      doc.text(
        `${ROLE_SECTION_LABELS[section.role]}  (${section.list.length} Players)`,
        18,
        currentY + 6
      )
      currentY += 11.5
    }

    const rowPlayers = section.list

    autoTable(doc, {
      startY: currentY,
      margin: { top: 35, bottom: 16, left: 12, right: 12 },
      head: [
        [
          'S.No',
          'Photo',
          'Reg. ID',
          'Player Name',
          'Age',
          'Mobile Number',
          'Playing Role',
          'Batting Style',
          'Bowling Style',
        ],
      ],
      body: rowPlayers.map((p, idx) => [
        String(idx + 1),
        '', // Photo drawn cleanly via didDrawCell
        p.registration_id,
        `${p.full_name}  (${p.assigned_number !== null ? `#${p.assigned_number}` : 'Unassigned'})`,
        p.age !== null ? String(p.age) : '—',
        p.mobile_number ?? 'Not provided',
        p.playing_role,
        p.batting_style,
        p.bowling_style,
      ]),
      theme: 'grid',
      rowPageBreak: 'avoid',
      showHead: 'everyPage',
      styles: {
        font: 'helvetica',
        fontSize: 9,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.25,
        valign: 'middle',
        cellPadding: { top: 2.5, bottom: 2.5, left: 3, right: 3 },
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [245, 183, 0],
        fontStyle: 'bold',
        fontSize: 8.8,
        halign: 'left',
        minCellHeight: 9.5,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      bodyStyles: {
        minCellHeight: 23.5,
      },
      columnStyles: {
        0: { cellWidth: 13, halign: 'center', fontStyle: 'bold' },
        1: { cellWidth: 23, halign: 'center' },
        2: { cellWidth: 27, fontStyle: 'bold', textColor: [30, 58, 138] },
        3: { cellWidth: 52, fontStyle: 'bold' },
        4: { cellWidth: 14, halign: 'center' },
        5: { cellWidth: 33 },
        6: { cellWidth: 32 },
        7: { cellWidth: 33 },
        8: { cellWidth: 46 },
      },
      didDrawCell: (data) => {
        if (data.section === 'body' && data.column.index === 1) {
          const player = rowPlayers[data.row.index]
          if (!player) return

          const imgW = 17.5
          const imgH = 19.2
          const x = data.cell.x + (data.cell.width - imgW) / 2
          const y = data.cell.y + (data.cell.height - imgH) / 2

          const dataUrl = photoMap.get(player.id)
          if (dataUrl) {
            doc.addImage(dataUrl, 'JPEG', x, y, imgW, imgH)
            doc.setDrawColor(148, 163, 184)
            doc.setLineWidth(0.3)
            doc.rect(x, y, imgW, imgH)
          } else {
            // Crisp fallback placeholder if remote image failed to load
            doc.setFillColor(15, 23, 42)
            doc.rect(x, y, imgW, imgH, 'F')
            doc.setTextColor(245, 183, 0)
            doc.setFont('helvetica', 'bold')
            doc.setFontSize(8.5)
            doc.text(getInitials(player.full_name), x + imgW / 2, y + imgH / 2 + 2.5, {
              align: 'center',
            })
          }
        }
      },
      didDrawPage: () => {
        drawPageHeaderAndFooter(
          doc,
          categoryTitle,
          scopeLabel,
          filtered.length,
          generatedLabel
        )
      },
    })

    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY
    currentY = finalY ? finalY + 4 : pageHeight
  }

  // Second pass: add accurate "Page X of Y" on every page
  const totalPages = doc.getNumberOfPages()
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page)
    doc.setTextColor(71, 85, 105)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text(
      `Page ${page} of ${totalPages}`,
      pageWidth - 12,
      pageHeight - 6.8,
      { align: 'right' }
    )
  }

  const slug =
    category === 'ALL'
      ? 'complete-players-list'
      : `${category.toLowerCase().replace(/\s+/g, '-')}-list`
  const scopeSlug = scope === 'approved' ? 'approved' : 'all-registered'
  doc.save(`mpl-season-4-${slug}-${scopeSlug}.pdf`)
}
