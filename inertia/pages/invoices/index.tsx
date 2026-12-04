import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import Pagination from '~/components/pagination'
import { formatDate, formatDocument, formatMoney } from '~/lib/format'
import { Form, Link } from '@adonisjs/inertia/react'
import type { Data } from '@generated/data'
import type { InertiaProps, Paginated } from '~/types'

type Filters = {
  issuer?: string
  branch?: string
  number?: string
  docType?: 'DANFE' | 'NFCE' | 'NFSE'
  confidence?: 'OK' | 'ALERTA'
  issueFrom?: string
  issueTo?: string
  minAmount?: number
  maxAmount?: number
  sort?: 'issueDate' | 'invoiceNumber' | 'totalAmount' | 'createdAt'
  direction?: 'asc' | 'desc'
}

const DOC_TYPES = ['DANFE', 'NFCE', 'NFSE'] as const
const SORTABLE: readonly (readonly [NonNullable<Filters['sort']>, string])[] = [
  ['issueDate', 'Emissão'],
  ['invoiceNumber', 'Número'],
  ['totalAmount', 'Total'],
] as const

function Field({
  label,
  name,
  defaultValue,
  type = 'text',
}: {
  label: string
  name: string
  defaultValue?: string | number
  type?: string
}) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={`f-${name}`}>
        {label}
      </label>
      <input
        id={`f-${name}`}
        name={name}
        type={type}
        className="field__input"
        defaultValue={defaultValue}
      />
    </div>
  )
}

function FilterForm({ filters }: { filters: Filters }) {
  return (
    <Form route="invoices.index" className="stack">
      <div className="form-row">
        <Field label="Emitente (nome ou CNPJ/CPF)" name="issuer" defaultValue={filters.issuer} />
        <Field label="Filial (nome ou CNPJ)" name="branch" defaultValue={filters.branch} />
        <Field label="Número da nota" name="number" defaultValue={filters.number} />
        <div className="field">
          <label className="field__label" htmlFor="f-docType">
            Tipo
          </label>
          <select
            id="f-docType"
            name="docType"
            className="field__input"
            defaultValue={filters.docType ?? ''}
          >
            <option value="">Todos</option>
            {DOC_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="f-confidence">
            Confiança
          </label>
          <select
            id="f-confidence"
            name="confidence"
            className="field__input"
            defaultValue={filters.confidence ?? ''}
          >
            <option value="">Todas</option>
            <option value="OK">OK</option>
            <option value="ALERTA">ALERTA</option>
          </select>
        </div>
      </div>
      <div className="form-row">
        <Field label="Emissão de" name="issueFrom" type="date" defaultValue={filters.issueFrom} />
        <Field label="Emissão até" name="issueTo" type="date" defaultValue={filters.issueTo} />
        <Field
          label="Valor mínimo"
          name="minAmount"
          type="number"
          defaultValue={filters.minAmount}
        />
        <Field
          label="Valor máximo"
          name="maxAmount"
          type="number"
          defaultValue={filters.maxAmount}
        />
        <div className="row-actions">
          <button type="submit" className="btn btn--primary">
            Filtrar
          </button>
          <Link route="invoices.index" className="btn btn--ghost">
            Limpar
          </Link>
        </div>
      </div>
    </Form>
  )
}

function nextDirection(filters: Filters, column: string): 'asc' | 'desc' {
  const current = filters.sort ?? 'issueDate'
  const direction = filters.direction ?? 'desc'
  return current === column && direction === 'desc' ? 'asc' : 'desc'
}

export default function InvoicesIndex({ invoices, filters }: InvoiceProps) {
  const exportQuery = { ...filters }
  return (
    <Page
      title="Notas fiscais"
      description="Notas extraídas dos PDFs, separadas por emitente."
      actions={
        <a
          className="btn btn--secondary btn--sm"
          href={`/invoices/export?${new URLSearchParams(
            Object.entries(exportQuery).map(([key, value]) => [key, String(value)])
          ).toString()}`}
        >
          Exportar CSV
        </a>
      }
    >
      <section className="panel section">
        <FilterForm filters={filters} />
      </section>

      <section className="panel section">
        <div className="row-actions" style={{ marginBottom: 12 }}>
          <span className="mono" style={{ fontSize: 12.5 }}>
            Ordenar por:
          </span>
          {SORTABLE.map(([column, label]) => (
            <Link
              key={column}
              className="btn btn--ghost btn--sm"
              route="invoices.index"
              qs={{ ...filters, sort: column, direction: nextDirection(filters, column) }}
            >
              {label}
            </Link>
          ))}
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Emitente</th>
                <th>Filial</th>
                <th>Tipo / Nº</th>
                <th>Emissão</th>
                <th>Total</th>
                <th>Desconto</th>
                <th>Confiança</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {invoices.data.length === 0 && (
                <tr>
                  <td colSpan={8}>Nenhuma nota encontrada com esses filtros.</td>
                </tr>
              )}
              {invoices.data.map((invoice) => (
                <tr key={invoice.id}>
                  <td>
                    <strong>{invoice.issuer?.corporateName}</strong>
                    <div className="mono" style={{ fontSize: 12, color: 'var(--subtle)' }}>
                      {formatDocument(invoice.issuer?.document)}
                    </div>
                  </td>
                  <td>
                    {invoice.branchName ?? '—'}
                    <div className="mono" style={{ fontSize: 12, color: 'var(--subtle)' }}>
                      {formatDocument(invoice.branchDocument)}
                    </div>
                  </td>
                  <td>
                    {invoice.docType} · {invoice.invoiceNumber}
                  </td>
                  <td>{formatDate(invoice.issueDate)}</td>
                  <td>{formatMoney(invoice.totalAmount)}</td>
                  <td>{formatMoney(invoice.discount)}</td>
                  <td>
                    <span className="tag">{invoice.confidence}</span>
                  </td>
                  <td>
                    <Link
                      route="invoices.show"
                      routeParams={{ id: invoice.id }}
                      className="btn btn--ghost btn--sm"
                    >
                      Detalhes
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination route="invoices.index" metadata={invoices.metadata} qs={filters} />
      </section>
    </Page>
  )
}

type InvoiceProps = InertiaProps<{ invoices: Paginated<Data.Invoice>; filters: Filters }>

InvoicesIndex.layout = [AppLayout]
