import { Link } from 'react-router-dom'
import { ArrowRight, Check, Lock } from 'lucide-react'
import { topicPath } from '../utils/languageRoutes'
import { topicEmoji } from '../utils/topicEmoji'
import { Faces } from './Social'

const mono = 'font-mono tabular-nums'

/** "10 easy · 7 medium · 3 hard", leaving out levels the topic does not have. */
function mix(difficulty) {
  return [['easy', difficulty.easy], ['medium', difficulty.medium], ['hard', difficulty.hard]]
    .filter(([, n]) => n > 0)
    .map(([label, n]) => `${n} ${label}`)
    .join(' · ')
}

// Same as the server: points for solving a question of each level.
const POINTS = { easy: 10, medium: 20, hard: 30 }
const pointsIn = (d) => d.easy * POINTS.easy + d.medium * POINTS.medium + d.hard * POINTS.hard

/** The topic's mix of easy, medium and hard questions as one small segmented bar (green, amber, red). */
function DifficultyBar({ difficulty, className = 'w-16' }) {
  const total = difficulty.easy + difficulty.medium + difficulty.hard
  if (!total) return null
  return (
    <span className={`flex h-1.5 gap-px overflow-hidden rounded-full ${className}`} title={mix(difficulty)} aria-label={mix(difficulty)} role="img">
      {difficulty.easy > 0 && <span className="h-full bg-success" style={{ flexGrow: difficulty.easy }} />}
      {difficulty.medium > 0 && <span className="h-full bg-warn" style={{ flexGrow: difficulty.medium }} />}
      {difficulty.hard > 0 && <span className="h-full bg-danger" style={{ flexGrow: difficulty.hard }} />}
    </span>
  )
}

