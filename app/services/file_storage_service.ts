import env from '#start/env'
import { sha256 } from '#utils/file_hash'
import app from '@adonisjs/core/services/app'
import { access, mkdir, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

const MIME_BY_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
}

export interface StoredFile {
  path: string
  mime: string
}

/** Guarda os arquivos enviados em disco, um por hash de conteúdo, fora da pasta pública. */
export default class FileStorageService {
  private get root(): string {
    return env.get('STORAGE_PATH') ?? app.makePath('storage', 'uploads')
  }

  /** Um mesmo arquivo reenviado, ou com várias notas dentro, ocupa um único lugar em disco (não regrava). */
  async save(filename: string, bytes: Uint8Array): Promise<void> {
    const location = this.locate(sha256(bytes), filename)
    if (!location || (await this.find(sha256(bytes), filename))) return
    await mkdir(this.root, { recursive: true })
    await writeFile(location.path, bytes)
  }

  async find(fileSha256: string, filename: string): Promise<StoredFile | null> {
    const location = this.locate(fileSha256, filename)
    if (!location) return null
    try {
      await access(location.path)
      return location
    } catch {
      return null
    }
  }

  private locate(fileSha256: string, filename: string): StoredFile | null {
    const extension = extname(filename).toLowerCase()
    const mime = MIME_BY_EXTENSION[extension]
    if (!mime) return null
    return { path: join(this.root, `${fileSha256}${extension}`), mime }
  }
}
