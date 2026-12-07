import type { StoredFile } from '#services/file_storage_service'
import type { HttpContext } from '@adonisjs/core/http'

/** Entrega um arquivo guardado para exibição na própria página (inline), sem forçar download. */
export function sendInline(response: HttpContext['response'], stored: StoredFile) {
  response.header('Content-Type', stored.mime)
  response.header('Content-Disposition', 'inline')
  response.header('X-Content-Type-Options', 'nosniff')
  return response.download(stored.path)
}
