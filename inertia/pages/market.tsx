import Badge from '~/components/badge'
import Page from '~/components/page'
import AppLayout from '~/layouts/app'
import { CONFIDENCE_TONES } from '~/lib/labels'
import { formatDate, formatMoney } from '~/lib/format'
import { Form } from '@adonisjs/inertia/react'
import { CloudUpload, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import type { InertiaProps } from '~/types'

type Item = {
  sequence: string
  code: string
  description: string
  quantity: string | null
  unit: string | null
  unitPrice: string
  total: string
}

type Check = { label: string; ok: boolean; detail: string }

type Receipt = {
  issuerName: string | null
  issuerAddress: string | null
  issuerDocument: string | null
  accessKey: string | null
  accessKeySource: 'QR' | 'OCR' | null
  number: string | null
  series: string | null
  issuedOn: string | null
  issuedTime: string | null
  protocol: string | null
  itemCount: number | null
  total: string | null
  payable: string | null
  discount: string | null
  payments: { method: string; amount: string }[]
  items: Item[]
  checks: Check[]
  confidence: 'OK' | 'ALERTA'
}

type Result = {
  filename: string
  receipt: Receipt | null
  reason: string | null
  rotation: number | null
  mode: 'inteira' | 'recorte' | 'faixas' | null
  rawText: string | null
}

const REASONS: Record<string, string> = {
  OCR_DESLIGADO: 'OCR desligado (OCR_ENABLED=false)',
  CUPOM_NAO_RECONHECIDO: 'Nenhum item de cupom foi reconhecido na imagem',
  ARQUIVO_INVALIDO: 'Arquivo inválido, ilegível ou extensão não aceita',
}

function Dropzone() {
  const input = useRef<HTMLInputElement>(null)
  const [count, setCount] = useState(0)
  const [dragging, setDragging] = useState(false)

  /** Ctrl+V com uma imagem copiada: preenche o campo e já envia. */
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const images = Array.from(event.clipboardData?.files ?? []).filter((file) =>
        file.type.startsWith('image/')
      )
      if (images.length === 0 || !input.current) return
      event.preventDefault()
      const transfer = new DataTransfer()
      for (const image of images) transfer.items.add(image)
      input.current.files = transfer.files
      setCount(images.length)
      input.current.form?.requestSubmit()
    }
    globalThis.addEventListener('paste', onPaste)
    return () => globalThis.removeEventListener('paste', onPaste)
  }, [])

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    if (input.current) {
      input.current.files = event.dataTransfer.files
      setCount(input.current.files.length)
    }
  }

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
        <span className="dropzone__title">Escolha fotos de NFC-e de mercado (cupom térmico)</span>
        <span className="dropzone__hint">
          PDF, JPG, PNG, WEBP ou BMP, sem limite de tamanho por arquivo. Também dá para copiar uma
          imagem e colar aqui com Ctrl+V. Módulo de teste: nada é gravado no banco.
        </span>
        <input
          ref={input}
          name="files[]"
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp,image/bmp"
          multiple
          required
          onChange={() => setCount(input.current?.files?.length ?? 0)}
        />
      </label>
      <div className="upload-bar">
        <span className="stat__hint">
          {count === 0 ? 'Nenhum arquivo selecionado' : `${count} arquivo(s) selecionado(s)`}
        </span>
        <button type="submit" className="btn btn--primary" disabled={count === 0}>
          Ler cupom
        </button>
      </div>
    </>
  )
}

