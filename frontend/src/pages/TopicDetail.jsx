import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useParams } from 'react-router-dom'
import { fetchTopicSocial, fetchTopicTasks } from '../api/tasks'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, Crown, EyeOff, GraduationCap, Search, X, Zap } from 'lucide-react'
import { Faces, TopicBoard, JustSolved } from '../components/Social'
import { useAuth } from '../context/AuthContext'
import { taskPath, topicPath } from '../utils/languageRoutes'
import ConceptSection from '../components/ide/ConceptSection'
import { getConceptsForTask, getLanguageLabel } from '../data/programmingConcepts'
import { topicEmoji } from '../utils/topicEmoji'
import '../components/ide/documentation.css'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

// Same as the server: points for solving a question of each level.
const POINTS = { easy: 10, medium: 20, hard: 30 }
const LEVELS = ['easy', 'medium', 'hard']
const LEVEL_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
const LEVEL_DOT = { easy: 'bg-success', medium: 'bg-warn', hard: 'bg-danger' }
const LEVEL_TEXT = { easy: 'text-success', medium: 'text-warn', hard: 'text-danger' }
const levelOf = (task) => String(task.difficulty || '').toLowerCase()
const pointsOf = (task) => POINTS[levelOf(task)] ?? 0

function BackLink({ to, children = 'All topics' }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1.5 text-[13px] text-fg-muted transition-colors hover:text-fg">
      <ArrowLeft className="size-4" aria-hidden="true" /> {children}
    </Link>
  )
}

/** Solved, started or not yet: a filled check, a half ring, or the question's number. */
function StatusNode({ task, number }) {
  if (task.status === 'completed') {
    return (
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success text-bg" title="Solved">
        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
        <span className="sr-only">Solved</span>
      </span>
    )
  }
  if (task.status === 'attempted') {
    return (
      <span className={`relative grid size-7 shrink-0 place-items-center rounded-full border-2 border-fg text-[11px] font-semibold text-fg ${mono}`} title="Started">
        <span className="absolute inset-0.5 rounded-full bg-[conic-gradient(var(--fg)_0_50%,transparent_50%)] opacity-15" aria-hidden="true" />
        <span className="relative">{number}</span>
        <span className="sr-only">Started</span>
      </span>
    )
  }
  return <span className={`grid size-7 shrink-0 place-items-center rounded-full border border-line-strong text-[11px] text-fg-subtle ${mono}`}>{number}</span>
}

/** Who else solved this question: faces and a count, or an invitation to be first. */
function SolvedBy({ info, solved, meId, invite }) {
  const solvers = info?.solvers ?? 0
  if (solvers === 0) {
    if (solved) return <span className="text-fg-subtle">Solved by you</span>
    // Only the first unclaimed question asks to be first; the rest stay quiet.
    return invite ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-warn/10 px-2.5 py-1 font-medium text-warn"><Zap className="size-3.5" aria-hidden="true" />Be the first</span>
    ) : null
  }
  const others = solved ? solvers - 1 : solvers
  const faces = (info.faces ?? []).filter((p) => p.id !== meId).slice(0, 3)
  const names = (info.faces ?? []).map((p) => (p.id === meId ? 'you' : p.name.split(' ')[0]))
  const more = solvers - names.length
  const who = `Solved by ${names.join(', ')}${more > 0 ? ` and ${more} more` : ''}`
  return (
    <span className="inline-flex items-center gap-2" title={who}>
      {faces.length > 0 && <Faces people={faces} />}
      <span className="text-fg-muted tabular-nums">
        {solved ? (others > 0 ? <>You + {others}</> : 'Only you') : <><span className="font-semibold text-fg">{solvers}</span> solved</>}
      </span>
    </span>
  )
}

