import ApiKey from '#models/api_key'
import type User from '#models/user'
import {
  API_KEY_PREFIX_BYTES,
  API_KEY_SECRET_BYTES,
  API_TOKEN_PATTERN,
  API_TOKEN_PREFIX,
} from '#enums/api_token'
import db from '@adonisjs/lucid/services/db'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { DateTime } from 'luxon'

export interface IssuedApiKey {
  /** Token em claro: exibido uma única vez, nunca persistido. */
  token: string
  prefix: string
}

export default class ApiKeyService {
  /**
   * Revoga as chaves ativas do usuário e emite uma nova. O token em claro só
   * existe no retorno desta chamada; o banco guarda apenas o hash.
   */
  async issue(user: User): Promise<IssuedApiKey> {
    const prefix = randomBytes(API_KEY_PREFIX_BYTES).toString('hex')
    const secret = randomBytes(API_KEY_SECRET_BYTES).toString('hex')
    const token = `${API_TOKEN_PREFIX}_${prefix}_${secret}`

    await db.transaction(async (trx) => {
      await ApiKey.query({ client: trx })
        .where('userId', user.id)
        .whereNull('revokedAt')
        .update({ revokedAt: DateTime.now().toSQL() })

      await ApiKey.create({ userId: user.id, prefix, keyHash: this.hash(token) }, { client: trx })
    })

    return { token, prefix }
  }

  async revokeAll(user: User): Promise<void> {
    await ApiKey.query()
      .where('userId', user.id)
      .whereNull('revokedAt')
      .update({ revokedAt: DateTime.now().toSQL() })
  }

  /**
   * Resolve o usuário dono do token ou null se o token for malformado,
   * desconhecido, revogado ou pertencer a usuário inativo.
   */
  async authenticate(token: string): Promise<User | null> {
    const match = API_TOKEN_PATTERN.exec(token)
    if (!match) return null

    const apiKey = await ApiKey.query()
      .where('prefix', match[1])
      .whereNull('revokedAt')
      .preload('user')
      .first()
    if (!apiKey || !this.matches(token, apiKey.keyHash)) return null
    if (!apiKey.user.active) return null

    apiKey.lastUsedAt = DateTime.now()
    await apiKey.save()
    return apiKey.user
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }

  private matches(token: string, storedHash: string): boolean {
    const expected = Buffer.from(storedHash, 'hex')
    const actual = Buffer.from(this.hash(token), 'hex')
    return expected.length === actual.length && timingSafeEqual(expected, actual)
  }
}
