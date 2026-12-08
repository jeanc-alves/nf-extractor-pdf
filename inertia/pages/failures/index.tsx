import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import Badge from '~/components/badge'
import Pagination from '~/components/pagination'
import { Form, Link } from '@adonisjs/inertia/react'
import { Search } from 'lucide-react'
import { DOC_TYPE_LABELS, FAILURE_LABELS } from '~/lib/labels'
import type { Data } from '@generated/data'
import type { InertiaProps, Paginated } from '~/types'

type DocTypeFilter = 'DANFE' | 'NFCE' | 'NFSE' | 'NAO_IDENTIFICADO'
type ReasonFilter =
  | 'NAO_PDF'
  | 'IMAGEM_SEM_OCR'
  | 'SEM_TEXTO'
  | 'LAYOUT_NAO_RECONHECIDO'
  | 'CAMPOS_OBRIGATORIOS_AUSENTES'
  | 'ARQUIVO_INVALIDO'

type Filters = {
  docType?: DocTypeFilter
  reason?: ReasonFilter
  createdFrom?: string
  createdTo?: string
}

const DOC_TYPE_OPTIONS: [string, string][] = [
  ['', 'Todos'],
  ['DANFE', DOC_TYPE_LABELS.DANFE],
  ['NFCE', DOC_TYPE_LABELS.NFCE],
  ['NFSE', DOC_TYPE_LABELS.NFSE],
  ['NAO_IDENTIFICADO', 'Não identificado'],
]
const REASON_OPTIONS: [string, string][] = [
  ['', 'Todos'],
  ...Object.entries(FAILURE_LABELS).map(([value, label]): [string, string] => [value, label]),
]

function FilterField({
  label,
  name,
  children,
}: {
  label: string
  name: string
  children: React.ReactNode
}) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={`f-${name}`}>
        {label}
      </label>
      {children}
    </div>
  )
}

function SelectFilter({
  label,
  name,
  options,
  value,
}: {
  label: string
  name: string
  options: [string, string][]
  value?: string
}) {
  return (
    <FilterField label={label} name={name}>
      <select id={`f-${name}`} name={name} className="field__input" defaultValue={value ?? ''}>
        {options.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue}>
            {text}
          </option>
        ))}
      </select>
    </FilterField>
  )
}

function DateFilter({ label, name, value }: { label: string; name: string; value?: string }) {
  return (
    <FilterField label={label} name={name}>
      <input
        id={`f-${name}`}
        name={name}
        type="date"
        className="field__input"
        defaultValue={value}
      />
    </FilterField>
  )
}

function FilterForm({ filters }: { filters: Filters }) {
  return (
    <Form route="extraction_failures.index" className="filters">
      <SelectFilter
        label="Tipo"
        name="docType"
        options={DOC_TYPE_OPTIONS}
        value={filters.docType}
      />
      <SelectFilter label="Motivo" name="reason" options={REASON_OPTIONS} value={filters.reason} />
      <DateFilter label="Registrado de" name="createdFrom" value={filters.createdFrom} />
      <DateFilter label="Registrado até" name="createdTo" value={filters.createdTo} />
      <div className="filters__actions">
        <Link route="extraction_failures.index" className="btn btn--ghost">
          Limpar
        </Link>
        <button type="submit" className="btn btn--primary">
          <Search size={15} /> Filtrar
        </button>
      </div>
    </Form>
  )
}

export default function FailuresIndex({
  failures,
  filters,
}: InertiaProps<{ failures: Paginated<Data.ExtractionFailure>; filters: Filters }>) {
  return (
    <Page
      title="Arquivos não extraídos"
      description="Arquivos que o leitor não conseguiu interpretar por completo. O arquivo e o que foi lido ficam guardados; ao reenviar, se a nota passar a ser lida, ela é criada."
    >
      <section className="card">
        <FilterForm filters={filters} />
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Arquivo</th>
                <th>Motivo</th>
                <th>Tipo</th>
                <th>Campos ausentes</th>
                <th>Quando</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {failures.data.length === 0 && (
                <tr>
                  <td colSpan={6} className="cell-empty">
                    Nenhum arquivo encontrado com esses filtros.
                  </td>
                </tr>
              )}
              {failures.data.map((failure) => (
                <tr key={failure.id}>
                  <td className="cell-main">{failure.filename}</td>
                  <td>
                    <Badge tone="danger">{FAILURE_LABELS[failure.reason] ?? failure.reason}</Badge>
                  </td>
                  <td>{failure.docType ?? '—'}</td>
                  <td>{failure.missing?.join(', ') || '—'}</td>
                  <td>
                    {failure.createdAt ? new Date(failure.createdAt).toLocaleString('pt-BR') : '—'}
                  </td>
                  <td>
                    <Link
                      route="extraction_failures.show"
                      routeParams={{ id: failure.id }}
                      qs={{ ...filters, perPage: failures.metadata.perPage }}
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
        <Pagination route="extraction_failures.index" metadata={failures.metadata} qs={filters} />
      </section>
    </Page>
  )
}

FailuresIndex.layout = [AppLayout]
