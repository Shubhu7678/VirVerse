import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { fetchOverview } from '../api/tasks'
import { fetchSubmissions } from '../api/execute'
import useAsync from '../hooks/useAsync'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import { ArrowRight } from 'lucide-react'
import { DifficultyBadge } from '../components/Badges'
import { buttonClasses } from '../components/buttonStyles'
import { submissionView } from '../utils/submissionView'

const mono = 'font-mono tabular-nums'
const panel = 'rounded-md border border-line bg-surface'

// Dot colour per verdict; anything unlisted is neutral.
const verdictDot = {
  Accepted: 'bg-success',
  Completed: 'bg-success',
  'Wrong Answer': 'bg-danger',
  'Runtime Error': 'bg-danger',
  'Compilation Error': 'bg-warn',
  'Time Limit Exceeded': 'bg-warn',
}

function Progress({ percent, label }) {
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label} className="h-1 w-full overflow-hidden rounded-full bg-inset">
      <div className="h-full rounded-full bg-fg" style={{ width: `${percent}%` }} />
    </div>
  )
}

function SectionHeading({ children, action }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-sm font-medium text-fg">{children}</h2>
      {action}
    </div>
  )
}

function PathCard({ to, mark, title, state, index = 0 }) {
  const percent = state.total ? Math.round((state.completed / state.total) * 100) : 0
  return (
    <Link to={to} className={`lift group flex flex-col gap-5 p-5 transition-colors hover:border-line-strong hover:bg-surface-2 ${panel}`} style={{ '--i': index }}>
      <div className="flex items-center justify-between">
        <span className="grid size-9 place-items-center rounded-md border border-line bg-surface-2 font-mono text-[13px] font-semibold text-fg group-hover:bg-surface">{mark}</span>
        <ArrowRight className="size-4 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-fg" aria-hidden="true" />
      </div>
      <div>
        <h3 className="text-sm font-medium text-fg">{title}</h3>
        {state.loading ? (
          <p className="mt-1 text-xs text-fg-subtle">Loading your progress…</p>
        ) : state.error ? (
          <p className="mt-1 text-xs text-danger">{state.error}</p>
        ) : (
          <p className={`mt-1 text-xs text-fg-subtle ${mono}`}>{state.completed}/{state.total} complete · {state.topics} topics</p>
        )}
      </div>
      {!state.loading && !state.error && <Progress percent={percent} label={`${title} progress`} />}
    </Link>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const [showDemoGuide, setShowDemoGuide] = useState(true)
  const { data, loading, error } = useAsync(fetchOverview, 'overview')
  const subs = useAsync(() => fetchSubmissions(5), 'recent-submissions-5')

  if (loading) return <LoadingBlock />
  if (error) return <ErrorBlock message={error} />

  const { c: stats, c: { continueTask } } = data
  const recent = subs.data || []
  const firstName = user.name?.trim().split(/\s+/)[0] || 'Learner'

  const pathState = (language) => ({
    loading: false,
    completed: data[language].completed,
    total: data[language].total,
    topics: data[language].topics,
  })

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {user.isDemo && showDemoGuide && (
        <aside className="flex items-center justify-between gap-4 rounded-md border border-line bg-surface-2 px-4 py-2.5 text-[13px] text-fg-muted">
          <p><strong className="font-medium text-fg">Private demo</strong> · 10 C questions · progress is cleared after 24 hours</p>
          <button type="button" onClick={() => setShowDemoGuide(false)} className="shrink-0 transition-colors hover:text-fg" aria-label="Dismiss demo notice">Dismiss</button>
        </aside>
      )}

      <header>
        <h2 className="text-2xl font-semibold tracking-tighter text-fg">Welcome back, {firstName}</h2>
        <p className="mt-1 text-sm text-fg-muted">Pick up where you left off, or start a new path below.</p>
      </header>

      <section aria-label="Continue learning" className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className={`flex flex-col justify-between gap-8 p-6 ${panel}`}>
          {continueTask ? (
            <>
              <div>
                <p className="text-xs text-fg-subtle">{continueTask.attempted ? 'Continue where you stopped' : 'Up next'}</p>
                <h3 className="mt-2 text-xl font-semibold tracking-tight text-fg">{continueTask.title}</h3>
                <p className="mt-2 flex items-center gap-2 text-[13px] text-fg-muted">
                  C programming <DifficultyBadge level={continueTask.difficulty} />
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link to={`/tasks/${continueTask.slug}`} className={buttonClasses({ size: 'lg' })}>
                  {continueTask.attempted ? 'Continue' : 'Start'} question <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </>
          ) : (
            <div>
              <h3 className="text-xl font-semibold tracking-tight text-fg">All caught up</h3>
              <p className="mt-1 text-sm text-fg-muted">You have completed every available question.</p>
            </div>
          )}
        </div>

        <div className={`flex flex-col justify-between gap-8 p-6 ${panel}`}>
          <div>
            <p className="text-xs text-fg-subtle">C programming progress</p>
            <p className="mt-2 flex items-baseline gap-2">
              <span className={`text-4xl font-semibold tracking-tighter text-fg ${mono}`}>{stats.completed}</span>
              <span className="text-sm text-fg-subtle">of {stats.total} solved</span>
            </p>
          </div>
          <div>
            <Progress percent={stats.percent} label="C programming progress" />
            <p className={`mt-2.5 flex justify-between text-xs text-fg-subtle ${mono}`}>
              <span>{stats.pending} remaining</span>
              <span>{stats.percent}%</span>
            </p>
          </div>
        </div>
      </section>

      <section data-tour="dash-paths" className="space-y-3">
        <SectionHeading>Learning paths</SectionHeading>
        <div className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <PathCard to="/tasks" index={0} mark="C" title="C programming" state={pathState('c')} />
          <PathCard to="/javascript" index={1} mark="JS" title="JavaScript" state={pathState('javascript')} />
          <PathCard to="/python" index={2} mark="Py" title="Python" state={pathState('python')} />
        </div>
      </section>

      <section data-tour="dash-recent" className="space-y-3">
        <SectionHeading
          action={(
            <Link to="/submissions" className="inline-flex items-center gap-1 text-[13px] text-fg-muted transition-colors hover:text-fg">
              View all <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        >
          Recent submissions
        </SectionHeading>
        {subs.loading ? (
          <LoadingBlock />
        ) : subs.error ? (
          <ErrorBlock message={subs.error} />
        ) : recent.length === 0 ? (
          <EmptyState title="No submissions yet" text="Solve your first question and your submissions will show up here.">
            {continueTask && (
              <Link to={`/tasks/${continueTask.slug}`} className={buttonClasses({ variant: 'secondary' })}>
                Start with “{continueTask.title}” <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            )}
          </EmptyState>
        ) : (
          <div className={`divide-y divide-line overflow-hidden ${panel}`}>
            {recent.map((s) => {
              const view = submissionView(s)
              return (
                <div key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 transition-colors hover:bg-surface-2 sm:px-5">
                  <Link to={view.to} className="min-w-0 flex-1 basis-48 truncate text-sm font-medium text-fg hover:underline">
                    {view.title}
                  </Link>
                  {view.html
                    ? <span className="rounded-full border border-line px-2 py-px text-xs text-fg-muted">{view.label}</span>
                    : <DifficultyBadge level={view.difficulty} />}
                  <span className="inline-flex w-40 items-center gap-2 text-xs font-medium text-fg-muted">
                    <span className={`size-1.5 shrink-0 rounded-full ${verdictDot[s.status] || 'bg-line-strong'}`} aria-hidden="true" />
                    {s.status}
                  </span>
                  <time dateTime={s.createdAt} className={`text-xs text-fg-subtle ${mono}`}>
                    {new Date(s.createdAt).toLocaleString()}
                  </time>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
