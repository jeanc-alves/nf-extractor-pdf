import Invoice from '#models/invoice'
import InvoiceInstallment from '#models/invoice_installment'
import Issuer from '#models/issuer'
import User from '#models/user'
import ApiKeyService from '#services/api_key_service'
import { Role, type RoleName } from '#enums/role'
import { DateTime } from 'luxon'

let sequence = 0
const keys = new ApiKeyService()

export async function makeActor(role: RoleName, email = `user${++sequence}@example.com`) {
  const user = await User.create({ email, role })
  const { token } = await keys.issue(user)
  return { user, token }
}

export function makeIssuer(document: string, corporateName: string) {
  return Issuer.create({
    document,
    documentType: document.length === 11 ? 'CPF' : 'CNPJ',
    corporateName,
  })
}

export interface InvoiceOverrides {
  invoiceNumber?: string
  docType?: 'DANFE' | 'NFCE' | 'NFSE'
  issueDate?: string
  totalAmount?: string
  confidence?: 'OK' | 'ALERTA'
  branchName?: string | null
  branchDocument?: string | null
  accessKey?: string | null
  installments?: { number: string; dueDate: string; amount: string }[]
}

export async function makeInvoice(issuer: Issuer, overrides: InvoiceOverrides = {}) {
  const uploader = await User.firstOrCreate({ email: 'uploader@example.com' }, { role: Role.ADMIN })
  const number = overrides.invoiceNumber ?? String(++sequence)
  const invoice = await Invoice.create({
    issuerId: issuer.id,
    docType: overrides.docType ?? 'DANFE',
    accessKey: overrides.accessKey === undefined ? null : overrides.accessKey,
    branchDocument:
      overrides.branchDocument === undefined ? '03404018001542' : overrides.branchDocument,
    branchName: overrides.branchName === undefined ? 'FILIAL SA' : overrides.branchName,
    invoiceNumber: number,
    series: '1',
    issueDate: DateTime.fromISO(overrides.issueDate ?? '2026-09-01'),
    totalAmount: overrides.totalAmount ?? '100.00',
    confidence: overrides.confidence ?? 'OK',
    warnings: [],
    sourceFilename: `nota-${number}.pdf`,
    fileSha256: `${number}`.padEnd(64, '0'),
    uploadedBy: uploader.id,
  })
  for (const installment of overrides.installments ?? []) {
    await InvoiceInstallment.create({
      invoiceId: invoice.id,
      number: installment.number,
      dueDate: DateTime.fromISO(installment.dueDate),
      amount: installment.amount,
    })
  }
  return invoice
}