/** One question as a row: status, title, level and reward, and who else solved it; the next one is lit up. */
function QuestionRow({ task, language, isNext, info, meId, invite }) {
  const level = levelOf(task)
  const solved = task.status === 'completed'
  const action = solved ? 'Review' : task.status === 'attempted' ? 'Continue' : 'Solve'
  const number = String(task.questionOrder ?? '').padStart(2, '0')
  const solvers = info?.solvers ?? 0

  return (
    <li className="relative">
      {isNext && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-fg" aria-hidden="true" />}
      <Link
        to={taskPath(language, task.slug)}
        aria-label={`${action}: ${task.title}${solvers ? `, solved by ${solvers}` : ''}`}
        className={`group flex items-center gap-3.5 px-4 py-2.5 transition-colors sm:px-5 ${isNext ? 'bg-gradient-to-r from-surface-2 to-transparent' : 'hover:bg-surface-2'}`}
      >
        <StatusNode task={task} number={number} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className={`truncate text-[14px] font-medium ${solved ? 'text-fg-muted' : 'text-fg'}`}>{task.title}</span>
            {isNext && <span className="shrink-0 rounded-full bg-fg px-2 py-px text-[10.5px] font-semibold text-bg">Up next</span>}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 overflow-hidden text-[12px] whitespace-nowrap text-fg-subtle">
            <span className={`size-1.5 shrink-0 rounded-full ${LEVEL_DOT[level] || 'bg-line-strong'}`} aria-hidden="true" />
            <span className={LEVEL_TEXT[level]}>{LEVEL_LABEL[level] ?? task.difficulty}</span>
            <span aria-hidden="true">·</span>
            <span className={`tabular-nums ${solved ? 'text-success' : ''}`}>{solved ? `${pointsOf(task)} pts earned` : `+${pointsOf(task)} pts`}</span>
            <span className={isNext ? 'hidden' : 'sm:hidden'} aria-hidden="true">·</span>
            <span className={isNext ? 'hidden' : 'sm:hidden'}>{solvers ? `${solvers} solved` : solved || !invite ? '' : 'Be the first'}</span>
          </span>
        </span>

        <span className="flex w-36 shrink-0 justify-end text-[12px] max-sm:hidden">
          <SolvedBy info={info} solved={solved} meId={meId} invite={invite} />
        </span>

        <span className="flex w-[6.75rem] shrink-0 justify-end max-sm:w-auto">
        {isNext ? (
          <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-cta px-3.5 text-[12.5px] font-medium text-cta-fg shadow-[0_0_0_4px_color-mix(in_oklab,var(--fg)_12%,transparent)] transition-opacity group-hover:opacity-90">
            {action} <ArrowRight className="size-3.5" aria-hidden="true" />
          </span>
        ) : (
          // A round arrow that grows into "Solve" / "Continue" / "Review" on hover.
          <span className="flex h-7 shrink-0 items-center rounded-full text-fg-subtle transition-all duration-200 group-hover:bg-fg group-hover:pl-3 group-hover:text-bg group-focus-visible:bg-fg group-focus-visible:pl-3 group-focus-visible:text-bg">
            <span className="max-w-0 overflow-hidden text-[12px] font-medium whitespace-nowrap transition-all duration-200 group-hover:max-w-20 group-focus-visible:max-w-20">{action}</span>
            <span className="grid size-7 place-items-center"><ArrowRight className="size-3.5" aria-hidden="true" /></span>
          </span>
        )}
        </span>
      </Link>
    </li>
  )
}

function Practice({ tasks, language, nextSlug, conceptCount, onReadBasics, started, social, meId }) {
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState('all')
  const [hideSolved, setHideSolved] = useState(false)

  const counts = useMemo(() => {
    const out = { all: tasks.length, easy: 0, medium: 0, hard: 0 }
    tasks.forEach((t) => { if (out[levelOf(t)] != null) out[levelOf(t)] += 1 })
    return out
  }, [tasks])
  const solvedCount = tasks.filter((t) => t.status === 'completed').length

  const shown = tasks.filter((t) => {
    if (level !== 'all' && levelOf(t) !== level) return false
    if (hideSolved && t.status === 'completed') return false
    if (query && !t.title.toLowerCase().includes(query.trim().toLowerCase())) return false
    return true
  })
  const filtered = query || level !== 'all' || hideSolved
  // The first question you have not solved that nobody has solved yet: a chance to be first.
  const inviteSlug = social ? tasks.find((t) => t.status !== 'completed' && !social.tasks?.[t.slug]?.solvers)?.slug : null

  if (tasks.length === 0) {
    return <EmptyState title="No questions yet" text="Questions for this topic are on the way. Check back soon." />
  }

  return (
    <section aria-label="Topic questions" className="space-y-3">
      {!started && conceptCount > 0 && (
        <button type="button" onClick={onReadBasics} className="group flex w-full items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3 text-left transition-colors hover:bg-surface-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-inset text-fg-muted"><BookOpen className="size-4" aria-hidden="true" /></span>
          <span className="min-w-0 flex-1 text-[13px]">
            <span className="font-medium text-fg">New to this? </span>
            <span className="text-fg-muted">Read the {conceptCount} short {conceptCount === 1 ? 'lesson' : 'lessons'} first. It takes a few minutes.</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      )}

      <div className={`overflow-hidden ${panel}`}>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-2.5 sm:px-3">
          <label className="relative flex h-9 min-w-0 flex-1 basis-48 items-center">
            <span className="sr-only">Search questions</span>
            <Search className="pointer-events-none absolute left-3 size-4 text-fg-subtle" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions"
              className="h-full w-full rounded-lg bg-inset pr-8 pl-9 text-[13px] text-fg placeholder:text-fg-subtle [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-1.5 grid size-6 place-items-center rounded-md text-fg-subtle hover:text-fg">
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </label>
          <div role="group" aria-label="Filter by level" className="flex h-9 items-center gap-0.5 rounded-lg bg-inset p-0.5">
            {['all', ...LEVELS].filter((l) => l === 'all' || counts[l] > 0).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={level === l}
                onClick={() => setLevel(l)}
                className={`flex h-full items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium transition-colors ${level === l ? 'bg-surface text-fg shadow-[0_0_0_1px_var(--line)]' : 'text-fg-muted hover:text-fg'}`}
              >
                {l !== 'all' && <span className={`size-1.5 rounded-full ${LEVEL_DOT[l]}`} aria-hidden="true" />}
                {l === 'all' ? 'All' : LEVEL_LABEL[l]}
                <span className={`text-fg-subtle ${mono} ${l === 'all' ? '' : 'max-sm:hidden'}`}>{counts[l]}</span>
              </button>
            ))}
          </div>
          {solvedCount > 0 && (
            <button
              type="button"
              aria-pressed={hideSolved}
              onClick={() => setHideSolved((v) => !v)}
              className={`ml-auto grid h-9 place-items-center rounded-lg px-3 text-[12.5px] max-sm:px-2.5 font-medium transition-colors ${hideSolved ? 'bg-fg text-bg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg'}`}
              aria-label="Hide solved"
              title="Hide solved"
            >
              <span className="max-sm:hidden">Hide solved</span>
              <EyeOff className="size-4 sm:hidden" aria-hidden="true" />
            </button>
          )}
        </div>

        {shown.length > 0 ? (
          <ol className="divide-y divide-line">
            {shown.map((task) => <QuestionRow key={task.slug} task={task} language={language} isNext={task.slug === nextSlug} info={social?.tasks?.[task.slug]} meId={meId} invite={task.slug === inviteSlug} />)}
          </ol>
        ) : (
          <div className="px-5 py-10 text-center">
            <p className="text-[13px] text-fg-muted">No questions match.</p>
            <button type="button" onClick={() => { setQuery(''); setLevel('all'); setHideSolved(false) }} className="mt-2 text-[13px] font-medium text-fg underline-offset-2 hover:underline">Clear filters</button>
          </div>
        )}
        {filtered && shown.length > 0 && (
          <p className={`border-t border-line px-5 py-2 text-xs text-fg-subtle ${mono}`}>Showing {shown.length} of {tasks.length}</p>
        )}
      </div>
    </section>
  )
}

