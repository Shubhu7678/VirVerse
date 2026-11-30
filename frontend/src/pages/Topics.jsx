import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ArrowRight, BookOpen, Lock, Search, SquareTerminal, ListChecks, Target } from 'lucide-react'
import { fetchTaskSummary } from '../api/tasks'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import TopicCard from '../components/TopicCard'
import ProgressRing from '../components/ui/ProgressRing'
import { buttonClasses } from '../components/buttonStyles'
import { lastTaskKey } from '../utils/lastTask'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'not-started', label: 'Not started' },
  { value: 'completed', label: 'Completed' },
]

function readLastSlug(userId) {
  try {
    return JSON.parse(localStorage.getItem(lastTaskKey(userId)))?.slug
  } catch {
    return undefined
  }
}

export default function Topics({ language = 'c' }) {
  const title = language === 'javascript' ? 'JavaScript' : language === 'python' ? 'Python' : 'C'
  const { user } = useAuth()
  const prefix = language === 'c' ? '' : `/${language}`
  const { data, loading, error } = useAsync(() => fetchTaskSummary(language, readLastSlug(user.id)), `topics-${user.id}-${language}`)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  if (loading) return <LoadingBlock label="Loading topics…" />
  if (error) return <ErrorBlock message={error} />

  const { categories, stats, continueTask } = data
  const resume = data.resumeTask
  const nextTask = resume || continueTask
  const open = categories.filter((topic) => !topic.locked)
  const locked = categories.filter((topic) => topic.locked)
  const topicsDone = open.filter((topic) => topic.total > 0 && topic.percent === 100).length
  const base = prefix || ''

  const stateOf = (topic) => (topic.percent === 100 && topic.total > 0 ? 'completed' : topic.completed > 0 ? 'in-progress' : 'not-started')
  const counts = Object.fromEntries(FILTERS.map(({ value }) => [value, value === 'all' ? open.length : open.filter((topic) => stateOf(topic) === value).length]))
  const query = search.trim().toLowerCase()
  const shown = open.filter((topic) => (filter === 'all' || stateOf(topic) === filter)
    && (!query || `${topic.name} ${topic.description}`.toLowerCase().includes(query)))
  const showLocked = locked.length > 0 && filter === 'all' && !query

  const shortcuts = [
    ...(language === 'python' ? [{ label: 'Beginner guide', hint: 'Short lessons for first-timers', to: '/python/guide', icon: BookOpen }] : []),
    { label: 'Quiz zone', hint: language === 'c' ? '320 quick quiz questions' : '200 quick quiz questions', to: `${base}/quiz-zone`, icon: Target },
    { label: 'Practice problems', hint: 'Every question in one list', to: `${base}/practice`, icon: ListChecks },
    { label: 'Playground', hint: 'Try code without a question', to: `${base}/playground`, icon: SquareTerminal },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl sm:size-14 border border-line bg-surface font-mono text-base font-semibold text-fg sm:text-lg" aria-hidden="true">{language === 'javascript' ? 'JS' : language === 'python' ? 'Py' : 'C'}</span>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tighter text-fg sm:text-2xl">{title} programming</h2>
          <p className="mt-0.5 text-sm text-fg-muted">Build a strong foundation in {title}, from the basics to advanced concepts.</p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="open-heading" className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 id="open-heading" className="text-sm font-medium text-fg">{locked.length > 0 ? 'Available to you' : `${title} topics`}</h2>
              <span className={`text-xs text-fg-subtle ${mono}`}>{topicsDone}/{open.length} topics done</span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div role="group" aria-label="Filter topics" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:pb-0">
                {FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={filter === f.value}
                    onClick={() => setFilter(f.value)}
                    className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[13px] transition-colors ${filter === f.value ? 'border-fg bg-fg font-medium text-bg' : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg'}`}
                  >
                    {f.label}
                    <span className={`text-xs ${filter === f.value ? 'text-bg/70' : 'text-fg-subtle'} ${mono}`}>{counts[f.value]}</span>
                  </button>
                ))}
              </div>
              <label className="relative block sm:w-56">
                <span className="sr-only">Search topics</span>
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search topics"
                  className="h-9 w-full rounded-full border border-line bg-surface pr-4 pl-9 text-[13px] text-fg outline-none transition-colors placeholder:text-fg-subtle hover:border-line-strong focus-visible:border-fg"
                />
              </label>
            </div>

            {shown.length > 0 ? (
              <ol className="stagger grid gap-2.5">
                {shown.map((topic, i) => (
                  <TopicCard key={topic.slug} topic={topic} language={language} index={Math.min(i, 12)} isNext={Boolean(nextTask) && nextTask.category === topic.slug} />
                ))}
              </ol>
            ) : (
              <EmptyState title="No topics match" text={query ? `Nothing matches “${search.trim()}”.` : 'No topics in this group yet.'}>
                <button type="button" onClick={() => { setFilter('all'); setSearch('') }} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>Show all topics</button>
              </EmptyState>
            )}
          </section>

          {showLocked && (
            <section aria-labelledby="locked-heading" className="space-y-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h2 id="locked-heading" className="flex items-center gap-2 text-sm font-medium text-fg">
                  <Lock className="size-3.5 text-fg-subtle" aria-hidden="true" /> Locked topics
                </h2>
                <p className="text-[13px] text-fg-subtle">Ask your admin to unlock {title} and these open up.</p>
              </div>
              <ol className="grid gap-2.5">
                {locked.map((topic, i) => (
                  <TopicCard key={topic.slug} topic={topic} language={language} index={Math.min(i, 12)} />
                ))}
              </ol>
            </section>
          )}
        </div>

        {/* Side column: the next step first (also first on phones), then progress and shortcuts. */}
        <div className="grid gap-6 max-lg:order-first md:max-lg:grid-cols-2 lg:block lg:space-y-6">
          <section aria-label="Continue learning" className={`p-5 ${panel}`}>
            {nextTask ? (
              <>
                <p className="text-xs text-fg-subtle"><span aria-hidden="true">🚀</span> {resume ? 'Resume where you stopped' : stats.completed > 0 ? 'Continue with' : 'Start with'}</p>
                <h3 className="mt-2 text-lg font-semibold tracking-tight text-fg">{nextTask.title}</h3>
                <Link to={`${prefix}/tasks/${nextTask.slug}`} className={buttonClasses({ size: 'lg', fullWidth: true, className: 'mt-5' })}>
                  {resume ? 'Resume' : stats.completed > 0 ? 'Continue' : 'Start'} question <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <p className="flex items-center gap-2 text-sm text-success">
                <span aria-hidden="true">🎉</span> All available questions complete
              </p>
            )}
          </section>

          <section aria-label="Progress" className={`flex items-center gap-4 p-5 ${panel}`}>
            <ProgressRing percent={stats.percent} size={56} stroke={4} label="Overall topic progress">{stats.percent}%</ProgressRing>
            <div className="min-w-0">
              <p className={`text-2xl font-semibold tracking-tighter text-fg ${mono}`}>{stats.completed}<span className="ml-1 font-sans text-sm font-normal tracking-normal text-fg-subtle">of {stats.total} solved</span></p>
              <p className={`mt-0.5 text-xs text-fg-subtle ${mono}`}>{stats.pending} left · {topicsDone}/{open.length} topics done</p>
            </div>
          </section>

          <section aria-label="Shortcuts" className="space-y-3 md:max-lg:col-span-2">
            <h2 className="text-sm font-medium text-fg">Shortcuts</h2>
            <ul className={`divide-y divide-line overflow-hidden ${panel}`}>
              {shortcuts.map(({ label, hint, to, icon: ShortcutIcon }) => (
                <li key={to}>
                  <Link to={to} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-surface-2 text-fg-muted group-hover:text-fg">
                      <ShortcutIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium text-fg">{label}</span>
                      <span className="block truncate text-xs text-fg-subtle">{hint}</span>
                    </span>
                    <ArrowRight className="size-3.5 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
