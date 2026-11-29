import { Link } from 'react-router-dom'
import { ArrowRight, Lock, Check } from 'lucide-react'
import { topicPath } from '../utils/languageRoutes'

function levelOf(difficulty) {
  return difficulty.hard > 0 && difficulty.medium >= 5
    ? 'Easy to Hard'
    : difficulty.medium > 0
      ? 'Easy to Medium'
      : 'Easy'
}

// One row of the course outline. Unlocked rows are a single link target.
export default function TopicCard({ topic, language = 'c', index = 0, isNext = false }) {
  const { slug, name, description, total, completed, percent, difficulty, locked, questionCount } = topic
  const empty = total === 0
  const done = percent === 100 && total > 0
  const action = empty ? 'Coming soon' : completed === 0 ? 'Start' : done ? 'Review' : 'Continue'
  const interactive = !locked && !empty

  const body = (
    <>
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-md border font-mono text-[13px] ${
          done ? 'border-success/40 bg-success-soft text-success' : isNext ? 'border-fg bg-fg text-bg' : 'border-line bg-surface-2 text-fg-subtle'
        }`}
      >
        {done ? <Check className="size-4" aria-hidden="true" /> : String(topic.order).padStart(2, '0')}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 className="text-sm font-medium text-fg">{name}</h3>
          {isNext && <span className="rounded-full bg-fg px-1.5 py-px text-[11px] font-medium text-bg">Up next</span>}
          {locked && <Lock className="size-3.5 text-fg-subtle" aria-label="Locked" />}
        </div>
        <p className="mt-0.5 line-clamp-1 text-[13px] text-fg-subtle">{description}</p>
      </div>

      <div className="hidden w-28 shrink-0 text-xs text-fg-muted sm:block">
        <p className="font-mono tabular-nums">{locked ? questionCount : total} {(locked ? questionCount : total) === 1 ? 'question' : 'questions'}</p>
        {!locked && <p className="text-fg-subtle">{levelOf(difficulty)}</p>}
      </div>

      <div className="hidden w-32 shrink-0 md:block">
        {locked ? null : empty ? (
          <span className="text-xs text-fg-subtle">No questions yet</span>
        ) : (
          <>
            <div className="mb-1.5 flex justify-between font-mono text-xs tabular-nums text-fg-muted">
              <span>{completed}/{total}</span>
              <span className="font-medium text-fg">{percent}%</span>
            </div>
            <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={`${name} progress`} className="h-1 w-full overflow-hidden rounded-full bg-inset">
              <div className={`h-full rounded-full ${done ? 'bg-success' : 'bg-fg'}`} style={{ width: `${percent}%` }} />
            </div>
          </>
        )}
      </div>

      <span className={`flex w-24 shrink-0 items-center justify-end gap-1.5 text-[13px] font-medium ${interactive ? 'text-fg-muted group-hover:text-fg' : 'text-fg-subtle'}`}>
        {locked ? 'Locked' : action}
        {interactive && <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />}
      </span>
    </>
  )

  const cls = `group flex items-center gap-4 border-b border-line px-4 py-3.5 last:border-b-0 ${locked ? 'opacity-70' : ''}`

  return (
    <li style={{ '--i': index }} className={isNext ? 'bg-surface-2' : ''}>
      {interactive ? (
        <Link to={topicPath(language, slug)} aria-label={`${action} ${name}`} className={`${cls} transition-colors hover:bg-surface-2`}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  )
}
