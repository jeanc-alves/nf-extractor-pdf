import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import Badge from '~/components/badge'
import { FAILURE_LABELS, STATUS_LABELS, STATUS_TONES } from '~/lib/labels'
import { Form, Link } from '@adonisjs/inertia/react'
import { CloudUpload, Loader2 } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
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

const KILOBYTE = 1024

function formatSize(bytes: number): string {
  if (bytes < KILOBYTE * KILOBYTE) return `${Math.max(1, Math.round(bytes / KILOBYTE))} KB`
  return `${(bytes / KILOBYTE / KILOBYTE).toFixed(1)} MB`
}

function describe(note: NoteOutcome): string {
  if (note.status === 'NAO_EXTRAIDO') {
    const reason = FAILURE_LABELS[note.reason ?? ''] ?? note.reason ?? ''
    return note.missing?.length ? `${reason}: ${note.missing.join(', ')}` : reason
  }
  if (note.status === 'DUPLICADO') return 'Nota já cadastrada'
  return note.confidence === 'OK' ? 'Todos os dados conferem' : 'Extraída com alertas'
}

function countStatus(results: FileOutcome[], status: NoteOutcome['status']): number {
  return results.reduce(
    (total, file) => total + file.notes.filter((note) => note.status === status).length,
    0
  )
}

function Dropzone({ maxFiles }: { maxFiles: number }) {
  const input = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [dragging, setDragging] = useState(false)

  const sync = () => setFiles(Array.from(input.current?.files ?? []))

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    if (input.current) {
      input.current.files = event.dataTransfer.files
      sync()
    }
  }

  const tooMany = files.length > maxFiles

  return (
    <>
      <label
        className="dropzone"
        data-active={dragging}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <CloudUpload className="dropzone__icon" size={38} />
        <span className="dropzone__title">Arraste os PDFs aqui ou clique para escolher</span>
        <span className="dropzone__hint">
          Até {maxFiles} arquivos por envio, 5 MB cada. Notas já cadastradas são ignoradas.
        </span>
        <input
          ref={input}
          name="files[]"
          type="file"
          accept="application/pdf"
          multiple
          required
          onChange={sync}
        />
      </label>

      {files.length > 0 && (
        <ul className="filelist">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`}>
              <span>{file.name}</span>
              <span>{formatSize(file.size)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="upload-bar">
        <span className="stat__hint" style={{ color: tooMany ? 'var(--danger)' : undefined }}>
          {files.length === 0
            ? 'Nenhum arquivo selecionado'
            : `${files.length} arquivo(s) selecionado(s)${tooMany ? ` (máximo ${maxFiles})` : ''}`}
        </span>
        <button type="submit" className="btn btn--primary" disabled={files.length === 0 || tooMany}>
          Enviar e extrair
        </button>
      </div>
    </>
  )
}

function Results({ results }: { results: FileOutcome[] }) {
  return (
    <>
      <div className="stats" style={{ marginTop: 18 }}>
        <div className="stat stat--ok">
          <div className="stat__label">Extraídas</div>
          <div className="stat__value">{countStatus(results, 'EXTRAIDO')}</div>
        </div>
        <div className="stat stat--accent">
          <div className="stat__label">Duplicadas</div>
          <div className="stat__value">{countStatus(results, 'DUPLICADO')}</div>
        </div>
        <div className="stat stat--danger">
          <div className="stat__label">Não extraídas</div>
          <div className="stat__value">{countStatus(results, 'NAO_EXTRAIDO')}</div>
        </div>
        <div className="stat">
          <div className="stat__label">Arquivos enviados</div>
          <div className="stat__value">{results.length}</div>
        </div>
      </div>

      <section className="card">
        <h2 className="card__title">Resultado por arquivo</h2>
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
                    <td className="cell-main">{file.filename}</td>
                    <td>
                      <Badge tone={STATUS_TONES[note.status]}>{STATUS_LABELS[note.status]}</Badge>
                    </td>
                    <td>{describe(note)}</td>
                    <td>
                      {note.invoiceId !== undefined && (
                        <Link
                          route="invoices.show"
                          routeParams={{ id: note.invoiceId }}
                          className="btn btn--secondary btn--sm"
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
      </section>
    </>
  )
}

export default function Upload({
  results,
  maxFiles,
}: InertiaProps<{ results: FileOutcome[] | null; maxFiles: number }>) {
  return (
    <Page
      title="Enviar PDFs"
      description="Envie notas fiscais em PDF. O sistema lê o texto do arquivo e cadastra os dados."
    >
      <section className="card">
        <Form route="upload.store" encType="multipart/form-data">
          {({ processing }) => (
            <>
              <Dropzone maxFiles={maxFiles} />
              {processing && (
                <p className="stat__hint" style={{ marginTop: 12 }}>
                  <Loader2 size={14} className="spin" /> Processando os arquivos…
                </p>
              )}
            </>
          )}
        </Form>
      </section>

      {results && <Results results={results} />}
    </Page>
  )
}

Upload.layout = [AppLayout]
