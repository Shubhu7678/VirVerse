import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { topicPath } from '../utils/languageRoutes'
import { topicEmoji } from '../utils/topicEmoji'

function levelOf(difficulty) {
  return difficulty.hard > 0 && difficulty.medium >= 5
    ? 'Easy to Hard'
    : difficulty.medium > 0
      ? 'Easy to Medium'
      : 'Easy'
}

// One topic as a card. Unlocked cards are a single link target; the whole card lifts on hover.
export default function TopicCard({ topic, language = 'c', index = 0, isNext = false }) {
  const { slug, name, description, total, completed, percent, difficulty, locked, questionCount } = topic
  const empty = total === 0
  const done = percent === 100 && total > 0
  const started = completed > 0 && !done
  const count = locked ? questionCount : total
  const action = empty ? 'Coming soon' : completed === 0 ? 'Start' : done ? 'Review' : 'Continue'
  const interactive = !locked && !empty

  const status = locked
    ? { text: '🔒 Locked', cls: 'border-line text-fg-subtle' }
    : empty
      ? { text: 'Coming soon', cls: 'border-line text-fg-subtle' }
      : done
        ? { text: '✅ Done', cls: 'border-line-strong text-fg' }
        : isNext
          ? { text: '🚀 Up next', cls: 'border-fg bg-fg text-bg' }
          : started
            ? { text: 'In progress', cls: 'border-line-strong text-fg-muted' }
            : null

  const body = (
    <>
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl border text-xl transition-transform group-hover:scale-110 ${isNext ? 'border-line-strong bg-surface' : 'border-line bg-surface-2'} ${locked ? 'grayscale' : ''}`} aria-hidden="true">
        {topicEmoji(slug)}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h3 className="min-w-0 truncate text-sm font-semibold tracking-tight text-fg">{name}</h3>
          {status && <span className={`shrink-0 rounded-full border px-2 py-px text-[11px] font-medium ${status.cls}`}>{status.text}</span>}
        </div>
        <p className="mt-0.5 truncate text-xs text-fg-muted">{description}</p>
        <div className="mt-2 flex items-center gap-2.5">
          {!locked && !empty ? (
            <>
              <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={`${name} progress`} className="h-1 flex-1 overflow-hidden rounded-full bg-inset">
                <div className={`h-full rounded-full transition-[width] duration-700 ${done ? 'bg-success' : 'bg-fg'}`} style={{ width: `${percent}%` }} />
              </div>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-fg-subtle">{completed}/{total} · {levelOf(difficulty)}</span>
            </>
          ) : (
            <span className="min-w-0 truncate font-mono text-[11px] tabular-nums text-fg-subtle">{count} {count === 1 ? 'question' : 'questions'}{locked ? ' · ask your admin to unlock' : ''}</span>
          )}
        </div>
      </div>

      {interactive && <ArrowRight className="size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />}
    </>
  )

  const cls = `group flex items-center gap-3.5 rounded-xl border px-4 py-3 ${isNext ? 'border-line bg-surface-2' : locked ? 'border-dashed border-line-strong bg-surface opacity-75' : 'border-line bg-surface'}`

  return (
    <li style={{ '--i': index }} className="min-w-0">
      {interactive ? (
        <Link to={topicPath(language, slug)} aria-label={`${action} ${name}`} className={`${cls} transition-colors hover:border-line-strong hover:bg-surface-2`}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  )
}
