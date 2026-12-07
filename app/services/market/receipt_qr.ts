import jsqr, { type QRCode } from 'jsqr'
import sharp from 'sharp'

type Decoder = (
  data: Uint8ClampedArray,
  width: number,
  height: number,
  options?: { inversionAttempts?: 'attemptBoth' }
) => QRCode | null
/** O pacote é CommonJS: o tipo declarado e o valor em runtime divergem, então a função é tipada aqui. */
const jsQR = jsqr as unknown as Decoder
const QR_WIDTHS = [899, 2400, 1200]
/** QR de foto inclinada: o detector da biblioteca tolera pouco giro, então tenta alguns ângulos. */
const QR_ROTATIONS = [0, 4, -4, 8, -8]
const ACCESS_KEY_IN_URL = /[?&]p=(\d{44})(?:\||&|$)/
const RGBA_CHANNELS = 4

async function decodeAt(
  bytes: Uint8Array,
  width: number,
  rotation: number
): Promise<string | null> {
  const { data, info } = await sharp(bytes)
    .rotate()
    .rotate(rotation, { background: '#ffffff' })
    .resize({ width, withoutEnlargement: false })
    .greyscale()
    .normalise()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const pixels = info.width * info.height
  const rgba = new Uint8ClampedArray(pixels * RGBA_CHANNELS)
  for (let index = 0; index < pixels; index++) {
    const gray = data[index * info.channels]
    rgba.fill(gray, index * RGBA_CHANNELS, index * RGBA_CHANNELS + 3)
    rgba[index * RGBA_CHANNELS + 3] = 255
  }
  return jsQR(rgba, info.width, info.height, { inversionAttempts: 'attemptBoth' })?.data ?? null
}

/** Chave de acesso de 44 dígitos gravada no QR code da NFC-e (URL da SEFAZ com `p=<chave>|...`). */
export async function readAccessKeyFromQr(bytes: Uint8Array): Promise<string | null> {
  for (const rotation of QR_ROTATIONS) {
    for (const width of QR_WIDTHS) {
      const content = await decodeAt(bytes, width, rotation).catch(() => null)
      const key = content ? ACCESS_KEY_IN_URL.exec(content)?.[1] : null
      if (key) return key
    }
  }
  return null
}
