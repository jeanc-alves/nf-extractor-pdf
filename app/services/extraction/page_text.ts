import { normalize } from '#services/extraction/parsing_utils'

export interface TextItem {
  text: string
  x: number
  y: number
  width: number
  /** Altura da fonte; define o que é "espaço entre palavras" ao juntar trechos. */
  size?: number
}

export interface Region {
  /** Só itens abaixo deste item (y menor). */
  after?: TextItem
  /** Itens na mesma linha deste item ou abaixo dela. */
  from?: TextItem
  /** Só itens acima deste item (y maior). */
  before?: TextItem
}

const SAME_LINE_TOLERANCE = 2.5
const MIN_ROW_GAP = 3.5
const MAX_ROW_GAP = 16
const MAX_SKIPPED_ROWS = 2
const COLUMN_SLACK = 3

const WORD_GAP_EM = 1
const JOINED_GAP_EM = 0.05
const HAS_DIGIT = /\d/

/** Alguns PDFs emitem uma palavra por trecho; junta os que estão a um espaço de distância. */
function mergeWords(line: TextItem[]): TextItem[] {
  const merged: TextItem[] = []
  for (const item of line) {
    const previous = merged.at(-1)
    const size = previous?.size ?? 0
    const gap = previous ? item.x - (previous.x + previous.width) : Number.POSITIVE_INFINITY
    const mergeable = previous && !HAS_DIGIT.test(previous.text) && !HAS_DIGIT.test(item.text)
    if (previous && mergeable && size > 0 && gap <= size * WORD_GAP_EM) {
      const separator = gap <= size * JOINED_GAP_EM ? '' : ' '
      previous.text = `${previous.text}${separator}${item.text}`
      previous.width = item.x + item.width - previous.x
    } else {
      merged.push({ ...item })
    }
  }
  return merged
}

function groupLines(items: TextItem[]): TextItem[][] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines: TextItem[][] = []
  for (const item of sorted) {
    const line = lines.find((candidate) => Math.abs(candidate[0].y - item.y) <= SAME_LINE_TOLERANCE)
    if (line) line.push(item)
    else lines.push([item])
  }
  return lines.map((line) => mergeWords(line.sort((a, b) => a.x - b.x)))
}

/**
 * Texto posicional de uma página. Rótulo e valor de uma grade são casados por
 * coluna: o valor é o item da linha logo abaixo do rótulo cujo centro cai na
 * faixa horizontal do rótulo (valores alinhados à direita incluídos).
 */
export class PageText {
  readonly lines: TextItem[][]

  constructor(readonly items: TextItem[]) {
    this.lines = groupLines(items.filter((item) => item.text.trim().length > 0))
  }

  get lineTexts(): string[] {
    return this.lines.map((line) => line.map((item) => item.text).join(' '))
  }

  get text(): string {
    return this.lineTexts.join('\n')
  }

  find(pattern: RegExp, region: Region = {}): TextItem | undefined {
    return this.lines
      .flat()
      .find((item) => this.inRegion(item, region) && pattern.test(normalize(item.text)))
  }

  /**
   * Valor da grade logo abaixo do rótulo, na mesma coluna. Linhas cujas células
   * na coluna são todas rótulos (`labelWords`) são puladas: há layouts com duas
   * linhas de rótulos antes dos valores.
   */
  valueBelow(label: TextItem | undefined, labelWords?: RegExp): string | null {
    if (!label) return null
    const left = label.x - COLUMN_SLACK
    const right = this.nextOnLine(label)?.x ?? Number.POSITIVE_INFINITY
    for (const row of this.rowsBelow(label)) {
      const cells = row.filter((item) => {
        const center = item.x + item.width / 2
        return center >= left && center < right
      })
      const onlyLabels = cells.every((cell) => labelWords?.test(normalize(cell.text)))
      if (cells.length > 0 && !onlyLabels) return cells.map((cell) => cell.text.trim()).join(' ')
      if (cells.length > 0 && !labelWords) return null
    }
    return null
  }

  /** Valor na mesma linha, à direita do rótulo (layout "rótulo  valor"). */
  valueRight(label: TextItem | undefined): string | null {
    return label ? (this.nextOnLine(label)?.text.trim() ?? null) : null
  }

  private inRegion(item: TextItem, { after, from, before }: Region): boolean {
    if (after && item.y >= after.y - MIN_ROW_GAP) return false
    if (from && item.y > from.y + SAME_LINE_TOLERANCE) return false
    return !before || item.y > before.y + MIN_ROW_GAP
  }

  private nextOnLine(label: TextItem): TextItem | undefined {
    const line = this.lines.find((candidate) => candidate.includes(label))
    return line?.find((item) => item.x > label.x + COLUMN_SLACK && item !== label)
  }

  private rowsBelow(label: TextItem): TextItem[][] {
    return this.lines.filter((line) => {
      const gap = label.y - line[0].y
      return gap > MIN_ROW_GAP && gap <= MAX_ROW_GAP * MAX_SKIPPED_ROWS
    })
  }
}
