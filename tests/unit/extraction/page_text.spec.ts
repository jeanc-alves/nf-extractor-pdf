import { test } from '@japa/runner'
import { pageOf } from '#tests/helpers/pages'

test.group('PageText grid', () => {
  test('matches right-aligned values to the column of their label', ({ assert }) => {
    const page = pageOf([
      ['VALOR DO FRETE', 22, 476, 44],
      ['DESCONTO', 204, 476, 28],
      ['VALOR TOTAL', 467, 476, 58],
      ['10,00', 88, 467, 20],
      ['5,00', 236, 467, 16],
      ['152,50', 540, 467, 32],
    ])
    assert.equal(page.valueBelow(page.find(/^valor do frete$/)), '10,00')
    assert.equal(page.valueBelow(page.find(/^desconto$/)), '5,00')
    assert.equal(page.valueBelow(page.find(/^valor total$/)), '152,50')
  })

  test('returns null when the row below has nothing in the column', ({ assert }) => {
    const page = pageOf([
      ['DESCONTO', 204, 476, 28],
      ['OUTRA', 300, 476, 28],
      ['9,99', 310, 467, 16],
    ])
    assert.isNull(page.valueBelow(page.find(/^desconto$/)))
  })

  test('skips a row made only of labels when labelWords is given', ({ assert }) => {
    const page = pageOf([
      ['NOME / RAZÃO SOCIAL', 22, 618, 80],
      ['CNPJ/CPF', 22, 608, 30],
      ['EMPRESA X', 22, 598, 60],
    ])
    const label = page.find(/^nome\/razao social$/)
    assert.equal(page.valueBelow(label, /^cnpj/), 'EMPRESA X')
  })

  test('joins words split one per item, but never a label with its digits', ({ assert }) => {
    const page = pageOf([
      ['DATA', 486, 618, 14],
      ['DA', 504, 618, 7],
      ['EMISSÃO', 515, 618, 25],
      ['SÉRIE', 467, 600, 27],
      ['001', 497, 600, 15],
    ])
    assert.isDefined(page.find(/^data da emissao$/))
    assert.isDefined(page.find(/^serie$/))
  })

  test('valueRight reads inline "label value" layouts', ({ assert }) => {
    const page = pageOf([
      ['Valor total R$', 0, 300, 70],
      ['375,00', 200, 300, 30],
    ])
    assert.equal(page.valueRight(page.find(/^valor total r\$$/)), '375,00')
  })
})
