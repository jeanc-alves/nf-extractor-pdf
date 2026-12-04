import Page from '~/components/page'
import Section from '~/components/section'
import AppLayout from '~/layouts/app'
import { formatDate, formatDocument, formatMoney } from '~/lib/format'
import { Link } from '@adonisjs/inertia/react'
import type { Data } from '@generated/data'
import type { InertiaProps } from '~/types'

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td>{value ?? '—'}</td>
    </tr>
  )
}

export default function InvoiceShow({ invoice }: InertiaProps<{ invoice: Data.Invoice }>) {
  return (
    <Page
      title={`Nota ${invoice.invoiceNumber}`}
      description={`${invoice.docType} · ${invoice.issuer?.corporateName ?? ''}`}
      actions={
        <Link route="invoices.index" className="btn btn--ghost btn--sm">
          Voltar
        </Link>
      }
    >
      <Section title="Dados extraídos">
        <table className="data-table">
          <tbody>
            <Row label="Emitente (fornecedor)" value={invoice.issuer?.corporateName} />
            <Row label="CNPJ/CPF do emitente" value={formatDocument(invoice.issuer?.document)} />
            <Row label="Filial" value={invoice.branchName} />
            <Row label="CNPJ da filial" value={formatDocument(invoice.branchDocument)} />
            <Row label="Número" value={invoice.invoiceNumber} />
            <Row label="Série" value={invoice.series} />
            <Row label="Chave de acesso" value={invoice.accessKey} />
            <Row label="Emissão" value={formatDate(invoice.issueDate)} />
            <Row label="Competência" value={formatDate(invoice.competenceDate)} />
            <Row label="Valor total" value={formatMoney(invoice.totalAmount)} />
            <Row label="Desconto" value={formatMoney(invoice.discount)} />
            <Row label="Acréscimo" value={formatMoney(invoice.surcharge)} />
            <Row label="Confiança" value={invoice.confidence} />
            <Row label="Arquivo de origem" value={invoice.sourceFilename} />
          </tbody>
        </table>
      </Section>

      {invoice.warnings.length > 0 && (
        <Section title="Avisos">
          <ul>
            {invoice.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Section>
      )}

      {(invoice.installments?.length ?? 0) > 0 && (
        <Section title="Parcelas">
          <table className="data-table">
            <thead>
              <tr>
                <th>Número</th>
                <th>Vencimento</th>
                <th>Valor</th>
              </tr>
            </thead>
            <tbody>
              {invoice.installments?.map((installment) => (
                <tr key={installment.id}>
                  <td>{installment.number ?? '—'}</td>
                  <td>{formatDate(installment.dueDate)}</td>
                  <td>{formatMoney(installment.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
    </Page>
  )
}

InvoiceShow.layout = [AppLayout]
