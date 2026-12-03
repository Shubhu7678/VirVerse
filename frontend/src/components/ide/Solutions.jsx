import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, Copy, Crown, Heart, Lock, Sparkles, Zap } from 'lucide-react'
import { fetchSolutions, likeSolution } from '../../api/tasks'
import { getErrorMessage } from '../../api/client'
import Avatar from '../ui/Avatar'
import { Faces } from '../Social'
import { highlight } from '../../utils/highlight'
import { timeAgo } from '../../utils/timeAgo'

const SORTS = [['liked', 'Most liked'], ['short', 'Shortest'], ['new', 'Newest']]
const FOLD = 14

function Code({ code, language }) {
  const parts = useMemo(() => highlight(code, language), [code, language])
  return (
    <code>{parts.map((p, i) => (p.type ? <span key={i} className={`tok-${p.type}`}>{p.text}</span> : p.text))}</code>
  )
}

function CopyCode({ code }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch { /* the code can still be selected by hand */ }
  }
  return (
    <button type="button" onClick={copy} aria-label={copied ? 'Copied' : 'Copy code'} title={copied ? 'Copied' : 'Copy code'} className="absolute top-2 right-2 grid size-7 place-items-center rounded-md border border-line bg-surface text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 hover:text-fg focus-visible:opacity-100">
      {copied ? <Check className="size-3.5 text-success" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
    </button>
  )
}

/** One learner's accepted code, with who wrote it, its size and a like button. */
function SolutionCard({ solution, language, badges, onLike, mine = false }) {
  const [open, setOpen] = useState(false)
  const lines = solution.code.replace(/\n+$/, '').split('\n')
  const long = lines.length > FOLD + 2
  const shown = long && !open ? lines.slice(0, FOLD).join('\n') : lines.join('\n')
  return (
    <article className={`overflow-hidden rounded-xl border bg-surface ${mine ? 'border-success/40' : 'border-line'}`}>
      <header className="flex items-center gap-2.5 px-3.5 py-2.5">
        <Avatar name={solution.user.name} src={solution.user.avatarUrl} className="size-7 text-[10px]" />
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium text-fg">
            <span className="truncate">{mine ? 'Your solution' : solution.user.name}</span>
            {badges.map(([label, Icon, tone]) => (
              <span key={label} className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-px text-[10.5px] font-semibold ${tone}`}>
                <Icon className="size-3" aria-hidden="true" />{label}
              </span>
            ))}
          </p>
          <p className="text-[11.5px] text-fg-subtle tabular-nums">{solution.lines} lines · {timeAgo(solution.at)}</p>
        </div>
        {mine ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-[12px] text-fg-subtle tabular-nums" title="Likes from other learners">
            <Heart className="size-3.5" aria-hidden="true" />{solution.likes}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => onLike(solution)}
            aria-pressed={solution.liked}
            aria-label={`${solution.liked ? 'Unlike' : 'Like'} ${solution.user.name}'s solution (${solution.likes} likes)`}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[12.5px] font-medium tabular-nums transition-colors ${solution.liked ? 'border-danger/40 bg-danger-soft text-danger' : 'border-line text-fg-muted hover:border-line-strong hover:text-fg'}`}
          >
            <Heart className={`size-3.5 ${solution.liked ? 'fill-current' : ''}`} aria-hidden="true" />{solution.likes}
          </button>
        )}
      </header>
      <div className="group relative border-t border-line bg-bg">
        <pre className="overflow-x-auto px-3.5 py-3 font-mono text-[12.5px] leading-[1.65] text-fg"><Code code={shown} language={language} /></pre>
        <CopyCode code={solution.code} />
        {long && !open && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-bg to-transparent" aria-hidden="true" />}
      </div>
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="w-full border-t border-line py-2 text-[12px] font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg">
          {open ? 'Show less' : `Show all ${lines.length} lines`}
        </button>
      )}
    </article>
  )
}

