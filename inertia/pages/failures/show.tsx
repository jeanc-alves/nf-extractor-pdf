import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import Badge from '~/components/badge'
import FilePreview from '~/components/file_preview'
import { urlFor } from '~/client'
import { formatDate, formatDocument, formatMoney } from '~/lib/format'
import { DOC_TYPE_LABELS, FAILURE_LABELS } from '~/lib/labels'
import Neighbour from '~/components/neighbour'
import { queryString, type ListQuery, type Neighbours } from '~/lib/list_query'
import { useListShortcuts } from '~/lib/use_list_shortcuts'
import { Link } from '@adonisjs/inertia/react'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Data } from '@generated/data'
import type { InertiaProps } from '~/types'

/** Dados que o leitor conseguiu tirar do documento antes de falhar (cada campo pode faltar). */
type ReadData = {
  docType?: string | null
  accessKey?: string | null
  issuerDocument?: string | null
  issuerName?: string | null
  branchDocument?: string | null
  branchName?: string | null
  invoiceNumber?: string | null
  series?: string | null
  issueDate?: string | null
  competenceDate?: string | null
  totalCents?: number | null
  discountCents?: number | null
  surchargeCents?: number | null
}

function cents(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : formatMoney((value / 100).toFixed(2))
}

function Item({
  label,
  missing,
  children,
}: {
  label: string
  missing: boolean
  children: ReactNode
}) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{missing ? <Badge tone="danger">não lido</Badge> : children}</dd>
    </>
  )
}

function failureUrl(id: number | null, query: ListQuery): string | null {
  return id === null ? null : `${urlFor('extraction_failures.show', { id })}${queryString(query)}`
}

export default function FailureShow({
  failure,
  neighbours,
  list,
}: InertiaProps<{ failure: Data.ExtractionFailure; neighbours: Neighbours; list: ListQuery }>) {
  const previousUrl = failureUrl(neighbours.previousId, list)
  const nextUrl = failureUrl(neighbours.nextId, list)
  const listUrl = `${urlFor('extraction_failures.index')}${queryString(list)}`
  useListShortcuts({ previous: previousUrl, next: nextUrl, list: listUrl })
  const partial = (failure.partial ?? null) as ReadData | null
  const absent = new Set(failure.missing ?? [])
  const missing = (field: string) => absent.has(field)

  return (
    <Page
      wide
      title={failure.filename}
      description={FAILURE_LABELS[failure.reason] ?? failure.reason}
      actions={
        <div className="page__nav">
          <Neighbour url={previousUrl} label="Arquivo anterior" hint="Arquivo anterior (←)">
            <ChevronLeft size={14} /> Anterior
          </Neighbour>
          <Neighbour url={nextUrl} label="Próximo arquivo" hint="Próximo arquivo (→)">
            Próximo <ChevronRight size={14} />
          </Neighbour>
          <Link
            href={listUrl}
            className="btn btn--secondary btn--sm"
            title="Voltar para as falhas (Esc)"
          >
            <ArrowLeft size={14} /> Voltar para as falhas
          </Link>
        </div>
      }
    >
      <div className="detail">
        <div className="detail__main">
          <section className="card">
            <h2 className="card__title">O que foi lido</h2>
            {partial === null ? (
              <p className="stat__hint">
                Nada pôde ser lido deste arquivo. Confira o original ao lado.
              </p>
            ) : (
              <dl className="kv">
                <Item label="Tipo" missing={false}>
                  {partial.docType ? <Badge type>{DOC_TYPE_LABELS[partial.docType]}</Badge> : '—'}
                </Item>
                <Item label="Fornecedor" missing={missing('issuerName')}>
                  {partial.issuerName}
                </Item>
                <Item label="CNPJ/CPF" missing={missing('issuerDocument')}>
                  <span className="mono">{formatDocument(partial.issuerDocument)}</span>
                </Item>
                <Item label="Filial" missing={false}>
                  {partial.branchName ?? '—'}
                </Item>
                <Item label="CNPJ da filial" missing={false}>
                  <span className="mono">{formatDocument(partial.branchDocument)}</span>
                </Item>
                <Item label="Número / série" missing={missing('invoiceNumber')}>
                  {partial.invoiceNumber}
                  {partial.series ? ` / ${partial.series}` : ''}
                </Item>
                <Item label="Emissão" missing={missing('issueDate')}>
                  {formatDate(partial.issueDate)}
                </Item>
                <Item label="Competência" missing={false}>
                  {formatDate(partial.competenceDate)}
                </Item>
                <Item label="Valor total" missing={missing('totalCents')}>
                  {cents(partial.totalCents)}
                </Item>
                <Item label="Desconto" missing={false}>
                  {cents(partial.discountCents)}
                </Item>
                <Item label="Chave de acesso" missing={false}>
                  <span className="mono">{partial.accessKey ?? '—'}</span>
                </Item>
              </dl>
            )}
          </section>

          <section className="card">
            <h2 className="card__title">Falha</h2>
            <dl className="kv">
              <Item label="Motivo" missing={false}>
                <Badge tone="danger">{FAILURE_LABELS[failure.reason] ?? failure.reason}</Badge>
              </Item>
              <Item label="Campos ausentes" missing={false}>
                {failure.missing?.join(', ') || '—'}
              </Item>
              <Item label="Última tentativa" missing={false}>
                {failure.updatedAt ? new Date(failure.updatedAt).toLocaleString('pt-BR') : '—'}
              </Item>
            </dl>
            <p className="stat__hint" style={{ marginTop: 12 }}>
              Ao reenviar este arquivo, se a nota passar a ser lida ela é criada e esta falha some.
            </p>
          </section>
        </div>

        <aside className="preview">
          <section className="card preview__card">
            <h2 className="card__title">Arquivo original</h2>
            <FilePreview
              src={urlFor('extraction_failures.file', { id: failure.id })}
              filename={failure.filename}
            />
          </section>
        </aside>
      </div>
    </Page>
  )
}

FailureShow.layout = [AppLayout]
