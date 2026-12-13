/** Internal physical unit: millimeters. Avoid pixel-based print calculations. */
export const MM_PER_INCH = 25.4
export const PDF_POINTS_PER_INCH = 72

export function mmToPt(mm: number): number {
  return (mm / MM_PER_INCH) * PDF_POINTS_PER_INCH
}

export function mmToCssPx(mm: number, dpi = 96): number {
  return (mm / MM_PER_INCH) * dpi
}

export function calculateGrid(
  sheetWidthMm: number, sheetHeightMm: number,
  labelWidthMm: number, labelHeightMm: number,
  marginLeftMm = 0, marginRightMm = 0,
  marginTopMm = 0, marginBottomMm = 0,
  gapXmm = 0, gapYmm = 0,
) {
  if ([sheetWidthMm, sheetHeightMm, labelWidthMm, labelHeightMm].some(v => v <= 0)) {
    throw new Error('As dimensões devem ser maiores que zero.')
  }
  const usableWidth = sheetWidthMm - marginLeftMm - marginRightMm
  const usableHeight = sheetHeightMm - marginTopMm - marginBottomMm
  if (usableWidth < labelWidthMm || usableHeight < labelHeightMm) {
    return { columns: 0, rows: 0, capacity: 0, usableWidth, usableHeight }
  }
  const columns = Math.floor((usableWidth + gapXmm) / (labelWidthMm + gapXmm))
  const rows = Math.floor((usableHeight + gapYmm) / (labelHeightMm + gapYmm))
  return { columns, rows, capacity: columns * rows, usableWidth, usableHeight }
}