/** Shown before the learner has solved the question: who solved it, and blurred cards behind a lock. */
function Locked({ data, onBack }) {
  const fake = [[78, 52, 64, 30, 70, 44], [60, 84, 38, 56], [70, 46, 58]]
  return (
    <div className="relative">
      <div className="pointer-events-none space-y-3 opacity-80 blur-[2px] select-none" aria-hidden="true">
        {fake.map((rows, i) => (
          <div key={i} className="rounded-xl border border-line bg-surface">
            <div className="flex items-center gap-2.5 px-3.5 py-2.5"><span className="size-7 rounded-full bg-surface-2" /><span className="h-2.5 w-24 rounded bg-surface-2" /></div>
            <div className="space-y-2 border-t border-line bg-bg px-3.5 py-3">
              {rows.map((w, j) => <div key={j} className="h-2.5 rounded bg-surface-2" style={{ width: `${w}%` }} />)}
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-0 grid place-items-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-line-strong bg-surface p-5 text-center shadow-xl">
          <span className="mx-auto grid size-10 place-items-center rounded-full bg-surface-2"><Lock className="size-4.5 text-fg" aria-hidden="true" /></span>
          {data.count > 0 ? (
            <>
              <p className="mt-3 text-[15px] font-semibold text-fg">Solve it to unlock {data.count} {data.count === 1 ? 'solution' : 'solutions'}</p>
              {data.faces.length > 0 && (
                <div className="mt-2 flex items-center justify-center gap-2 text-[12.5px] text-fg-muted">
                  <Faces people={data.faces} size="size-5 text-[7.5px] tracking-tight" />
                  <span>{data.faces[0].name}{data.count > 1 ? ` and ${data.count - 1} more` : ''} solved it</span>
                </div>
              )}
              <p className="mt-2 text-[12.5px] leading-relaxed text-fg-muted">Then see how others wrote it, compare it with yours and like the best ones. It stays locked until then, so it never spoils the answer.</p>
            </>
          ) : (
            <>
              <p className="mt-3 text-[15px] font-semibold text-fg">Nobody has solved this yet</p>
              <p className="mt-2 text-[12.5px] leading-relaxed text-fg-muted">Be the first. Your solution will be the first one others see here.</p>
            </>
          )}
          <button type="button" onClick={onBack} className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full bg-cta px-4 text-[13px] font-medium text-cta-fg transition-colors hover:bg-cta-hover">
            <ArrowLeft className="size-3.5" aria-hidden="true" /> Back to the question
          </button>
        </div>
      </div>
    </div>
  )
}

/** The Solutions tab: how other learners solved this question, once you have solved it too. */
export default function Solutions({ task, status, onBack }) {
  const [sort, setSort] = useState('liked')
  const [state, setState] = useState({ loading: true, error: '', data: null })

  useEffect(() => {
    let live = true
    setState((s) => ({ ...s, loading: true, error: '' }))
    fetchSolutions(task.slug, sort)
      .then((data) => live && setState({ loading: false, error: '', data }))
      .catch((error) => live && setState({ loading: false, error: getErrorMessage(error, 'Could not load the solutions.'), data: null }))
    return () => { live = false }
  }, [task.slug, sort, status])

  const toggleLike = async (solution) => {
    const flip = (s) => (s.id === solution.id ? { ...s, liked: !s.liked, likes: s.likes + (s.liked ? -1 : 1) } : s)
    setState((st) => ({ ...st, data: { ...st.data, solutions: st.data.solutions.map(flip) } }))
    try {
      const res = await likeSolution(task.slug, solution.id)
      setState((st) => ({ ...st, data: { ...st.data, solutions: st.data.solutions.map((s) => (s.id === solution.id ? { ...s, ...res } : s)) } }))
    } catch {
      setState((st) => ({ ...st, data: { ...st.data, solutions: st.data.solutions.map(flip) } }))
    }
  }

  const { loading, error, data } = state
  if (error) return <p role="alert" className="rounded-xl border border-danger/40 bg-danger-soft p-3 text-[13px] text-danger">{error}</p>
  if (!data) {
    return (
      <div className="space-y-3" role="status" aria-label="Loading solutions">
        {[0, 1].map((i) => <div key={i} className="skeleton h-40 rounded-xl" />)}
      </div>
    )
  }
  if (data.locked) return <Locked data={data} onBack={onBack} />

  const list = data.solutions
  const fewest = list.length > 1 ? Math.min(...list.map((s) => s.lines)) : null
  const topLikes = Math.max(0, ...list.map((s) => s.likes))
  const badgesOf = (s) => [
    ...(topLikes > 0 && s.likes === topLikes ? [['Top', Crown, 'bg-warn-soft text-warn']] : []),
    ...(fewest !== null && s.lines === fewest ? [['Shortest', Zap, 'bg-success-soft text-success']] : []),
  ]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-fg-muted"><span className="font-semibold text-fg tabular-nums">{data.count}</span> {data.count === 1 ? 'other learner' : 'other learners'} solved it</p>
        {list.length > 1 && (
          <div role="radiogroup" aria-label="Sort solutions" className="flex rounded-lg bg-inset p-0.5">
            {SORTS.map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={sort === id} onClick={() => setSort(id)}
                className={`h-7 rounded-md px-2.5 text-[12px] font-medium transition-colors ${sort === id ? 'bg-surface text-fg shadow-[0_0_0_1px_var(--line)]' : 'text-fg-muted hover:text-fg'}`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {data.mine && (
        <div>
          <SolutionCard solution={data.mine} language={task.language} badges={[]} onLike={() => {}} mine />
          <p className="mt-1.5 px-1 text-[11.5px] text-fg-subtle">Only learners who solved this question can see it.</p>
        </div>
      )}

      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line p-5 text-center">
          <Sparkles className="mx-auto size-5 text-warn" aria-hidden="true" />
          <p className="mt-2 text-[13.5px] font-medium text-fg">You are the first to solve it</p>
          <p className="mt-1 text-[12.5px] text-fg-muted">When others solve it, their solutions show up here to compare with yours.</p>
        </div>
      ) : (
        <div className={`space-y-3 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {list.map((s) => <SolutionCard key={s.id} solution={s} language={task.language} badges={badgesOf(s)} onLike={toggleLike} />)}
        </div>
      )}
    </div>
  )
}
