import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { type Player, type PlayingRole } from '../types/player'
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

export function filterPlayersForPdf(
  players: Player[],
  category: PdfCategoryOption,
  scope: PdfInclusionScope
): Player[] {
  return players
    .filter((p) => (scope === 'approved' ? p.registration_status === 'Approved' : true))
    .filter((p) => (category === 'ALL' ? true : p.playing_role === category))
    .sort((a, b) => {
      const aNum = a.assigned_number ?? Number.MAX_SAFE_INTEGER
      const bNum = b.assigned_number ?? Number.MAX_SAFE_INTEGER
      if (aNum !== bNum) return aNum - bNum
      return a.registration_id.localeCompare(b.registration_id, undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    })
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
  doc.setFillColor(10, 18, 38)
  doc.rect(0, 0, pageWidth, 28, 'F')

  // Gold Accent Strip
  doc.setFillColor(245, 183, 0)
  doc.rect(0, 28, pageWidth, 1.3, 'F')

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
  doc.text(categoryTitle, 10, 20)

  doc.setTextColor(203, 213, 225)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text(
    `${scopeLabel}  |  Total Players: ${totalCount}  |  Generated: ${generatedLabel}`,
    pageWidth - 10,
    20,
    { align: 'right' }
  )

  // Bottom Footer Line
  doc.setDrawColor(215, 222, 232)
  doc.setLineWidth(0.3)
  doc.line(10, pageHeight - 12, pageWidth - 10, pageHeight - 12)

  doc.setTextColor(71, 85, 105)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.text('MPL SEASON 4 KODLIPETE – MUSLIM PREMIER LEAGUE', 10, pageHeight - 6.8)
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean)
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

  // Preload and normalize all player photos in batches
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

  // Landscape A4 (297mm wide) with 10mm left/right margins = 277mm printable width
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
  const printableWidth = pageWidth - 20 // 277mm

  autoTable(doc, {
    startY: 33,
    margin: { top: 33, bottom: 15, left: 10, right: 10 },
    tableWidth: printableWidth,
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
    body: filtered.map((p, idx) => [
      p.assigned_number !== null ? String(p.assigned_number) : String(idx + 1),
      '', // Photo drawn cleanly via didDrawCell
      p.registration_id,
      p.full_name,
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
      fontSize: 8.8,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      valign: 'middle',
      cellPadding: { top: 2.2, bottom: 2.2, left: 2.5, right: 2.5 },
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [245, 183, 0],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
      minCellHeight: 9,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    bodyStyles: {
      minCellHeight: 22.5,
    },
    // Sum = 14 + 22 + 26 + 54 + 13 + 33 + 30 + 35 + 50 = 277mm (exact landscape A4 fit)
    columnStyles: {
      0: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 22, halign: 'center' },
      2: { cellWidth: 26, fontStyle: 'bold', textColor: [30, 58, 138] },
      3: { cellWidth: 54, fontStyle: 'bold' },
      4: { cellWidth: 13, halign: 'center' },
      5: { cellWidth: 33 },
      6: { cellWidth: 30 },
      7: { cellWidth: 35 },
      8: { cellWidth: 50 },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 1) {
        const player = filtered[data.row.index]
        if (!player) return

        const imgW = 16.5
        const imgH = 18.2
        const x = data.cell.x + (data.cell.width - imgW) / 2
        const y = data.cell.y + (data.cell.height - imgH) / 2

        const dataUrl = photoMap.get(player.id)
        if (dataUrl) {
          doc.addImage(dataUrl, 'JPEG', x, y, imgW, imgH)
          doc.setDrawColor(148, 163, 184)
          doc.setLineWidth(0.3)
          doc.rect(x, y, imgW, imgH)
        } else {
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

  // Second pass: add accurate "Page X of Y" on every page
  const totalPages = doc.getNumberOfPages()
  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page)
    doc.setTextColor(71, 85, 105)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text(`Page ${page} of ${totalPages}`, pageWidth - 10, pageHeight - 6.8, {
      align: 'right',
    })
  }

  const slug =
    category === 'ALL'
      ? 'complete-players-list'
      : `${category.toLowerCase().replace(/\s+/g, '-')}-list`
  const scopeSlug = scope === 'approved' ? 'approved' : 'all-registered'
  doc.save(`mpl-season-4-${slug}-${scopeSlug}.pdf`)
}
