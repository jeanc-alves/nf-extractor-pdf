import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import Badge from '~/components/badge'
import FilePreview from '~/components/file_preview'
import { formatDate, formatDocument, formatMoney } from '~/lib/format'
import { CONFIDENCE_TONES, DOC_TYPE_LABELS } from '~/lib/labels'
import { Link } from '@adonisjs/inertia/react'
import { ArrowLeft, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { urlFor } from '~/client'
import type { Data } from '@generated/data'
import { useInvoiceShortcuts } from '~/lib/use_invoice_shortcuts'
import type { InertiaProps } from '~/types'

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children ?? '—'}</dd>
    </>
  )
}

type ListQuery = Record<string, string | number | undefined>

function queryString(query: ListQuery): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value))
  }
  return params.size > 0 ? `?${params.toString()}` : ''
}

function invoiceUrl(id: number | null, query: ListQuery): string | null {
  return id === null ? null : `${urlFor('invoices.show', { id })}${queryString(query)}`
}

function Neighbour({
  url,
  label,
  hint,
  children,
}: {
  url: string | null
  label: string
  hint: string
  children: ReactNode
}) {
  if (url === null) {
    return (
      <span className="btn btn--secondary btn--sm" aria-disabled="true" aria-label={label}>
        {children}
      </span>
    )
  }
  return (
    <Link href={url} className="btn btn--secondary btn--sm" aria-label={label} title={hint}>
      {children}
    </Link>
  )
}

type Neighbours = { previousId: number | null; nextId: number | null }

export default function InvoiceShow({
  invoice,
  neighbours,
  list,
}: InertiaProps<{ invoice: Data.Invoice; neighbours: Neighbours; list: ListQuery }>) {
  const installments = invoice.installments ?? []
  const previousUrl = invoiceUrl(neighbours.previousId, list)
  const nextUrl = invoiceUrl(neighbours.nextId, list)
  const listUrl = `${urlFor('invoices.index')}${queryString(list)}`
  useInvoiceShortcuts({ previous: previousUrl, next: nextUrl, list: listUrl })
  return (
    <Page
      wide
      title={`Nota ${invoice.invoiceNumber}`}
      description={invoice.issuer?.corporateName}
      actions={
        <div className="page__nav">
          <Neighbour url={previousUrl} label="Nota anterior" hint="Nota anterior (←)">
            <ChevronLeft size={14} /> Anterior
          </Neighbour>
          <Neighbour url={nextUrl} label="Próxima nota" hint="Próxima nota (→)">
            Próxima <ChevronRight size={14} />
          </Neighbour>
          <Link
            href={listUrl}
            className="btn btn--secondary btn--sm"
            title="Voltar para a lista (Esc)"
          >
            <ArrowLeft size={14} /> Voltar para a lista
          </Link>
        </div>
      }
    >
      <div className="detail">
        <div className="detail__main">
          <div className="detail__summary">
            <section className="card total-card">
              <div className="stat__label">Valor total da nota</div>
              <div className="stat__value">{formatMoney(invoice.totalAmount)}</div>
              <div className="stat__hint">
                Desconto {formatMoney(invoice.discount)} · Acréscimo{' '}
                {formatMoney(invoice.surcharge)}
              </div>
            </section>

            <section className="card">
              <h2 className="card__title">Confiança da extração</h2>
              <Badge tone={CONFIDENCE_TONES[invoice.confidence] ?? 'neutral'}>
                {invoice.confidence}
              </Badge>
              {invoice.warnings.length === 0 ? (
                <p className="stat__hint" style={{ marginTop: 10 }}>
                  CNPJ, número e parcelas conferem com a chave de acesso e o total.
                </p>
              ) : (
                <ul style={{ marginTop: 12, paddingLeft: 18 }}>
                  {invoice.warnings.map((warning) => (
                    <li key={warning} style={{ color: 'var(--warn)' }}>
                      <TriangleAlert size={13} style={{ marginRight: 6 }} />
                      {warning}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="card">
            <h2 className="card__title">Emitente e filial</h2>
            <dl className="kv">
              <Item label="Fornecedor">{invoice.issuer?.corporateName}</Item>
              <Item label="CNPJ/CPF">
                <span className="mono">{formatDocument(invoice.issuer?.document)}</span>
              </Item>
              <Item label="Filial">{invoice.branchName}</Item>
              <Item label="CNPJ da filial">
                <span className="mono">{formatDocument(invoice.branchDocument)}</span>
              </Item>
            </dl>
          </section>

          <section className="card">
            <h2 className="card__title">Documento</h2>
            <dl className="kv">
              <Item label="Tipo">
                <Badge type>{DOC_TYPE_LABELS[invoice.docType] ?? invoice.docType}</Badge>
              </Item>
              <Item label="Número / série">
                {invoice.invoiceNumber}
                {invoice.series ? ` / ${invoice.series}` : ''}
              </Item>
              <Item label="Emissão">{formatDate(invoice.issueDate)}</Item>
              <Item label="Competência">{formatDate(invoice.competenceDate)}</Item>
              <Item label="Chave de acesso">
                <span className="mono">{invoice.accessKey ?? '—'}</span>
              </Item>
              <Item label="Arquivo de origem">{invoice.sourceFilename}</Item>
            </dl>
          </section>

          {installments.length > 0 && (
            <section className="card">
              <h2 className="card__title">Parcelas</h2>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Número</th>
                      <th>Vencimento</th>
                      <th className="num">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {installments.map((installment) => (
                      <tr key={installment.id}>
                        <td>{installment.number ?? '—'}</td>
                        <td>{formatDate(installment.dueDate)}</td>
                        <td className="num">{formatMoney(installment.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        <aside className="preview">
          <section className="card preview__card">
            <h2 className="card__title">Arquivo original</h2>
            <FilePreview
              src={urlFor('invoices.file', { id: invoice.id })}
              filename={invoice.sourceFilename}
            />
          </section>
        </aside>
      </div>
    </Page>
  )
}

InvoiceShow.layout = [AppLayout]
