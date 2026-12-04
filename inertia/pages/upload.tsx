import Page from '~/components/page'
import Section from '~/components/section'
import AppLayout from '~/layouts/app'
import { Form, Link } from '@adonisjs/inertia/react'
import type { InertiaProps } from '~/types'

type NoteOutcome = {
  status: 'EXTRAIDO' | 'NAO_EXTRAIDO' | 'DUPLICADO'
  invoiceId?: number
  confidence?: string
  warnings?: string[]
  reason?: string
  missing?: string[]
}

type FileOutcome = {
  filename: string
  notes: NoteOutcome[]
}

function describe(note: NoteOutcome): string {
  if (note.status === 'NAO_EXTRAIDO') {
    const missing = note.missing?.length ? ` (${note.missing.join(', ')})` : ''
    return `${note.reason ?? ''}${missing}`
  }
  return note.confidence ?? ''
}

export default function Upload({
  results,
  maxFiles,
}: InertiaProps<{ results: FileOutcome[] | null; maxFiles: number }>) {
  return (
    <Page title="Enviar PDFs" description={`Até ${maxFiles} arquivos PDF por envio.`}>
      <Section>
        <Form route="upload.store" encType="multipart/form-data" className="stack">
          <div className="field">
            <label className="field__label" htmlFor="files">
              Arquivos PDF
            </label>
            <input id="files" name="files" type="file" accept="application/pdf" multiple required />
          </div>
          <div>
            <button type="submit" className="btn btn--primary">
              Enviar
            </button>
          </div>
        </Form>
      </Section>

      {results && (
        <Section title="Resultado">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Arquivo</th>
                  <th>Situação</th>
                  <th>Detalhe</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {results.flatMap((file) =>
                  file.notes.map((note, index) => (
                    <tr key={`${file.filename}-${note.invoiceId ?? note.reason}-${index}`}>
                      <td>{file.filename}</td>
                      <td>
                        <span className="tag">{note.status}</span>
                      </td>
                      <td>{describe(note)}</td>
                      <td>
                        {note.invoiceId !== undefined && (
                          <Link
                            route="invoices.show"
                            routeParams={{ id: note.invoiceId }}
                            className="btn btn--ghost btn--sm"
                          >
                            Ver nota
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </Page>
  )
}

Upload.layout = [AppLayout]
