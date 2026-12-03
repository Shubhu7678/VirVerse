import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ArrowRight, BookOpen, Crown, Lock, Search, SquareTerminal, Target } from 'lucide-react'
import { fetchTaskSummary, fetchTopicSocial } from '../api/tasks'
import { Faces, TopicBoard, JustSolved } from '../components/Social'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import TopicCard from '../components/TopicCard'
import { topicEmoji } from '../utils/topicEmoji'
import { topicPath } from '../utils/languageRoutes'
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
  // Who else is on this path. Optional: the page works without it.
  const { data: social } = useAsync(() => fetchTopicSocial(language).catch(() => null), `path-social-${language}`)
  const meId = user?.id ? String(user.id) : null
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
    { label: 'Playground', hint: 'Try code without a question', to: `${base}/playground`, icon: SquareTerminal },
  ]

  const POINTS = { Easy: 10, Medium: 20, Hard: 30 }
  const nextTopic = nextTask ? open.find((topic) => topic.slug === nextTask.category) : null
  // Continue opens the topic first (its concept lessons and question list), not the code editor.
  const nextTo = nextTask?.category ? topicPath(language, nextTask.category) : nextTask ? `${prefix}/tasks/${nextTask.slug}` : null
  const stepOf = new Map(categories.map((topic, i) => [topic.slug, i + 1]))
  const mark = language === 'javascript' ? 'JS' : language === 'python' ? 'Py' : 'C'

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Where you are on this path, how you rank, and the one thing to do next, in one slim card. */}
      <section aria-label="Continue learning" className={`relative overflow-hidden ${panel}`}>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3.5">
          <div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-inset font-mono text-[15px] font-semibold text-fg" aria-hidden="true">{mark}</span>
            <div className="min-w-0">
              <h2 className="truncate text-[16px] font-semibold tracking-tight text-fg">Learn {title} step by step</h2>
              <p aria-label="Progress" className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-[12px] text-fg-subtle tabular-nums">
                <span><span className="font-semibold text-fg">{stats.completed}</span>/{stats.total} solved</span>
                <span aria-hidden="true">·</span>
                <span><span className="font-semibold text-fg">{topicsDone}</span>/{open.length} topics</span>
                {social?.me && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-fg-muted"><Crown className="size-3 text-warn" aria-hidden="true" />#{social.me.rank} of {social.learners}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          {social?.learners > 0 && (
            <p className="flex items-center gap-2 text-[12.5px] text-fg-muted max-md:hidden">
              <Faces people={social.top.slice(0, 4)} />
              <span className="tabular-nums">
                <span className="font-semibold text-fg">{social.learners}</span> learning
                {social.today > 0 && <> · <span className="font-semibold text-fg">{social.today}</span> solved today</>}
              </span>
            </p>
          )}

          {nextTask ? (
            <div className="flex min-w-0 items-center gap-3 max-sm:w-full max-sm:border-t max-sm:border-line max-sm:pt-3">
              <div className="min-w-0 flex-1 sm:max-w-60 sm:text-right">
                <p className="truncate text-[11px] text-fg-subtle">{resume ? 'Resume' : stats.completed > 0 ? 'Up next' : 'Start here'}{nextTopic ? ` · ${nextTopic.name}` : ''}</p>
                <p className="flex min-w-0 items-center gap-1.5 text-[13px] sm:justify-end">
                  <span className="truncate font-medium text-fg">{nextTask.title}</span>
                  {nextTask.difficulty && <span className={`shrink-0 text-[11.5px] text-fg-subtle ${mono}`}>+{POINTS[nextTask.difficulty] ?? 10}</span>}
                </p>
              </div>
              <Link to={nextTo} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-cta px-3.5 text-[13px] font-medium text-cta-fg transition-opacity hover:opacity-90">
                {resume ? 'Resume' : stats.completed > 0 ? 'Continue' : 'Start'} <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <p className="text-[13px] text-success"><span aria-hidden="true">🎉</span> Every available question is solved.</p>
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-inset" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={stats.percent} aria-label={`${title} progress`}>
          <div className="grow-x h-full bg-fg" style={{ width: `${Math.max(stats.percent, stats.completed ? 1 : 0)}%` }} />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="open-heading" className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="open-heading" className="mr-2 text-[15px] font-semibold tracking-tight text-fg">{locked.length > 0 ? 'Your path' : `The ${title} path`}</h2>
              <div role="group" aria-label="Filter topics" className="flex h-9 items-center gap-0.5 overflow-x-auto rounded-lg bg-inset p-0.5 [scrollbar-width:none] max-sm:order-last max-sm:w-full">
                {FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={filter === f.value}
                    onClick={() => setFilter(f.value)}
                    className={`flex h-full shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium transition-colors ${filter === f.value ? 'bg-surface text-fg shadow-[0_0_0_1px_var(--line)]' : 'text-fg-muted hover:text-fg'}`}
                  >
                    {f.label}
                    <span className={`text-fg-subtle ${mono}`}>{counts[f.value]}</span>
                  </button>
                ))}
              </div>
              <label className="relative ml-auto block w-full sm:w-52">
                <span className="sr-only">Search topics</span>
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search topics"
                  className="h-9 w-full rounded-lg bg-inset pr-3 pl-8.5 text-base text-fg outline-none placeholder:text-fg-subtle sm:text-[13px]"
                />
              </label>
            </div>

            {shown.length > 0 ? (
              <ol className={`stagger p-2 sm:p-3 ${panel}`}>
                {shown.map((topic, i) => (
                  <TopicCard
                    key={topic.slug}
                    topic={topic}
                    step={stepOf.get(topic.slug)}
                    language={language}
                    index={Math.min(i, 12)}
                    isNext={Boolean(nextTask) && nextTask.category === topic.slug}
                    next={nextTask}
                    nextTo={nextTo}
                    first={i === 0}
                    last={i === shown.length - 1}
                    prevDone={i > 0 && shown[i - 1].total > 0 && shown[i - 1].percent === 100}
                    social={social?.topics?.[topic.slug]}
                    meId={meId}
                  />
                ))}
              </ol>
            ) : (
              <EmptyState title="No topics match" text={query ? `Nothing matches “${search.trim()}”.` : 'No topics in this group yet.'}>
                <button type="button" onClick={() => { setFilter('all'); setSearch('') }} className={buttonClasses({ variant: 'secondary', size: 'sm' })}>Show all topics</button>
              </EmptyState>
            )}
          </section>

          {showLocked && (
            <section aria-labelledby="locked-heading" className="space-y-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h2 id="locked-heading" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-fg">
                  <Lock className="size-3.5 text-fg-subtle" aria-hidden="true" /> Still locked
                </h2>
                <p className="text-[13px] text-fg-subtle">Ask your admin to unlock {title} and these open up.</p>
              </div>
              <ol className={`p-2 sm:p-3 ${panel}`}>
                {locked.map((topic, i) => (
                  <TopicCard key={topic.slug} topic={topic} step={stepOf.get(topic.slug)} language={language} index={Math.min(i, 12)} first={i === 0} last={i === locked.length - 1} />
                ))}
              </ol>
            </section>
          )}
        </div>

        {/* Side column: who is ahead, who is solving right now, and practice beyond the path. */}
        <aside aria-label="Community and practice" className="grid gap-4 md:max-lg:grid-cols-2 lg:sticky lg:top-20 lg:block lg:space-y-4">
          {social && <TopicBoard social={social} total={stats.total} meId={meId} me={user} title={`Top ${title} learners`} />}
          {social?.recent?.length > 0 && <JustSolved recent={social.recent} language={language} meId={meId} />}
          <section aria-label="Shortcuts" className={`p-2 md:max-lg:col-span-2 ${panel}`}>
            <h2 className="px-2.5 pt-2 pb-1 text-[13px] font-medium text-fg">Practice more</h2>
            <ul>
              {shortcuts.map(({ label, hint, to, icon: ShortcutIcon }) => (
                <li key={to}>
                  <Link to={to} className="group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-surface-2">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-inset text-fg-muted group-hover:text-fg">
                      <ShortcutIcon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium text-fg">{label}</span>
                      <span className="block truncate text-[11.5px] text-fg-subtle">{hint}</span>
                    </span>
                    <ArrowRight className="size-3.5 shrink-0 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mx-2.5 mt-1 mb-1.5 border-t border-line pt-2.5 text-[11.5px] leading-relaxed text-fg-subtle">
              <span aria-hidden="true">💡</span> Easy 10 pts, medium 20, hard 30. Every 100 pts is a new level.
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}
