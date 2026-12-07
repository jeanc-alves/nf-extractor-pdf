import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import Badge from '~/components/badge'
import Pagination from '~/components/pagination'
import { formatDate, formatDocument, formatMoney } from '~/lib/format'
import { CONFIDENCE_TONES, DOC_TYPE_LABELS } from '~/lib/labels'
import { Form, Link } from '@adonisjs/inertia/react'
import { ArrowDown, ArrowUp, Download, Search } from 'lucide-react'
import type { Data } from '@generated/data'
import type { InertiaProps, Paginated } from '~/types'

type SortColumn = 'issueDate' | 'invoiceNumber' | 'totalAmount' | 'createdAt'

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
  sort?: SortColumn
  direction?: 'asc' | 'desc'
}

const DOC_TYPES = ['DANFE', 'NFCE', 'NFSE'] as const

function TextField({
  label,
  name,
  defaultValue,
  type = 'text',
  placeholder,
}: {
  label: string
  name: string
  defaultValue?: string | number
  type?: string
  placeholder?: string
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
        step={type === 'number' ? '0.01' : undefined}
        placeholder={placeholder}
        className="field__input"
        defaultValue={defaultValue}
      />
    </div>
  )
}

function SelectField({
  label,
  name,
  defaultValue,
  options,
}: {
  label: string
  name: string
  defaultValue?: string
  options: readonly (readonly [string, string])[]
}) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={`f-${name}`}>
        {label}
      </label>
      <select
        id={`f-${name}`}
        name={name}
        className="field__input"
        defaultValue={defaultValue ?? ''}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}

function FilterForm({ filters }: { filters: Filters }) {
  return (
    <Form route="invoices.index" className="filters">
      <TextField
        label="Emitente"
        name="issuer"
        placeholder="Nome ou CNPJ/CPF"
        defaultValue={filters.issuer}
      />
      <TextField
        label="Filial"
        name="branch"
        placeholder="Nome ou CNPJ"
        defaultValue={filters.branch}
      />
      <TextField label="Nº da nota" name="number" defaultValue={filters.number} />
      <SelectField
        label="Tipo"
        name="docType"
        defaultValue={filters.docType}
        options={[
          ['', 'Todos'],
          ...DOC_TYPES.map((type): [string, string] => [type, DOC_TYPE_LABELS[type]]),
        ]}
      />
      <SelectField
        label="Confiança"
        name="confidence"
        defaultValue={filters.confidence}
        options={[
          ['', 'Todas'],
          ['OK', 'OK'],
          ['ALERTA', 'Alerta'],
        ]}
      />
      <TextField label="Emissão de" name="issueFrom" type="date" defaultValue={filters.issueFrom} />
      <TextField label="Emissão até" name="issueTo" type="date" defaultValue={filters.issueTo} />
      <TextField
        label="Valor mínimo"
        name="minAmount"
        type="number"
        defaultValue={filters.minAmount}
      />
      <TextField
        label="Valor máximo"
        name="maxAmount"
        type="number"
        defaultValue={filters.maxAmount}
      />
      <div className="filters__actions">
        <Link route="invoices.index" className="btn btn--ghost">
          Limpar
        </Link>
        <button type="submit" className="btn btn--primary">
          <Search size={15} /> Filtrar
        </button>
      </div>
    </Form>
  )
}

function SortHeader({
  column,
  label,
  filters,
  align,
}: {
  column: SortColumn
  label: string
  filters: Filters
  align?: 'right'
}) {
  const current = filters.sort ?? 'issueDate'
  const direction = filters.direction ?? 'desc'
  const active = current === column
  const next = active && direction === 'desc' ? 'asc' : 'desc'
  return (
    <th className={align === 'right' ? 'num' : undefined}>
      <Link
        className="sortlink"
        data-active={active}
        route="invoices.index"
        qs={{ ...filters, sort: column, direction: next, page: undefined }}
      >
        {label}
        {active && (direction === 'desc' ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}
      </Link>
    </th>
  )
}

function csvHref(filters: Filters): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined) params.set(key, String(value))
  }
  return `/invoices/export?${params.toString()}`
}

type InvoiceProps = InertiaProps<{ invoices: Paginated<Data.Invoice>; filters: Filters }>

export default function InvoicesIndex({ invoices, filters }: InvoiceProps) {
  return (
    <Page
      title="Notas fiscais"
      description="Notas extraídas dos PDFs, separadas por emitente. Use os filtros para validar os dados."
      actions={
        <a className="btn btn--secondary btn--sm" href={csvHref(filters)}>
          <Download size={14} /> Exportar CSV
        </a>
      }
    >
      <section className="card">
        <FilterForm filters={filters} />
      </section>

      <section className="card">
        <div className="card__head">
          <h2 className="card__title">{invoices.metadata.total} notas encontradas</h2>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Emitente</th>
                <th>Filial</th>
                <th>Documento</th>
                <SortHeader column="issueDate" label="Emissão" filters={filters} />
                <SortHeader column="totalAmount" label="Total" filters={filters} align="right" />
                <th className="num">Desconto</th>
                <th>Confiança</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {invoices.data.length === 0 && (
                <tr>
                  <td colSpan={8} className="cell-empty">
                    Nenhuma nota encontrada com esses filtros.
                  </td>
                </tr>
              )}
              {invoices.data.map((invoice) => (
                <tr key={invoice.id}>
                  <td>
                    <div className="cell-main">{invoice.issuer?.corporateName}</div>
                    <div className="cell-sub">{formatDocument(invoice.issuer?.document)}</div>
                  </td>
                  <td>
                    <div className="cell-main">{invoice.branchName ?? '—'}</div>
                    <div className="cell-sub">{formatDocument(invoice.branchDocument)}</div>
                  </td>
                  <td>
                    <Badge type>{invoice.docType}</Badge>
                    <div className="cell-sub">Nº {invoice.invoiceNumber}</div>
                  </td>
                  <td>{formatDate(invoice.issueDate)}</td>
                  <td className="num cell-main">{formatMoney(invoice.totalAmount)}</td>
                  <td className="num">{formatMoney(invoice.discount)}</td>
                  <td>
                    <Badge tone={CONFIDENCE_TONES[invoice.confidence] ?? 'neutral'}>
                      {invoice.confidence}
                    </Badge>
                  </td>
                  <td>
                    <Link
                      route="invoices.show"
                      routeParams={{ id: invoice.id }}
                      qs={{ ...filters, perPage: invoices.metadata.perPage }}
                      className="btn btn--secondary btn--sm"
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

InvoicesIndex.layout = [AppLayout]
