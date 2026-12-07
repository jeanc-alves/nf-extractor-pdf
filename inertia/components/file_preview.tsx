import { useState } from 'react'

/** Visualizador de PDF do navegador: sem painel de miniaturas, página ajustada à largura. */
const PDF_VIEWER_PARAMS = '#navpanes=0&view=FitH'
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.bmp']

/** O visualizador de PDF toma o foco ao carregar; devolvê-lo à página mantém as setas e o Esc funcionando. */
function releaseFocus() {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}

/** Mostra o arquivo original (PDF ou imagem) embutido na página. */
export default function FilePreview({ src, filename }: { src: string; filename: string }) {
  const [missing, setMissing] = useState(false)
  const isImage = IMAGE_EXTENSIONS.some((ext) => filename.toLowerCase().endsWith(ext))

  if (missing) return <p className="stat__hint">Arquivo original não disponível.</p>
  if (isImage) {
    return (
      <img
        className="preview__image"
        src={src}
        alt={`Arquivo ${filename}`}
        onError={() => setMissing(true)}
      />
    )
  }
  return (
    <iframe
      className="preview__frame"
      src={`${src}${PDF_VIEWER_PARAMS}`}
      onLoad={releaseFocus}
      title={`Arquivo ${filename}`}
    />
  )
}
