import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, Search } from 'lucide-react'

/** Jump to any page: type a few letters, move with the arrow keys, press Enter. `items` are { label, to }. */
export default function QuickSearch({ open, onClose, items }) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const input = useRef(null)

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return items.filter((item) => !needle || item.label.toLowerCase().includes(needle)).slice(0, 8)
  }, [items, query])

  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])

  if (!open) return null

  const go = (item) => {
    if (!item) return
    onClose()
    setQuery('')
    navigate(item.to)
  }
  const close = () => { onClose(); setQuery('') }

  const onKeyDown = (e) => {
    if (e.key === 'Escape') close()
    else if (e.key === 'ArrowDown') { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); go(results[index]) }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]" onKeyDown={onKeyDown}>
      <button type="button" className="absolute inset-0 cursor-default" style={{ background: 'var(--overlay)' }} onClick={close} aria-label="Close search" tabIndex={-1} />
      <div role="dialog" aria-modal="true" aria-label="Quick search" className="animate-pop relative w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />
          <input
            ref={input}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setIndex(0) }}
            placeholder="Search pages"
            aria-label="Search pages"
            autoComplete="off"
            className="h-12 min-w-0 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle focus-visible:outline-none"
          />
          <kbd className="rounded border border-line px-1.5 font-mono text-[10px] text-fg-subtle">Esc</kbd>
        </div>
        <ul role="listbox" aria-label="Pages" className="max-h-80 overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-fg-subtle">Nothing matches “{query}”.</li>}
          {results.map((item, i) => (
            <li key={item.to + item.label} role="option" aria-selected={i === index}>
              <button
                type="button"
                onClick={() => go(item)}
                onMouseEnter={() => setIndex(i)}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${i === index ? 'bg-surface-2 text-fg' : 'text-fg-muted'}`}
              >
                <span className="min-w-0 truncate">{item.label}</span>
                {i === index && <CornerDownLeft className="size-3.5 shrink-0 text-fg-subtle" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
