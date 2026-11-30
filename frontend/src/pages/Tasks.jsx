import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchTaskPage } from '../api/tasks'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import QuestionList from '../components/QuestionList'
import ProgressRing from '../components/ui/ProgressRing'
import { DifficultyBadge } from '../components/Badges'
import { buttonClasses } from '../components/buttonStyles'
import { taskPath } from '../utils/languageRoutes'
import ProgressTabs from '../components/ProgressTabs'
import { ArrowRight, Check, LayoutList, ListChecks, SquareTerminal } from 'lucide-react'

const views = {
  all: { title: 'Practice problems' },
  completed: { title: 'Completed tasks', subtitle: 'Questions you have solved.' },
}

const PAGE_SIZE = 12
const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'
const FIRST_QUERY = { page: 1, search: '', difficulty: '', status: '', topic: '', sort: 'order' }

// Remounts when the language or view changes so filters from one list never leak into another.
export default function Tasks({ view = 'all', language = 'c' }) {
  return <TaskPages key={`${language}-${view}`} view={view} language={language} />
}

function TaskPages({ view, language }) {
  const title = language === 'javascript' ? 'JavaScript' : language === 'python' ? 'Python' : 'C'
  const topicsPath = language === 'c' ? '/tasks' : `/${language}`
  const [query, setQuery] = useState(FIRST_QUERY)
  // The Completed view is the same list with the status pinned on the server.
  const params = { ...query, limit: PAGE_SIZE, ...(view === 'completed' && { status: 'completed' }) }
  const { data, loading, error } = useAsync(() => fetchTaskPage(language, params), `tasks-${language}-${JSON.stringify(params)}`)
  // Keep showing the previous page while the next one loads, so the list does not flash empty.
  const [shown, setShown] = useState(null)
  if (data && data !== shown) setShown(data)
  const onQuery = useCallback((next) => setQuery(next), [])

  if (!shown && loading) return <LoadingBlock label="Loading questions…" />
  if (!shown && error) return <ErrorBlock message={error} />
  if (!shown) return null

  const topicNames = Object.fromEntries(shown.categories.map((c) => [c.slug, c.name]))
  const isPractice = view === 'all'
  const { completed, total: overall, percent, pending } = shown.stats
  const next = shown.continueTask
  const base = language === 'c' ? '' : `/${language}`
  const subtitle = isPractice
    ? `Every ${title} question in one place, ordered by the learning roadmap.`
    : views[view].subtitle
  const shortcuts = [
    { label: 'Topics', hint: 'Follow the learning roadmap', to: topicsPath, icon: LayoutList },
    { label: `${title} playground`, hint: 'Try code without a question', to: `${base}/playground`, icon: SquareTerminal },
    isPractice
      ? { label: 'Completed', hint: 'Questions you have solved', to: `${base}/completed`, icon: Check }
      : { label: 'Practice problems', hint: 'Every question in one list', to: `${base}/practice`, icon: ListChecks },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl sm:size-14 border border-line bg-surface text-2xl sm:text-3xl" aria-hidden="true">{isPractice ? '📝' : '✅'}</span>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tighter text-fg sm:text-2xl">{views[view].title}</h2>
          <p className="mt-0.5 text-sm text-fg-muted">{subtitle}</p>
        </div>
      </header>

      {view === 'completed' && language === 'c' && <ProgressTabs active="completed" />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0">
          <QuestionList
            tasks={shown.tasks}
            topicNames={topicNames}
            pageSize={PAGE_SIZE}
            remote={{ total: shown.total, overall, completed, loading, onQuery }}
            showTopic
            fixedStatus={view === 'all' ? null : view}
            language={language}
            emptyState={
              <EmptyState
                title={view === 'completed' ? 'Nothing completed yet' : 'No questions here'}
                text={view === 'completed' ? 'Solve a question and it will appear here.' : 'There are no questions to show.'}
              >
                <Link to={topicsPath} className="text-[13px] font-medium text-fg underline-offset-2 hover:underline">
                  Browse topics
                </Link>
              </EmptyState>
            }
          />
        </div>

        {/* Side column: the next step first (also first on phones), then progress and shortcuts. */}
        <div className="grid gap-6 max-lg:order-first md:max-lg:grid-cols-2 lg:block lg:space-y-6">
          <section aria-label="Continue learning" className={`p-5 ${panel}`}>
            {next ? (
              <>
                <p className="text-xs text-fg-subtle"><span aria-hidden="true">🚀</span> {next.attempted ? 'Continue where you stopped' : completed > 0 ? 'Up next' : 'Start with'}</p>
                <h3 className="mt-2 text-lg font-semibold tracking-tight text-fg">{next.title}</h3>
                <p className="mt-2 flex items-center gap-2 text-[13px] text-fg-muted">
                  {title} <DifficultyBadge level={next.difficulty} />
                </p>
                <Link to={taskPath(next.language ?? language, next.slug)} className={buttonClasses({ size: 'lg', fullWidth: true, className: 'mt-5' })}>
                  {next.attempted ? 'Continue' : 'Start'} question <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <p className="flex items-center gap-2 text-sm text-fg">
                <span aria-hidden="true">🎉</span> All available questions complete
              </p>
            )}
          </section>

          <section aria-label="Progress" className={`flex items-center gap-4 p-5 ${panel}`}>
            <ProgressRing percent={percent} size={56} stroke={4} label="Practice problems completed">{percent}%</ProgressRing>
            <div className="min-w-0">
              <p className={`text-2xl font-semibold tracking-tighter text-fg ${mono}`}>{completed}<span className="ml-1 font-sans text-sm font-normal tracking-normal text-fg-subtle">of {overall} solved</span></p>
              <p className={`mt-0.5 text-xs text-fg-subtle ${mono}`}>{pending} left to solve</p>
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
