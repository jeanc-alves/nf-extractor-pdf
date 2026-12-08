import { router } from '@inertiajs/react'
import { useEffect } from 'react'

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return TYPING_TAGS.has(target.tagName) || target.isContentEditable
}

function hasModifier(event: KeyboardEvent): boolean {
  return event.ctrlKey || event.altKey || event.metaKey || event.shiftKey
}

/** Setas trocam de item (nota, falha…) e Esc volta à lista; `null` desliga a tecla (ponta da lista). */
export function useListShortcuts(urls: {
  previous: string | null
  next: string | null
  list: string
}) {
  const { previous, next, list } = urls
  useEffect(() => {
    const targets: Record<string, string | null> = {
      ArrowLeft: previous,
      ArrowRight: next,
      Escape: list,
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || hasModifier(event) || isTyping(event.target)) return
      const url = targets[event.key]
      if (!url) return
      event.preventDefault()
      router.visit(url)
    }
    globalThis.addEventListener('keydown', onKeyDown)
    return () => globalThis.removeEventListener('keydown', onKeyDown)
  }, [previous, next, list])
}