/** Solved / total per level, each as a slim bar in its own colour. */
function LevelBreakdown({ tasks }) {
  return (
    <ul className="space-y-2.5">
      {LEVELS.map((l) => {
        const all = tasks.filter((t) => levelOf(t) === l)
        if (all.length === 0) return null
        const solved = all.filter((t) => t.status === 'completed').length
        return (
          <li key={l} className="flex items-center gap-3 text-[12.5px]">
            <span className={`w-14 shrink-0 font-medium ${LEVEL_TEXT[l]}`}>{LEVEL_LABEL[l]}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-inset" aria-hidden="true">
              <span className={`block h-full rounded-full ${LEVEL_DOT[l]}`} style={{ width: `${(solved / all.length) * 100}%` }} />
            </span>
            <span className={`w-10 shrink-0 text-right text-fg-subtle ${mono}`}>{solved}/{all.length}</span>
          </li>
        )
      })}
    </ul>
  )
}

/** The topic's lessons in a panel that slides in from the right, over the page. Escape or the backdrop closes it. */
function LessonsPanel({ topic, concepts, focus, onClose, nextTask, attempted, language }) {
  const closeRef = useRef(null)
  // The latest onClose, so the effect below runs once per opening and does not steal focus on re-renders.
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCloseRef.current() }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const before = document.activeElement
    closeRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      before?.focus?.()
    }
  }, [])

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close lessons" tabIndex={-1} onClick={onClose} className="animate-fade absolute inset-0 bg-black/50 backdrop-blur-[2px]" />
      <section role="dialog" aria-modal="true" aria-labelledby="lessons-title" className="animate-slide-in relative flex h-full w-full max-w-[42rem] flex-col border-l border-line bg-bg shadow-pop">
        <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-inset text-lg" aria-hidden="true">{topicEmoji(topic.slug)}</span>
          <div className="min-w-0 flex-1">
            <h2 id="lessons-title" className="truncate text-[15px] font-semibold tracking-tight text-fg">{topic.name}</h2>
            <p className="text-[12px] text-fg-subtle tabular-nums">Lessons · {concepts.length} {concepts.length === 1 ? 'lesson' : 'lessons'} · ~{Math.max(2, concepts.length * 2)} min · no answers given away</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-lg text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg">
            <X className="size-4" aria-hidden="true" />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          <div className="docs-concept-list">
            {concepts.map((concept, index) => {
              const open = focus ? concept.id === focus : index === 0
              return (
                <div key={`${concept.id}-${open}`} id={`concept-${concept.id}`} className="scroll-mt-4">
                  <ConceptSection concept={{ ...concept, index: index + 1 }} defaultOpen={open} />
                </div>
              )
            })}
          </div>
        </div>
        {nextTask && (
          <footer className="flex items-center gap-3 border-t border-line bg-surface px-5 py-3">
            <p className="min-w-0 flex-1 truncate text-[13px]">
              <span className="font-medium text-fg">Ready?</span> <span className="text-fg-muted">Try “{nextTask.title}”</span>
            </p>
            <Link to={taskPath(language, nextTask.slug)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-cta px-4 text-[13px] font-medium text-cta-fg transition-opacity hover:opacity-90">
              {attempted ? 'Continue' : 'Solve it'} <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </footer>
        )}
      </section>
    </div>,
    document.body,
  )
}

