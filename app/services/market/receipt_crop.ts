import sharp from 'sharp'

const ANALYSIS_WIDTH = 400
/** Percentil de brilho acima do qual um pixel é considerado papel. */
const PAPER_PERCENTILE = 0.6
const LINE_PAPER_RATIO = 0.35
const MARGIN_RATIO = 0.02
const MIN_AREA_RATIO = 0.12
const MAX_AREA_RATIO = 0.85
const BYTE_LEVELS = 256

function brightnessThreshold(pixels: Uint8Array): number {
  const histogram = new Array<number>(BYTE_LEVELS).fill(0)
  for (const value of pixels) histogram[value]++
  let seen = 0
  for (let level = 0; level < BYTE_LEVELS; level++) {
    seen += histogram[level]
    if (seen >= pixels.length * PAPER_PERCENTILE) return level
  }
  return BYTE_LEVELS - 1
}

function paperRange(counts: number[], lineSize: number): [number, number] | null {
  const limit = lineSize * LINE_PAPER_RATIO
  const first = counts.findIndex((count) => count >= limit)
  const last = counts.findLastIndex((count) => count >= limit)
  return first < 0 ? null : [first, last]
}

/**
 * Recorta o retângulo do papel (a região clara) quando ele ocupa só parte da foto, para que o zoom
 * seguinte gaste os pixels no cupom e não no fundo. Devolve null se não achar um papel plausível.
 */
export async function cropToPaper(bytes: Uint8Array): Promise<Buffer | null> {
  const base = sharp(bytes).rotate()
  const { data, info } = await base
    .clone()
    .resize({ width: ANALYSIS_WIDTH })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const threshold = brightnessThreshold(data)
  const columns = new Array<number>(info.width).fill(0)
  const rows = new Array<number>(info.height).fill(0)
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[y * info.width + x] < threshold) continue
      columns[x]++
      rows[y]++
    }
  }
  const horizontal = paperRange(columns, info.height)
  const vertical = paperRange(rows, info.width)
  if (!horizontal || !vertical) return null
  const area =
    ((horizontal[1] - horizontal[0]) * (vertical[1] - vertical[0])) / (info.width * info.height)
  if (area < MIN_AREA_RATIO || area > MAX_AREA_RATIO) return null

  const original = await base.clone().metadata()
  const width = original.autoOrient?.width ?? original.width
  const height = original.autoOrient?.height ?? original.height
  const scaleX = width / info.width
  const scaleY = height / info.height
  const marginX = Math.round(width * MARGIN_RATIO)
  const marginY = Math.round(height * MARGIN_RATIO)
  const left = Math.max(0, Math.round(horizontal[0] * scaleX) - marginX)
  const top = Math.max(0, Math.round(vertical[0] * scaleY) - marginY)
  const right = Math.min(width, Math.round((horizontal[1] + 1) * scaleX) + marginX)
  const bottom = Math.min(height, Math.round((vertical[1] + 1) * scaleY) + marginY)
  return base
    .extract({ left, top, width: right - left, height: bottom - top })
    .png()
    .toBuffer()
}
