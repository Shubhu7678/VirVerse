import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Globe, ListChecks, Terminal, Trophy } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { fetchOverview } from '../api/tasks'
import { fetchSubmissionActivity, fetchSubmissions } from '../api/execute'
import { fetchLeaderboard } from '../api/leaderboard'
import { taskPath } from '../utils/languageRoutes'
import ProgressRing from '../components/ui/ProgressRing'
import useAsync from '../hooks/useAsync'
import usePresence from '../hooks/usePresence'
import Avatar from '../components/ui/Avatar'
import { LoadingBlock, ErrorBlock, EmptyState } from '../components/States'
import { DifficultyBadge } from '../components/Badges'
import { buttonClasses } from '../components/buttonStyles'
import { submissionView } from '../utils/submissionView'
import { GOAL_OPTIONS, getStreak, readGoal, saveGoal } from '../utils/streak'

const LANGUAGE_NAMES = { c: 'C programming', javascript: 'JavaScript', python: 'Python' }
const mono = 'font-mono tabular-nums'
const panel = 'rounded-2xl border border-line bg-surface'

const SHORTCUTS = [
  { label: 'Practice problems', hint: 'Every C question in one list', to: '/practice', icon: ListChecks },
  { label: 'C playground', hint: 'Run code without a question', to: '/playground', icon: Terminal },
  { label: 'Python guide', hint: 'Short lessons for beginners', to: '/python/guide', icon: BookOpen },
  { label: 'HTML course', hint: 'Build web pages step by step', to: '/web-development/html', icon: Globe },
  { label: 'Leaderboard', hint: 'See how you rank', to: '/leaderboard', icon: Trophy },
]

// Dot colour per verdict; anything unlisted is neutral.
const verdictDot = {
  Accepted: 'bg-success',
  Completed: 'bg-success',
  'Wrong Answer': 'bg-danger',
  'Runtime Error': 'bg-danger',
  'Compilation Error': 'bg-warn',
  'Time Limit Exceeded': 'bg-warn',
}

// Who is learning right now. Clicking it opens the community chat.
function OnlineNow({ presence }) {
  if (!presence || presence.online < 1) return null
  const shown = (presence.people ?? []).slice(0, 4)
  return (
    <Link to="/chat" className="inline-flex h-10 shrink-0 items-center gap-2.5 rounded-full border border-line bg-surface pr-4 pl-2 text-[13px] text-fg-muted transition-colors hover:border-line-strong hover:text-fg" aria-label={`${presence.online} learners online now. Open the community chat`}>
      <span className="flex -space-x-2" aria-hidden="true">
        {shown.map((p) => <Avatar key={p.id} name={p.name} src={p.avatarUrl} className="size-6 text-[9px] ring-2 ring-surface" />)}
      </span>
      <span className="size-2 rounded-full bg-success" aria-hidden="true" />
      <span><span className={`font-semibold text-fg ${mono}`}>{presence.online}</span> online now</span>
    </Link>
  )
}

function greeting() {
  const hour = new Date().getHours()
  return hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
}

function SectionHeading({ children, action }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-sm font-medium text-fg">{children}</h2>
      {action}
    </div>
  )
}

// A raised tile: small label, big number with a status mark on the right, one muted line below.
function StatTile({ label, value, detail, mark, to }) {
  const body = (
    <>
      <p className="text-xs text-fg-subtle">{label}</p>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className={`text-2xl font-semibold tracking-tighter text-fg ${mono}`}>{value}</p>
        {mark}
      </div>
      <p className="mt-1 min-h-4 truncate text-xs text-fg-subtle">{detail}</p>
    </>
  )
  const cls = 'block rounded-xl border border-line bg-surface-2 px-4 py-3'
  return to
    ? <Link to={to} className={`${cls} transition-colors hover:border-line-strong`}>{body}</Link>
    : <div className={cls}>{body}</div>
}

