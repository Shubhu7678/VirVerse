import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ChevronUp, Sparkles } from 'lucide-react'
import { fetchSimilarTasks } from '../../api/tasks'
import useAsync from '../../hooks/useAsync'
import { DifficultyBadge } from '../Badges'
import { buttonClasses } from '../buttonStyles'
import { taskPath, topicPath } from '../../utils/languageRoutes'

/**
 * Replaces the Submit button once a question is solved: a main "Next question" button, and beside it a small
 * "Recommended" menu with three questions chosen because of the one just solved.
 */
export default function NextStep({ task, nextSlug }) {
  const navigate = useNavigate()
  const { data: similar } = useAsync(() => fetchSimilarTasks(task.slug), `similar-${task.slug}`)
  const [open, setOpen] = useState(false)
  const root = useRef(null)

  // Close the menu on Escape or a click anywhere else.
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    const onDown = (e) => { if (root.current && !root.current.contains(e.target)) setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown) }
  }, [open])

  const target = nextSlug ?? similar?.[0]?.slug
  const go = () => navigate(target ? taskPath(task.language, target) : topicPath(task.language, task.category))

  return (
    <div ref={root} className="relative flex items-center gap-2" data-tour="next-step">
      <button type="button" onClick={go} className={buttonClasses({ fullWidth: false, className: 'group pr-3 font-semibold' })}>
        {target ? 'Next question' : 'Back to topic'}
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
      {similar?.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={open}
            title="Questions like this one"
            className={buttonClasses({ variant: 'ghost', fullWidth: false, className: `gap-1.5 px-3 ${open ? 'bg-surface-2 text-fg' : ''}` })}
          >
            <Sparkles className="size-4" aria-hidden="true" />
            <span className="max-sm:sr-only">Recommended</span>
            <span className="font-mono text-xs text-fg-subtle tabular-nums" aria-label={`${similar.length} questions`}>{similar.length}</span>
            <ChevronUp className={`size-3.5 text-fg-subtle transition-transform ${open ? '' : 'rotate-180'}`} aria-hidden="true" />
          </button>
          {open && (
            <ul role="menu" aria-label="Recommended questions" className="animate-pop absolute bottom-full left-0 z-30 mb-2 w-80 max-w-[calc(100vw-2rem)] space-y-1 rounded-2xl border border-line-strong bg-surface p-2 shadow-pop">
              <li role="none" className="px-3 pt-1.5 pb-1">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-fg"><Sparkles className="size-3.5" aria-hidden="true" /> Recommended for you</p>
                <p className="text-xs text-fg-subtle">Picked because you just solved this one</p>
              </li>
              {similar.map((r) => (
                <li key={r.slug} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => navigate(taskPath(r.language, r.slug))}
                    className="flex w-full flex-col items-start gap-1 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface-2"
                  >
                    <span className="text-sm font-medium text-fg">{r.title}</span>
                    <span className="flex flex-wrap items-center gap-2 text-xs text-fg-subtle"><DifficultyBadge level={r.difficulty} /><span>{r.reason}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
