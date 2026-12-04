import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

/**
 * Exibe a chave de API em claro uma única vez. O token vive só no estado do
 * componente: fechar o diálogo ou navegar o descarta, e o servidor não o guarda.
 */
export default function ApiKeyDialog({ token, onClose }: { token: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    await navigator.clipboard.writeText(token)
    setCopied(true)
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="api-key-title">
        <h2 id="api-key-title" className="section__title">
          Chave de API
        </h2>
        <p className="section__description">
          Copie agora. Por segurança, esta chave <strong>não será exibida novamente</strong>. Se
          perdê-la, gere uma nova.
        </p>
        <code className="dialog__key mono">{token}</code>
        <div className="row-actions">
          <button type="button" className="btn btn--secondary btn--sm" onClick={copy}>
            {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copiada' : 'Copiar'}
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
            Já guardei a chave
          </button>
        </div>
      </div>
    </div>
  )
}
