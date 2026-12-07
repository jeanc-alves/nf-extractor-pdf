import { test } from '@japa/runner'
import { parseDanfe } from '#services/extraction/danfe_parser'
import { parseNfce } from '#services/extraction/nfce_parser'
import { parseNfse } from '#services/extraction/nfse_parser'
import { detectDocType } from '#services/extraction/document_type_detector'
import { assess } from '#services/extraction/invoice_validator'
import {
  ACCESS_KEY,
  BRANCH_CNPJ_FORMATTED,
  ISSUER_CNPJ,
  ISSUER_CNPJ_FORMATTED,
  danfeCells,
  pageOf,
  type Cell,
} from '#tests/helpers/pages'

test.group('DANFE parser', () => {
  test('reads issuer from the access key, branch, date and totals by column', ({ assert }) => {
    const invoice = parseDanfe(pageOf(danfeCells()))

    assert.equal(invoice.docType, 'DANFE')
    assert.equal(invoice.accessKey, ACCESS_KEY)
    assert.equal(invoice.issuerDocument, ISSUER_CNPJ)
    assert.equal(invoice.issuerName, 'ACME COMERCIO LTDA')
    assert.equal(invoice.branchDocument, '03404018001542')
    assert.equal(invoice.branchName, 'FILIAL CURITIBA SA')
    assert.equal(invoice.invoiceNumber, '123')
    assert.equal(invoice.series, '1')
    assert.equal(invoice.issueDate, '2026-09-02')
    assert.isNull(invoice.competenceDate)
    assert.equal(invoice.totalCents, 15250)
    assert.equal(invoice.discountCents, 500)
    assert.isNull(invoice.surchargeCents)
  })

  test('never invents values: no access key means no number or series', ({ assert }) => {
    const invoice = parseDanfe(pageOf(danfeCells({ key: null })))
    assert.isNull(invoice.accessKey)
    assert.isNull(invoice.invoiceNumber)
    assert.isNull(invoice.series)
    assert.isNull(invoice.issuerDocument)
  })

  test('keeps zero discount as 0, not null', ({ assert }) => {
    const cells = danfeCells().map((cell) =>
      cell[0] === '5,00' ? (['0,00', ...cell.slice(1)] as typeof cell) : cell
    )
    assert.equal(parseDanfe(pageOf(cells)).discountCents, 0)
  })
})

test.group('NFC-e parser', () => {
  type Row = [left: string, right?: string]

  const lines = (...rows: Row[]) =>
    pageOf(
      rows.flatMap(([left, right], index): Cell[] => {
        const y = 800 - index * 10
        return right
          ? [
              [left, 0, y, 70],
              [right, 200, y, 30],
            ]
          : [[left, 0, y, 200]]
      })
    )

  test('reads inline label/value lines and the identified consumer as branch', ({ assert }) => {
    const page = lines(
      ['ACME BEBIDAS LTDA'],
      [`CNPJ: ${ISSUER_CNPJ_FORMATTED} Inscrição Estadual: 123`],
      ['Documento Auxiliar da Nota Fiscal de Consumidor Eletrônica'],
      ['Valor total R$', '375,00'],
      ['Descontos R$', '30,00'],
      ['Valor a pagar R$', '345,00'],
      ['CONSUMIDOR'],
      [`CNPJ: ${BRANCH_CNPJ_FORMATTED}`],
      ['NFC-e nº: 46502 Série: 1 03/09/2026 12:56:03-03:00']
    )
    const invoice = parseNfce(page)

    assert.equal(invoice.docType, 'NFCE')
    assert.equal(invoice.issuerDocument, ISSUER_CNPJ)
    assert.equal(invoice.issuerName, 'ACME BEBIDAS LTDA')
    assert.equal(invoice.branchDocument, '03404018001542')
    assert.equal(invoice.invoiceNumber, '46502')
    assert.equal(invoice.series, '1')
    assert.equal(invoice.issueDate, '2026-09-03')
    assert.equal(invoice.totalCents, 34500)
    assert.equal(invoice.discountCents, 3000)
    assert.isNull(invoice.surchargeCents)
  })
})

