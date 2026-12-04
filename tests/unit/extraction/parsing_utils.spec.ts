import { test } from '@japa/runner'
import {
  findAccessKey,
  findDocument,
  isValidDocument,
  normalize,
  normalizeNumber,
  parseAccessKey,
  parseDate,
  parseMoneyToCents,
} from '#services/extraction/parsing_utils'
import { ACCESS_KEY, ISSUER_CNPJ, groupedKey } from '#tests/helpers/pages'

test.group('parsing_utils', () => {
  test('parseMoneyToCents reads Brazilian formats and rejects non-values', ({ assert }) => {
    assert.equal(parseMoneyToCents('R$ 1.234,56'), 123456)
    assert.equal(parseMoneyToCents('164,31'), 16431)
    assert.equal(parseMoneyToCents('0,00'), 0)
    assert.equal(parseMoneyToCents('319.60'), 31960)
    assert.isNull(parseMoneyToCents('-'))
    assert.isNull(parseMoneyToCents('1.234'))
    assert.isNull(parseMoneyToCents(null))
  })

  test('parseDate returns ISO dates and rejects impossible ones', ({ assert }) => {
    assert.equal(parseDate('28/09/2026 10:07:01'), '2026-09-28')
    assert.equal(parseDate('28-08-2026'), '2026-08-28')
    assert.isNull(parseDate('31/02/2026'))
    assert.isNull(parseDate('sem data'))
  })

  test('isValidDocument checks CNPJ and CPF check digits', ({ assert }) => {
    assert.isTrue(isValidDocument('11222333000181'))
    assert.isTrue(isValidDocument('52998224725'))
    assert.isFalse(isValidDocument('11222333000182'))
    assert.isFalse(isValidDocument('11111111111111'))
    assert.isFalse(isValidDocument(null))
  })

  test('findDocument returns digits of the first formatted CNPJ/CPF', ({ assert }) => {
    assert.equal(findDocument('CNPJ: 11.222.333/0001-81 IE 123'), '11222333000181')
    assert.equal(findDocument('CPF 529.982.247-25'), '52998224725')
    assert.isNull(findDocument('nada aqui'))
  })

  test('access key gives issuer, series and number without leading zeros', ({ assert }) => {
    const found = findAccessKey(`CHAVE ${groupedKey(ACCESS_KEY)} fim`)
    assert.equal(found, ACCESS_KEY)
    assert.deepEqual(parseAccessKey(ACCESS_KEY), {
      issuerDocument: ISSUER_CNPJ,
      series: '1',
      number: '123',
    })
    assert.isNull(findAccessKey('1234 5678'))
  })

  test('normalize strips accents, case, colons and spacing around slashes', ({ assert }) => {
    assert.equal(normalize('NOME / RAZÃO SOCIAL:'), 'nome/razao social')
    assert.equal(normalizeNumber('000.009.197'), '9197')
  })
})
