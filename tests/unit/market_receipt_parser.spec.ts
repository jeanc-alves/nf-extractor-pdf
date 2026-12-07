import { test } from '@japa/runner'
import { isValidAccessKey, parseReceiptText } from '#services/market/receipt_parser'

const KEY_BASE = '4126128201264200017565003000702707100362077'

function withCheckDigit(base: string): string {
  let weight = 2
  let sum = 0
  for (let index = base.length - 1; index >= 0; index--) {
    sum += Number(base[index]) * weight
    weight = weight === 9 ? 2 : weight + 1
  }
  const rest = sum % 11
  return `${base}${rest < 2 ? 0 : 11 - rest}`
}

const KEY = withCheckDigit(KEY_BASE)

const TEXT = `
a | = as
MERCADO EXEMPLO LTDA - ME
RUA DAS FLORES, 10 - CENTRO - Curitiba - PR
CNPJ: 82012642000175 IE:1018724916
Detalhe da Venda
0001 6229 LARANJA PERA KG
0.460 kg X 5.99 2.1b
0002 2295 LING CALABRESA Kh
0.342 kg X 29.99 10.26
0003 7896102502183 EXT TOM 130GR
2 un X 2.99 5.98
0004 7622210571816 SUCO PO 18G
tun X 1.69 1.69
QTD. TOTAL DE ITENS 5
VALOR TOTAL R$ 20.69
VALOR À PAGAR R$ 20.69
FORMA DE PAGAMENTO VALOR PAGO
A” Cartao Credito 20.69
NFC-e n. 702707 Serie 3 Emissão 02/12/2026 17:41:03
Protocolo de Autorizacão: 141262000171865
`

test.group('market receipt parser', () => {
  test('access key check digit', ({ assert }) => {
    assert.isTrue(isValidAccessKey(KEY))
    assert.isFalse(isValidAccessKey(`${KEY.slice(0, 43)}${(Number(KEY[43]) + 1) % 10}`))
  })

  test('reads items, totals and cross-checks them', ({ assert }) => {
    const receipt = parseReceiptText(TEXT, KEY)

    assert.equal(receipt.issuerName, 'MERCADO EXEMPLO LTDA - ME')
    assert.equal(receipt.issuerAddress, 'RUA DAS FLORES, 10 - CENTRO - Curitiba - PR')
    assert.equal(receipt.issuerDocument, '82012642000175')
    assert.equal(receipt.accessKeySource, 'QR')
    assert.equal(receipt.number, '702707')
    assert.equal(receipt.series, '3')
    assert.equal(receipt.issuedOn, '2026-12-02')
    assert.equal(receipt.issuedTime, '17:41:03')
    assert.equal(receipt.protocol, '141262000171865')
    assert.equal(receipt.total, '20.69')
    assert.deepEqual(receipt.payments, [{ method: 'Cartao Credito', amount: '20.69' }])
    assert.deepEqual(
      receipt.items.map((item) => [
        item.code,
        item.quantity,
        item.unit,
        item.unitPrice,
        item.total,
      ]),
      [
        ['6229', '0.46', 'kg', '5.99', '2.76'],
        ['2295', '0.342', 'kg', '29.99', '10.26'],
        ['7896102502183', '2', 'un', '2.99', '5.98'],
        ['7622210571816', '1', 'un', '1.69', '1.69'],
      ]
    )
    assert.equal(receipt.items[1].description, 'LING CALABRESA KG')
    const failed = receipt.checks.filter((entry) => !entry.ok)
    assert.lengthOf(failed, 2)
    assert.isTrue(failed.every((entry) => entry.label.startsWith('Item ')))
    assert.equal(receipt.confidence, 'ALERTA')
  })

  test('a wrong total in the text makes the sum check fail', ({ assert }) => {
    const receipt = parseReceiptText(
      TEXT.replace('VALOR TOTAL R$ 20.69', 'VALOR TOTAL R$ 21.69'),
      KEY
    )
    const sum = receipt.checks.find((entry) => entry.label.startsWith('Soma dos itens'))
    assert.isFalse(sum?.ok)
  })

  test('text without items is not a receipt', ({ assert }) => {
    assert.lengthOf(parseReceiptText('qualquer coisa\noutra linha', null).items, 0)
  })

  test('tolerates OCR noise: lost sequence/code, X read as k, unreadable total', ({ assert }) => {
    const noisy = `
ITEM CODIGO DESCRICAO QTD. UN. VL.UNIT VL.TOTAL
o PAO FRANCÊS Ca
0.434 kg X 14,99 6.5]
0002 7893000394209 MARG QUALH O SAL 00H
R Funk 10,99 10,99
VALOR TOTAL R$ 17.50
`
    const receipt = parseReceiptText(noisy, null)
    assert.deepEqual(
      receipt.items.map((item) => [item.sequence, item.description, item.total]),
      [
        ['0001', 'PAO FRANCÊS', '6.51'],
        ['0002', 'MARG QUALH O SAL 00H', '10.99'],
      ]
    )
    const sum = receipt.checks.find((entry) => entry.label.startsWith('Soma dos itens'))
    assert.isTrue(sum?.ok)
  })

  test('the same item seen in two overlapping reads is counted once', ({ assert }) => {
    const twice = `${TEXT}\n${TEXT}`
    assert.lengthOf(parseReceiptText(twice, KEY).items, 4)
  })
})