/** Who else is on this topic: faces and how many, or how many finished it. */
function Learners({ social, className = '' }) {
  if (!social?.learners) return null
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] text-fg-muted tabular-nums ${className}`} title={`${social.learners} learning${social.finished ? ` · ${social.finished} finished` : ''}`}>
      <Faces people={social.faces.slice(0, 3)} size="size-5 text-[7.5px] tracking-tight" />
      <span><span className="font-semibold text-fg">{social.learners}</span><span className="max-lg:hidden"> learning</span></span>
    </span>
  )
}

function MiniBar({ percent, done }) {
  return (
    <span className="block h-1 w-16 overflow-hidden rounded-full bg-inset" aria-hidden="true">
      <span className={`block h-full rounded-full ${done ? 'bg-success' : 'bg-fg'}`} style={{ width: `${percent}%` }} />
    </span>
  )
}

/**
 * One topic as a step on the path: a small node on a continuous line, and the topic beside it. The topic you
 * are on is opened up with its next question. `first`/`last` trim the line at the ends; the line is solid
 * through finished topics (`prevDone` colours the half above the node).
 */
export default function TopicCard({ topic, step, language = 'c', index = 0, isNext = false, next = null, nextTo = null, first = false, last = false, prevDone = false, social = null }) {
  const { slug, name, description, total, completed, percent, difficulty, locked, questionCount } = topic
  const empty = total === 0
  const done = percent === 100 && total > 0
  const started = completed > 0 && !done
  const interactive = !locked && !empty
  const action = empty ? 'Coming soon' : completed === 0 ? 'Start' : done ? 'Review' : 'Continue'

  // The line is solid through finished topics and dashed for the road still ahead.
  const ahead = { backgroundImage: 'repeating-linear-gradient(to bottom, var(--line-strong) 0 4px, transparent 4px 9px)' }

  let node
  if (done) {
    node = (
      <span className="grid size-7 place-items-center rounded-full bg-fg text-bg shadow-[0_0_0_4px_var(--surface)]">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    )
  } else if (isNext) {
    // You are here: the biggest node, with a soft pulse around it.
    node = (
      <span className="relative grid size-9 place-items-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-fg/25 [animation-duration:2.2s] motion-reduce:hidden" />
        <span className={`relative grid size-9 place-items-center rounded-full bg-fg text-[12px] font-bold text-bg shadow-[0_0_0_4px_var(--surface),0_0_0_5px_var(--line-strong)] ${mono}`}>{step}</span>
      </span>
    )
  } else if (locked) {
    node = (
      <span className="grid size-6 place-items-center rounded-full border border-line bg-surface-2 text-fg-subtle shadow-[0_0_0_4px_var(--surface)]">
        <Lock className="size-2.5" />
      </span>
    )
  } else if (started) {
    // Started: the outline is a small progress ring for this topic.
    const r = 12
    const c = 2 * Math.PI * r
    node = (
      <span className="relative grid size-7 place-items-center rounded-full shadow-[0_0_0_4px_var(--surface)]">
        <svg viewBox="0 0 28 28" className="absolute inset-0 -rotate-90">
          <circle cx="14" cy="14" r={r} fill="var(--surface)" stroke="var(--line-strong)" strokeWidth="2.5" />
          <circle cx="14" cy="14" r={r} fill="none" stroke="var(--fg)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(percent, 8) / 100)} />
        </svg>
        <span className={`relative text-[10.5px] font-semibold text-fg ${mono}`}>{step}</span>
      </span>
    )
  } else {
    node = (
      <span className={`grid size-6 place-items-center rounded-full border border-line-strong bg-surface text-[10px] font-medium text-fg-subtle shadow-[0_0_0_4px_var(--surface)] ${mono}`}>{step}</span>
    )
  }

  const rail = (
    <span className="relative flex w-9 shrink-0 justify-center self-stretch" aria-hidden="true">
      {!first && <span className={`absolute top-0 h-1/2 w-0.5 rounded-full ${prevDone ? 'bg-fg' : ''}`} style={prevDone ? undefined : ahead} />}
      {!last && <span className={`absolute bottom-0 h-1/2 w-0.5 rounded-full ${done ? 'bg-fg' : ''}`} style={done ? undefined : ahead} />}
      <span className="relative z-[1] my-auto">{node}</span>
    </span>
  )

  if (isNext && interactive) {
    return (
      <li style={{ '--i': index }} className="flex gap-3">
        {rail}
        <div className="my-1.5 min-w-0 flex-1 rounded-xl border border-line-strong bg-surface-2 p-4">
          <div className="flex items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface text-2xl" aria-hidden="true">{topicEmoji(slug)}</span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <Link to={topicPath(language, slug)} className="font-semibold tracking-tight text-fg hover:underline">{name}</Link>
                <span className="rounded-full bg-fg px-2 py-px text-[10.5px] font-semibold text-bg">You are here</span>
              </p>
              <p className="mt-0.5 truncate text-[13px] text-fg-muted">{next ? <>Next: <span className="text-fg">{next.title}</span></> : description}</p>
            </div>
            <Link to={nextTo ?? topicPath(language, slug)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-cta px-3.5 text-[13px] font-medium text-cta-fg transition-opacity hover:opacity-90 max-sm:hidden">
              {completed ? 'Continue' : 'Start'} <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-3.5 flex items-center gap-3">
            <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={`${name} progress`} className="h-1.5 flex-1 overflow-hidden rounded-full bg-inset">
              <div className="h-full rounded-full bg-fg transition-[width] duration-700" style={{ width: `${Math.max(percent, completed ? 2 : 0)}%` }} />
            </div>
            <span className={`shrink-0 text-xs text-fg-subtle ${mono}`}>{completed}/{total}</span>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-fg-subtle">
            <DifficultyBar difficulty={difficulty} className="w-20" />
            <span>{mix(difficulty)}</span>
            <span className="ml-auto flex items-center gap-3">
              {social?.learners > 0 && <Learners social={social} />}
              <span className="font-medium text-fg-muted">{total - completed} left</span>
            </span>
          </div>
          <Link to={nextTo ?? topicPath(language, slug)} className="mt-3 flex h-10 items-center justify-center gap-1.5 rounded-lg bg-cta text-[13px] font-medium text-cta-fg sm:hidden">
            {completed ? 'Continue' : 'Start'} <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </li>
    )
  }

  const row = (
    <>
      <span className={`grid size-10 shrink-0 place-items-center rounded-xl bg-inset text-xl transition-transform group-hover:scale-105 ${locked ? 'grayscale' : ''} ${done ? 'opacity-80' : ''}`} aria-hidden="true">{topicEmoji(slug)}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={`truncate text-[14.5px] font-medium ${locked ? 'text-fg-muted' : done ? 'text-fg-muted' : 'text-fg'}`}>{name}</span>
          {empty && <span className="shrink-0 text-[11px] text-fg-subtle">Coming soon</span>}
        </span>
        <span className="block truncate text-[12.5px] text-fg-subtle">{description}</span>
      </span>
      {/* What helps you choose: the difficulty mix and reward before you start, your progress after. */}
      {interactive && (
        <span className="flex shrink-0 items-center gap-3 max-sm:hidden">
          <Learners social={social} className="max-md:hidden" />
          {done ? (
            <span className={`inline-flex items-center gap-1.5 text-xs text-success ${mono}`}><Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" />{completed}/{total}</span>
          ) : started ? (
            <>
              <MiniBar percent={percent} />
              <span className={`w-11 text-right text-xs text-fg-muted ${mono}`}>{completed}/{total}</span>
            </>
          ) : (
            <>
              <DifficultyBar difficulty={difficulty} />
              <span className={`w-14 text-right text-xs text-fg-subtle ${mono}`}>{pointsIn(difficulty)} pts</span>
            </>
          )}
        </span>
      )}
      {!interactive && <span className={`shrink-0 text-xs text-fg-subtle ${mono}`}>{locked ? questionCount : total} questions</span>}
      {interactive && (
        // A round arrow that grows into a "Start" / "Continue" / "Review" pill on hover.
        <span className="flex h-7 shrink-0 items-center rounded-full pl-0 text-fg-subtle transition-all duration-200 group-hover:bg-fg group-hover:pl-3 group-hover:text-bg group-focus-visible:bg-fg group-focus-visible:pl-3 group-focus-visible:text-bg">
          <span className="max-w-0 overflow-hidden text-[12px] font-medium whitespace-nowrap transition-all duration-200 group-hover:max-w-20 group-focus-visible:max-w-20">{action}</span>
          <span className="grid size-7 place-items-center">
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
        </span>
      )}
    </>
  )
  const rowCls = `group my-0.5 flex min-w-0 flex-1 items-center gap-3.5 rounded-xl px-3 py-3 ${locked ? 'opacity-60' : ''}`

  return (
    <li style={{ '--i': index }} className="flex gap-3">
      {rail}
      {interactive
        ? <Link to={topicPath(language, slug)} aria-label={`${action} ${name}`} className={`${rowCls} transition-colors hover:bg-surface-2`}>{row}</Link>
        : <div className={rowCls}>{row}</div>}
    </li>
  )
}