// Streak and today's goal. The goal is a per-device preference, so it lives in localStorage.
function StreakCard({ streak }) {
  const [goal, setGoal] = useState(readGoal)
  const done = streak.doneToday
  const percent = Math.min(100, Math.round((done / goal) * 100))
  const reached = done >= goal
  const pick = (value) => { setGoal(value); saveGoal(value) }
  return (
    <section aria-label="Streak and daily goal" className={`p-5 ${panel}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className={`grid size-11 place-items-center rounded-xl border border-line bg-surface-2 text-2xl ${streak.current > 0 ? '' : 'opacity-40 grayscale'}`} aria-hidden="true">🔥</span>
          <div>
            <p className={`text-2xl font-semibold leading-none tracking-tighter text-fg ${mono}`}>{streak.current}</p>
            <p className="mt-1 text-xs text-fg-subtle">day streak</p>
          </div>
        </div>
        <p className={`text-right text-xs text-fg-subtle ${mono}`}>Best {Math.max(streak.longest, streak.current)}</p>
      </div>
      <p className="mt-3 text-[13px] text-fg-muted">
        {streak.atRisk ? 'Submit once today to keep your streak.' : streak.current === 0 ? 'Submit a solution today to start a streak.' : reached ? 'Goal reached. Nice work today! 🎉' : 'Keep going to reach today’s goal.'}
      </p>
      <div className="mt-4 flex items-baseline justify-between">
        <p className="text-xs text-fg-subtle">Today’s goal</p>
        <p className={`text-xs text-fg-muted ${mono}`}>{Math.min(done, goal)}/{goal} submissions</p>
      </div>
      <div className="mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="Daily goal progress">
        <div className="h-1 overflow-hidden rounded-full bg-inset">
          <div className={`h-full rounded-full transition-all ${reached ? 'bg-success' : 'bg-fg'}`} style={{ width: `${percent}%` }} />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-2" role="group" aria-label="Set daily goal">
        {GOAL_OPTIONS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={goal === value}
            onClick={() => pick(value)}
            className={`h-8 flex-1 rounded-full border text-xs transition-colors ${goal === value ? 'border-fg bg-fg font-medium text-bg' : 'border-line text-fg-muted hover:border-line-strong hover:text-fg'}`}
          >
            {value}/day
          </button>
        ))}
      </div>
    </section>
  )
}

function PathCard({ to, mark, title, state, index = 0 }) {
  const percent = state.total ? Math.round((state.completed / state.total) * 100) : 0
  return (
    <Link to={to} className={`lift group flex flex-col gap-5 p-5 transition-colors hover:border-line-strong hover:bg-surface-2 ${panel}`} style={{ '--i': index }}>
      <div className="flex items-start justify-between">
        <span className="grid size-10 place-items-center rounded-xl border border-line bg-surface-2 font-mono text-[13px] font-semibold text-fg group-hover:bg-surface">{mark}</span>
        <ProgressRing percent={percent} size={40} label={`${title} progress`}>{percent}</ProgressRing>
      </div>
      <div>
        <h3 className="text-sm font-medium text-fg">{title}</h3>
        <p className={`mt-1 text-xs text-fg-subtle ${mono}`}>{state.completed}/{state.total} complete · {state.topics} topics</p>
      </div>
      <span className="inline-flex items-center gap-1 text-[13px] text-fg-muted transition-colors group-hover:text-fg">
        {state.completed === 0 ? 'Start path' : state.completed === state.total ? 'Review path' : 'Continue'}
        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const [showDemoGuide, setShowDemoGuide] = useState(true)
  const presence = usePresence()
  const { data, loading, error } = useAsync(fetchOverview, 'overview')
  const subs = useAsync(() => fetchSubmissions(5), 'recent-submissions-5')
  // Rank and activity are extras (activity only feeds the streak): the dashboard renders without them while they load or if they fail.
  const rank = useAsync(() => fetchLeaderboard({ page: 1, limit: 1 }), 'dashboard-rank')
  const activity = useAsync(fetchSubmissionActivity, 'profile-submission-activity')

  if (loading) return <LoadingBlock />
  if (error) return <ErrorBlock message={error} />

  // Resume the language you were last in the middle of; otherwise the first one with a question left.
  const candidates = Object.keys(LANGUAGE_NAMES).map((language) => data[language].continueTask).filter(Boolean)
  const continueTask = candidates.find((task) => task.attempted) ?? candidates[0] ?? null
  const totals = Object.keys(LANGUAGE_NAMES).reduce(
    (sum, language) => ({ completed: sum.completed + data[language].completed, total: sum.total + data[language].total }),
    { completed: 0, total: 0 },
  )
  const percent = totals.total ? Math.round((totals.completed / totals.total) * 100) : 0
  const points = user.points ?? 0
  const level = user.level ?? 1
  const levelProgress = points % 100
  const me = rank.data?.me
  const streak = activity.data ? getStreak(activity.data.asOf, activity.data.activity) : null
  const recent = subs.data || []
  const firstName = user.name?.trim().split(/\s+/)[0] || 'Learner'

  const pathState = (language) => ({
    completed: data[language].completed,
    total: data[language].total,
    topics: data[language].topics,
  })

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {user.isDemo && showDemoGuide && (
        <aside className="flex items-center justify-between gap-4 rounded-md border border-line bg-surface-2 px-4 py-2.5 text-[13px] text-fg-muted">
          <p><strong className="font-medium text-fg">Private demo</strong> · 10 C questions · progress is cleared after 24 hours</p>
          <button type="button" onClick={() => setShowDemoGuide(false)} className="shrink-0 transition-colors hover:text-fg" aria-label="Dismiss demo notice">Dismiss</button>
        </aside>
      )}

      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl sm:size-14 border border-line bg-surface text-2xl sm:text-3xl" aria-hidden="true">🏠</span>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tighter text-fg sm:text-2xl">{greeting()}, {firstName} <span className="chat-wave" aria-hidden="true">👋</span></h2>
          <p className="mt-0.5 text-sm text-fg-muted">
            {continueTask?.attempted ? 'You have a question in progress. Pick it up below.' : continueTask ? 'Start your next question or choose a path.' : 'You have finished every available question.'}
          </p>
        </div>
        <div className="sm:ml-auto"><OnlineNow presence={presence} /></div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-6">
          <section aria-label="Your numbers" className={`p-3 ${panel}`}>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatTile
                label="Rank"
                value={me ? `#${me.rank}` : '–'}
                detail={rank.data ? `of ${rank.data.overall} students` : ' '}
                mark={<Trophy className="size-5 text-fg-subtle" strokeWidth={1.75} aria-hidden="true" />}
                to="/leaderboard"
              />
              <StatTile
                label="Points"
                value={points}
                detail={`Level ${level} · ${100 - levelProgress} to next`}
                mark={<ProgressRing percent={levelProgress} size={28} stroke={3} label="Progress to next level" />}
                to="/profile"
              />
              <StatTile
                label="Solved"
                value={totals.completed}
                detail={`of ${totals.total} questions`}
                mark={<ProgressRing percent={percent} size={28} stroke={3} label="Overall progress" />}
              />
              <StatTile
                label="Day streak"
                value={streak ? streak.current : '–'}
                detail={streak ? `Best ${Math.max(streak.longest, streak.current)} days` : ' '}
                mark={<span className={`text-xl leading-none ${streak?.current ? '' : 'opacity-40 grayscale'}`} aria-hidden="true">🔥</span>}
                to="/profile"
              />
            </div>
          </section>

          <section data-tour="dash-paths" className="space-y-3">
            <SectionHeading>🧭 Learning paths</SectionHeading>
            <div className="stagger grid gap-3 sm:grid-cols-3">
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
              🕘 Recent submissions
            </SectionHeading>
            {subs.loading ? (
              <div className="skeleton h-40 rounded-2xl" role="status" aria-label="Loading submissions" />
            ) : subs.error ? (
              <ErrorBlock message={subs.error} />
            ) : recent.length === 0 ? (
              <EmptyState title="No submissions yet" text="Solve your first question and your submissions will show up here.">
                {continueTask && (
                  <Link to={taskPath(continueTask.language, continueTask.slug)} className={buttonClasses({ variant: 'secondary' })}>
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

        {/* Side column: the one thing to do next comes first, so it is visible without scrolling on every screen. */}
        <div className="grid gap-6 max-lg:order-first md:max-lg:grid-cols-2 lg:block lg:space-y-6">
          <section aria-label="Continue learning" className={`p-5 ${panel}`}>
            {continueTask ? (
              <>
                <p className="text-xs text-fg-subtle"><span aria-hidden="true">🚀</span> {continueTask.attempted ? 'Continue where you stopped' : 'Up next'}</p>
                <h3 className="mt-2 text-lg font-semibold tracking-tight text-fg">{continueTask.title}</h3>
                <p className="mt-2 flex items-center gap-2 text-[13px] text-fg-muted">
                  {LANGUAGE_NAMES[continueTask.language] ?? 'C programming'} <DifficultyBadge level={continueTask.difficulty} />
                </p>
                <Link to={taskPath(continueTask.language, continueTask.slug)} className={buttonClasses({ size: 'lg', fullWidth: true, className: 'mt-5' })}>
                  {continueTask.attempted ? 'Continue' : 'Start'} question <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <>
                <h3 className="text-lg font-semibold tracking-tight text-fg"><span aria-hidden="true">🎉</span> All caught up</h3>
                <p className="mt-1 text-sm text-fg-muted">You have completed every available question.</p>
              </>
            )}
          </section>

          {streak && <StreakCard streak={streak} />}

          <section aria-label="Level" className={`flex items-center gap-4 p-5 md:max-lg:col-span-2 ${panel}`}>
            <ProgressRing percent={levelProgress} size={56} stroke={4} label="Progress to next level">{levelProgress}%</ProgressRing>
            <div className="min-w-0">
              <p className="text-sm font-medium text-fg">Level {level}</p>
              <p className={`mt-0.5 text-xs text-fg-subtle ${mono}`}>{points} points · {100 - levelProgress} to level {level + 1}</p>
            </div>
          </section>

          <section aria-label="Shortcuts" className="space-y-3 md:max-lg:col-span-2">
            <SectionHeading>⚡ Shortcuts</SectionHeading>
            <ul className={`divide-y divide-line overflow-hidden ${panel}`}>
              {SHORTCUTS.map(({ label, hint, to, icon: ShortcutIcon }) => (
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
