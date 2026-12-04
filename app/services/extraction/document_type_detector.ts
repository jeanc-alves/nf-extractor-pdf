import type { DocType } from '#services/extraction/types'
import { normalize } from '#services/extraction/parsing_utils'

const RULES: readonly { type: DocType; pattern: RegExp }[] = [
  { type: 'NFCE', pattern: /documento auxiliar da nota fiscal de consumidor eletronica/ },
  { type: 'NFSE', pattern: /danfse|documento auxiliar da nfs-?e/ },
  { type: 'DANFE', pattern: /danfe|documento auxiliar da nota fiscal eletronica/ },
]

/** Identifica o tipo pelo texto da página; `null` quando nenhum layout conhecido casa. */
export function detectDocType(pageText: string): DocType | null {
  const normalized = normalize(pageText)
  return RULES.find((rule) => rule.pattern.test(normalized))?.type ?? null
}