export default function TopicDetail({ language = 'c' }) {
  const { category } = useParams()
  const prefix = language === 'c' ? '' : `/${language}`
  const { data, loading, error } = useAsync(() => fetchTopicTasks(language, category), `topic-${language}-${category}`)
  // Who else is here. Optional: the page works without it.
  const { data: social } = useAsync(() => fetchTopicSocial(language, category).catch(() => null), `topic-social-${language}-${category}`)
  const { user } = useAuth()
  const meId = user?.id ? String(user.id) : null
  // Lessons open in a side panel over the page, so the question list never moves.
  const [lessons, setLessons] = useState({ category: null, focus: null })
  const lessonsOpen = lessons.category === category

  const topic = data?.categories.find((item) => item.slug === category)
  const tasks = useMemo(
    () => (data?.tasks.filter((task) => task.category === category) || []).sort((a, b) => (a.questionOrder ?? 0) - (b.questionOrder ?? 0)),
    [data, category],
  )
  const concepts = useMemo(() => {
    const unique = new Map()
    tasks.forEach((task) => {
      getConceptsForTask(task).forEach((item) => {
        if (!unique.has(item.id)) unique.set(item.id, { ...item, index: unique.size + 1 })
      })
    })
    return [...unique.values()]
  }, [tasks])

  useEffect(() => {
    if (!lessonsOpen || !lessons.focus) return
    document.getElementById(`concept-${lessons.focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [lessonsOpen, lessons.focus])

  if (loading) return <LoadingBlock label="Loading questions…" />
  if (error) return <ErrorBlock message={error} />

  if (!topic) {
    return (
      <EmptyState title="Topic not found" text="This topic does not exist.">
        <Link to={prefix || '/tasks'} className="text-[13px] font-medium text-fg underline-offset-2 hover:underline">
          Back to Learn
        </Link>
      </EmptyState>
    )
  }

  if (topic.locked) {
    return (
      <div className="mx-auto max-w-3xl">
        <BackLink to={prefix || '/tasks'} />
        <div className="mt-6 rounded-2xl border border-warn/40 bg-warn-soft p-6">
          <h2 className="text-lg font-semibold tracking-tight text-fg"><span aria-hidden="true">🔒</span> {topic.name} is locked</h2>
          <p className="mt-2 text-sm text-fg-muted">
            The first 10 questions are free. Ask your admin to unlock this language to open the remaining topics.
          </p>
        </div>
      </div>
    )
  }

  const completed = topic.completed || 0
  const total = topic.total || tasks.length
  const percent = topic.percent || 0
  const languageName = getLanguageLabel(language)
  const minutes = Math.max(10, total * 2)
  const pointsTotal = tasks.reduce((sum, t) => sum + pointsOf(t), 0)
  const pointsEarned = tasks.filter((t) => t.status === 'completed').reduce((sum, t) => sum + pointsOf(t), 0)

  const ordered = [...data.categories].filter((c) => c.total > 0 || c.locked).sort((a, b) => a.order - b.order)
  const step = ordered.findIndex((c) => c.slug === topic.slug) + 1

  const readBasics = (conceptId = null) => setLessons({ category, focus: conceptId })
  const closeLessons = () => setLessons({ category: null, focus: null })

  const nextTask = tasks.find((task) => task.slug === topic.nextSlug && task.status !== 'completed')
    ?? tasks.find((task) => task.status === 'attempted')
    ?? tasks.find((task) => task.status !== 'completed')
    ?? null
  const attempted = nextTask?.status === 'attempted'
  // The topic after this one (by roadmap order) that the student can open.
  const nextTopic = data.categories
    .filter((item) => !item.locked && item.order > topic.order && item.total > 0)
    .sort((a, b) => a.order - b.order)[0]
  const done = total > 0 && completed >= total

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Where you are, what this topic is, and the one thing to do next. */}
      <header className={`relative overflow-hidden ${panel}`}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-3 py-3 sm:px-4">
          <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
            <Link to={prefix || '/tasks'} aria-label={`Back to the ${languageName} path`} title={`${languageName} path`} className="grid size-8 shrink-0 place-items-center rounded-lg text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg">
              <ArrowLeft className="size-4" aria-hidden="true" />
            </Link>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-inset text-xl" aria-hidden="true">{topicEmoji(category)}</span>
            <div className="min-w-0">
              <h2 className="truncate text-[16px] font-semibold tracking-tight text-fg" title={topic.description}>{topic.name}</h2>
              <p className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-[12px] text-fg-subtle tabular-nums">
                {step > 0 && <><span>Step {step}/{ordered.length}</span><span aria-hidden="true">·</span></>}
                <span className={done ? 'text-success' : 'text-fg-muted'}><span className="font-semibold">{completed}</span>/{total} solved</span>
                <span aria-hidden="true" className="max-sm:hidden">·</span><span className="max-sm:hidden">~{minutes} min</span>
                <span aria-hidden="true">·</span><span>{pointsTotal} pts</span>
              </p>
            </div>
          </div>

          <section aria-label="Continue learning" className="flex min-w-0 items-center gap-3 max-sm:w-full max-sm:border-t max-sm:border-line max-sm:pt-3">
            {nextTask ? (
              <>
                <div className="min-w-0 flex-1 text-right max-sm:text-left">
                  <p className="text-[11px] text-fg-subtle">{attempted ? 'Pick up where you stopped' : completed > 0 ? 'Up next' : 'Start with'}</p>
                  <p className="flex min-w-0 items-center gap-1.5 text-[13px] sm:justify-end">
                    <span className={`shrink-0 text-fg-subtle ${mono}`}>Q{nextTask.questionOrder}</span>
                    <span className="truncate font-medium text-fg sm:max-w-56">{nextTask.title}</span>
                    <span className={`size-1.5 shrink-0 rounded-full ${LEVEL_DOT[levelOf(nextTask)] || 'bg-line-strong'}`} title={nextTask.difficulty} aria-label={nextTask.difficulty} />
                    <span className={`shrink-0 text-[11.5px] text-fg-subtle ${mono}`}>+{pointsOf(nextTask)}</span>
                  </p>
                </div>
                {concepts.length > 0 && (
                  <button type="button" onClick={() => readBasics()} aria-label="Open the lessons" title="Lessons" className="grid size-9 shrink-0 place-items-center rounded-lg border border-line-strong text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg">
                    <BookOpen className="size-4" aria-hidden="true" />
                  </button>
                )}
                <Link to={taskPath(language, nextTask.slug)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-cta px-3.5 text-[13px] font-medium text-cta-fg transition-opacity hover:opacity-90">
                  {attempted ? 'Continue' : completed > 0 ? 'Solve' : 'Start'} <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <p className="min-w-0 flex-1 text-[13px] text-fg"><span aria-hidden="true">🎉</span> <span className="font-medium">Topic complete</span></p>
                {nextTopic && (
                  <Link to={topicPath(language, nextTopic.slug)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-cta px-3.5 text-[13px] font-medium text-cta-fg transition-opacity hover:opacity-90">
                    Next: {nextTopic.name} <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                )}
              </>
            )}
          </section>
        </div>

        {/* Progress as a hairline along the bottom edge of the card. */}
        <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={`${topic.name} progress`} className="absolute inset-x-0 bottom-0 h-[3px] bg-inset">
          <div className={`h-full transition-[width] duration-700 ${done ? 'bg-success' : 'bg-fg'}`} style={{ width: `${Math.max(percent, completed ? 1.5 : 0)}%` }} />
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18.5rem] lg:items-start">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[15px] font-semibold tracking-tight text-fg">Questions <span className={`ml-1 text-[13px] font-normal text-fg-subtle ${mono}`}>{total}</span></h3>
            {social?.learners > 0 && (
              <p className="flex items-center gap-2 text-[12.5px] text-fg-muted">
                <Faces people={social.top.slice(0, 4)} />
                <span className="tabular-nums"><span className="font-semibold text-fg">{social.learners}</span> {social.learners === 1 ? 'learner' : 'learners'} here{social.finished > 0 && <> · <span className="font-semibold text-fg">{social.finished}</span> finished</>}</span>
              </p>
            )}
          </div>

          <Practice
            tasks={tasks}
            language={language}
            nextSlug={done ? null : nextTask?.slug}
            conceptCount={concepts.length}
            started={completed > 0 || tasks.some((t) => t.status === 'attempted')}
            onReadBasics={() => readBasics()}
            social={social}
            meId={meId}
          />
        </div>

        <aside aria-label="About this topic" className="grid gap-4 md:max-lg:grid-cols-2 lg:sticky lg:top-20 lg:block lg:space-y-4">
          <section className={`p-5 ${panel}`}>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[13px] font-medium text-fg">Your progress</h3>
              <span className={`text-xs text-fg-subtle ${mono}`}>{percent}%</span>
            </div>
            <p className={`mt-2 text-2xl font-semibold tracking-tighter text-fg ${mono}`}>
              {pointsEarned}<span className="ml-1 font-sans text-[13px] font-normal tracking-normal text-fg-subtle">of {pointsTotal} pts earned</span>
            </p>
            <div className="mt-4"><LevelBreakdown tasks={tasks} /></div>
            {social?.me && (
              <p className="mt-4 flex items-center gap-2 rounded-lg bg-inset px-3 py-2 text-[12.5px] text-fg-muted">
                <Crown className="size-3.5 text-warn" aria-hidden="true" />
                <span>You are <span className={`font-semibold text-fg ${mono}`}>#{social.me.rank}</span> of {social.learners} in this topic</span>
              </p>
            )}
          </section>

          {social && <TopicBoard social={social} total={total} meId={meId} me={user} />}
          {social?.recent?.length > 0 && <JustSolved recent={social.recent} language={language} meId={meId} />}

          {concepts.length > 0 && (
            <section aria-label="Lessons" className={`p-5 ${panel}`}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-1.5 text-[13px] font-medium text-fg"><GraduationCap className="size-4 text-fg-muted" aria-hidden="true" />What you’ll learn</h3>
                <span className={`text-[11.5px] text-fg-subtle ${mono}`}>{concepts.length} {concepts.length === 1 ? 'lesson' : 'lessons'}</span>
              </div>
              <ol className="mt-3 space-y-0.5">
                {concepts.slice(0, 6).map((c, i) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => readBasics(c.id)} className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13px] text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg">
                      <span className={`grid size-5 shrink-0 place-items-center rounded-full bg-inset text-[10px] text-fg-subtle ${mono}`}>{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate">{c.title}</span>
                      <ChevronRight className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
              <button type="button" onClick={() => readBasics()} className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-line text-[12.5px] font-medium text-fg-muted transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-fg">
                <BookOpen className="size-3.5" aria-hidden="true" /> {concepts.length > 6 ? `Read all ${concepts.length} lessons` : 'Read the lessons'}
              </button>
            </section>
          )}

          {nextTopic && (
            <Link to={topicPath(language, nextTopic.slug)} className={`group flex items-center gap-3 p-4 transition-colors hover:bg-surface-2 md:max-lg:col-span-2 ${panel}`}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-inset text-xl" aria-hidden="true">{topicEmoji(nextTopic.slug)}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11.5px] text-fg-subtle">Next topic</span>
                <span className="block truncate text-[13.5px] font-medium text-fg">{nextTopic.name}</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
          )}
        </aside>
      </div>

      {lessonsOpen && (
        <LessonsPanel
          topic={topic}
          concepts={concepts}
          focus={lessons.focus}
          onClose={closeLessons}
          nextTask={nextTask}
          attempted={attempted}
          language={language}
        />
      )}
    </div>
  )
}