test.group('NFS-e parser', () => {
  const page = () =>
    pageOf([
      ['NÚMERO DA NFS-E', 20, 760, 80],
      ['COMPETÊNCIA DA NFS-E', 150, 760, 90],
      ['DATA E HORA DA EMISSÃO DA NFS-E', 300, 760, 140],
      ['599', 20, 751, 15],
      ['16/09/2026', 150, 751, 45],
      ['17/09/2026 10:00:00', 300, 751, 90],
      ['PRESTADOR / FORNECEDOR', 20, 700, 100],
      ['CNPJ / CPF / NIF', 20, 690, 60],
      [ISSUER_CNPJ_FORMATTED, 20, 681, 80],
      ['Nome / Nome Empresarial', 20, 670, 90],
      ['PRESTADORA SERVICOS LTDA', 20, 661, 120],
      ['TOMADOR / ADQUIRENTE', 20, 640, 100],
      ['CNPJ / CPF / NIF', 20, 630, 60],
      [BRANCH_CNPJ_FORMATTED, 20, 621, 80],
      ['Nome / Nome Empresarial', 20, 610, 90],
      ['TOMADORA SA', 20, 601, 70],
      ['VALOR TOTAL DA NFS-E', 20, 500, 90],
      ['Valor da Operação / Serviço', 20, 490, 100],
      ['Desconto Incondicionado', 200, 490, 90],
      ['R$ 40,00', 20, 481, 35],
      ['R$ 5,00', 200, 481, 30],
      ['Valor Líquido da NFS-e', 20, 470, 90],
      ['R$ 35,00', 20, 461, 35],
    ])

  test('keeps issuer and branch apart, with competence and net total', ({ assert }) => {
    const invoice = parseNfse(page())

    assert.equal(invoice.docType, 'NFSE')
    assert.equal(invoice.issuerDocument, ISSUER_CNPJ)
    assert.equal(invoice.issuerName, 'PRESTADORA SERVICOS LTDA')
    assert.equal(invoice.branchDocument, '03404018001542')
    assert.equal(invoice.branchName, 'TOMADORA SA')
    assert.equal(invoice.invoiceNumber, '599')
    assert.equal(invoice.competenceDate, '2026-09-16')
    assert.equal(invoice.issueDate, '2026-09-17')
    assert.equal(invoice.totalCents, 3500)
    assert.equal(invoice.discountCents, 500)
  })

  test('reads a net total whose label wraps and a "Tomador do Serviço" header (OCR layout)', ({
    assert,
  }) => {
    const wrapped = pageOf([
      ['EMITENTE DA NFS-e', 20, 708, 90],
      ['CNPJ/ CPF/ NIF', 20, 698, 60],
      [ISSUER_CNPJ_FORMATTED, 20, 689, 80],
      ['Nome / Nome Empresarial', 20, 678, 90],
      ['PRESTADORA SERVICOS LTDA', 20, 669, 120],
      ['TOMADOR DO SERVIÇO', 20, 640, 100],
      ['CNPJ/ CPF/ NIF', 20, 630, 60],
      [BRANCH_CNPJ_FORMATTED, 20, 621, 80],
      ['Nome / Nome Empresarial', 20, 610, 90],
      ['TOMADORA SA', 20, 601, 70],
      ['VALOR TOTAL DA NFS-E', 20, 500, 90],
      ['Valor do Serviço', 20, 490, 80],
      ['R$ 690,00', 20, 481, 35],
      ['Valor', 440, 470, 20],
      ['da NFS-e', 485, 470, 30],
      ['Líquido', 460, 461, 30],
      ['R$ 690,00', 450, 452, 35],
    ])

    const invoice = parseNfse(wrapped)

    assert.equal(invoice.totalCents, 69000)
    assert.equal(invoice.branchName, 'TOMADORA SA')
    assert.equal(invoice.issuerName, 'PRESTADORA SERVICOS LTDA')
  })
})

test.group('document detection and assessment', () => {
  test('detects the three layouts and refuses unknown ones', ({ assert }) => {
    assert.equal(
      detectDocType('Documento Auxiliar da Nota Fiscal de Consumidor Eletrônica'),
      'NFCE'
    )
    assert.equal(detectDocType('DANFSe v2.0 Documento Auxiliar da NFS-e'), 'NFSE')
    assert.equal(detectDocType('DANFE Documento Auxiliar da Nota Fiscal Eletrônica'), 'DANFE')
    assert.isNull(detectDocType('Gerado por Benu ERP'))
  })

  test('flags invalid documents and installment sums that do not match', ({ assert }) => {
    const base = parseDanfe(pageOf(danfeCells()))
    assert.equal(assess(base).confidence, 'OK')

    const bad = {
      ...base,
      issuerDocument: '11222333000182',
      installments: [{ number: '1', dueDate: null, amountCents: 100 }],
    }
    const assessment = assess(bad)
    assert.equal(assessment.confidence, 'ALERTA')
    assert.sameMembers(assessment.warnings, [
      'ISSUER_DOCUMENT_INVALID',
      'INSTALLMENTS_SUM_MISMATCH',
    ])
  })
})

test.group('DANFE parser on a cropped image (no receipt strip, no access key)', () => {
  const withoutStripAndKey = (emitterCells: Cell[]): Cell[] => [
    ...danfeCells({ key: null }).filter(([text]) => !text.startsWith('RECEBEMOS')),
    ['Econduta Ltda', 24, 758],
    ...emitterCells,
  ]

  test('reads the issuer name beside DANFE and the issuer CNPJ above the recipient', ({
    assert,
  }) => {
    const page = pageOf(
      withoutStripAndKey([
        ['CNPJ.', 382, 700, 20],
        [ISSUER_CNPJ_FORMATTED, 382, 691, 72],
      ])
    )
    const invoice = parseDanfe(page)
    assert.equal(invoice.issuerName, 'Econduta Ltda')
    assert.equal(invoice.issuerDocument, ISSUER_CNPJ)
    assert.equal(invoice.branchDocument, '03404018001542')
  })

  test('never takes the recipient CNPJ as the issuer when the issuer CNPJ was not read', ({
    assert,
  }) => {
    const invoice = parseDanfe(pageOf(withoutStripAndKey([])))
    assert.isNull(invoice.issuerDocument)
    assert.equal(invoice.branchDocument, '03404018001542')
  })
})
