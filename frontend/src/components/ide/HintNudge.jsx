import { Lightbulb } from 'lucide-react'
import { Description } from './ProblemPanel'

/**
 * Shown in the results after a failed submit, when the question has a hint. The hint opens right here,
 * so the student does not have to go back to the problem (another tab on a phone) to find it.
 */
export default function HintNudge({ hint, open, onOpen }) {
  if (!hint) return null

  if (open) {
    return (
      <aside aria-label="Hint" className="mb-3 rounded-2xl border border-line bg-surface-2 p-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-fg">
          <Lightbulb className="size-4 text-accent-text" aria-hidden="true" /> Hint
        </p>
        <div className="text-sm leading-relaxed text-fg-muted [&>p:last-child]:mb-0">
          <Description text={hint} />
        </div>
      </aside>
    )
  }

  return (
    <aside aria-label="Hint available" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2 px-4 py-3">
      <p className="flex items-center gap-2 text-sm text-fg">
        <Lightbulb className="size-4 shrink-0 text-accent-text" aria-hidden="true" />
        Want a hint first?
      </p>
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex h-8 items-center rounded-full border border-line-strong px-3 text-[13px] font-medium text-fg transition-colors hover:bg-surface"
      >
        Show hint
      </button>
    </aside>
  )
}
