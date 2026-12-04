import { PDF_MAGIC } from '#enums/upload'

export type FileKind = 'pdf' | 'image'

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG_MAGIC = [0xff, 0xd8, 0xff]
const BMP_MAGIC = [0x42, 0x4d]
const RIFF = 'RIFF'
const WEBP = 'WEBP'
const WEBP_TAG_OFFSET = 8

function startsWith(bytes: Uint8Array, magic: number[]): boolean {
  return magic.every((value, index) => bytes[index] === value)
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return Buffer.from(bytes.subarray(start, start + length)).toString('latin1')
}

function isWebp(bytes: Uint8Array): boolean {
  return (
    ascii(bytes, 0, RIFF.length) === RIFF && ascii(bytes, WEBP_TAG_OFFSET, WEBP.length) === WEBP
  )
}

/** O formato vem do conteúdo, nunca da extensão: `%PDF-` para PDF e a assinatura para imagem. */
export function detectFileKind(bytes: Uint8Array): FileKind | null {
  if (ascii(bytes, 0, PDF_MAGIC.length) === PDF_MAGIC) return 'pdf'
  const isImage =
    startsWith(bytes, PNG_MAGIC) ||
    startsWith(bytes, JPEG_MAGIC) ||
    startsWith(bytes, BMP_MAGIC) ||
    isWebp(bytes)
  return isImage ? 'image' : null
}