function Summary({ receipt }: { receipt: Receipt }) {
  const issued = `${formatDate(receipt.issuedOn)} ${receipt.issuedTime ?? ''}`.trim()
  return (
    <dl className="kv">
      <dt>Emitente</dt>
      <dd>{receipt.issuerName ?? '—'}</dd>
      <dt>Endereço</dt>
      <dd>{receipt.issuerAddress ?? '—'}</dd>
      <dt>CNPJ</dt>
      <dd>{receipt.issuerDocument ?? '—'}</dd>
      <dt>NFC-e / série</dt>
      <dd>
        {receipt.number ?? '—'} / {receipt.series ?? '—'}
      </dd>
      <dt>Emissão</dt>
      <dd>{issued}</dd>
      <dt>Protocolo</dt>
      <dd>{receipt.protocol ?? '—'}</dd>
      <dt>Chave de acesso</dt>
      <dd>
        {receipt.accessKey ?? '—'}
        {receipt.accessKeySource && <Badge type>{receipt.accessKeySource}</Badge>}
      </dd>
      <dt>Valor total</dt>
      <dd>{formatMoney(receipt.total)}</dd>
      <dt>Valor a pagar</dt>
      <dd>{formatMoney(receipt.payable)}</dd>
      <dt>Pagamento</dt>
      <dd>
        {receipt.payments.length === 0
          ? '—'
          : receipt.payments.map((p) => `${p.method} ${formatMoney(p.amount)}`).join(', ')}
      </dd>
    </dl>
  )
}

function Items({ items }: { items: Item[] }) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>Item</th>
            <th>Código</th>
            <th>Descrição</th>
            <th>Qtd.</th>
            <th>Unitário</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={`${item.sequence}-${item.code}`}>
              <td>{item.sequence}</td>
              <td>{item.code}</td>
              <td className="cell-main">{item.description}</td>
              <td>{item.quantity === null ? '—' : `${item.quantity} ${item.unit ?? ''}`}</td>
              <td>{formatMoney(item.unitPrice)}</td>
              <td>{formatMoney(item.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Checks({ checks }: { checks: Check[] }) {
  return (
    <ul className="filelist">
      {checks.map((check) => (
        <li key={`${check.label}-${check.detail}`}>
          <span>
            <Badge tone={check.ok ? 'ok' : 'warn'}>{check.ok ? 'Confere' : 'Divergente'}</Badge>{' '}
            {check.label}
          </span>
          <span>{check.detail}</span>
        </li>
      ))}
    </ul>
  )
}

function ResultCard({ result }: { result: Result }) {
  const { receipt } = result
  return (
    <section className="card">
      <h2 className="card__title">
        {result.filename}{' '}
        {receipt && <Badge tone={CONFIDENCE_TONES[receipt.confidence]}>{receipt.confidence}</Badge>}
      </h2>
      {receipt ? (
        <>
          <Summary receipt={receipt} />
          <Items items={receipt.items} />
          <h3 className="card__title" style={{ marginTop: 18 }}>
            Conferências (leitura {result.mode}, {result.rotation}° de correção)
          </h3>
          <Checks checks={receipt.checks} />
        </>
      ) : (
        <p>{REASONS[result.reason ?? ''] ?? result.reason}</p>
      )}
      {result.rawText && (
        <details style={{ marginTop: 18 }} open={receipt === null}>
          <summary>
            Texto lido pelo OCR{receipt === null && ` (melhor tentativa, ${result.rotation}°)`}
          </summary>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13, marginTop: 8 }}>{result.rawText}</pre>
        </details>
      )}
    </section>
  )
}

export default function Market({ results }: InertiaProps<{ results: Result[] | null }>) {
  return (
    <Page
      title="Notas de mercado (teste)"
      description="Envie fotos de NFC-e de supermercado. O sistema lê QR code e OCR, extrai itens e totais e confere os valores entre si."
    >
      <section className="card">
        <Form route="market.store" encType="multipart/form-data">
          {({ processing }) => (
            <>
              <Dropzone />
              {processing && (
                <p className="stat__hint" style={{ marginTop: 12 }}>
                  <Loader2 size={14} className="spin" /> Lendo as imagens (pode levar alguns
                  segundos cada)…
                </p>
              )}
            </>
          )}
        </Form>
      </section>
      {results?.map((result) => (
        <ResultCard key={result.filename} result={result} />
      ))}
    </Page>
  )
}

Market.layout = [AppLayout]
